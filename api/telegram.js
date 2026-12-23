import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const appUrl = 'https://booknow-co.vercel.app'
const telegramApiUrl = 'https://api.telegram.org'
const tokenPattern = /^[A-Za-z0-9_-]{43}$/

function jsonResponse(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.end(JSON.stringify(body))
}

function getAllowedOrigins() {
  return new Set([
    appUrl,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...(process.env.BOOKNOW_ALLOWED_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
  ].filter(Boolean))
}

function getSupabaseConfig() {
  const url = process.env.VITE_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const publicKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    || process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !serviceKey || !publicKey) {
    throw new Error('Telegram server authentication is not configured.')
  }
  return { url: url.replace(/\/+$/, ''), serviceKey, publicKey }
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

function constantTimeEqual(left, right) {
  const leftBuffer = Buffer.from(left || '')
  const rightBuffer = Buffer.from(right || '')
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

function getSupabaseHeaders(config, prefer) {
  return {
    apikey: config.publicKey,
    Authorization: `Bearer ${config.serviceKey}`,
    'Content-Type': 'application/json',
    ...(prefer ? { Prefer: prefer } : {}),
  }
}

async function supabaseRequest(path, config, options = {}) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`${config.url}${path}`, {
      method: options.method || 'GET',
      headers: getSupabaseHeaders(config, options.prefer),
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      signal: controller.signal,
    })
    const responseText = await response.text()
    let responseBody = null
    try {
      responseBody = responseText ? JSON.parse(responseText) : null
    } catch {
      responseBody = responseText
    }
    if (!response.ok) {
      const errorMessage = typeof responseBody?.message === 'string'
        ? responseBody.message
        : typeof responseBody?.msg === 'string'
          ? responseBody.msg
          : `Supabase request failed (${response.status}).`
      const error = new Error(errorMessage)
      error.status = response.status
      throw error
    }
    return responseBody
  } finally {
    clearTimeout(timeoutId)
  }
}

function sessionPath(tokenHash, filters = {}) {
  const params = new URLSearchParams({ token: `eq.${tokenHash}` })
  Object.entries(filters).forEach(([key, value]) => params.set(key, value))
  return `/rest/v1/telegram_login_sessions?${params.toString()}`
}

function validateToken(token) {
  if (typeof token !== 'string' || !tokenPattern.test(token)) {
    const error = new Error('Invalid or expired Telegram login token.')
    error.status = 400
    throw error
  }
}

async function handleCreate(body, config) {
  validateToken(body.token)
  const now = new Date().toISOString()
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()
  await supabaseRequest(
    `/rest/v1/telegram_login_sessions?expires_at=lt.${encodeURIComponent(now)}`,
    config,
    { method: 'DELETE', prefer: 'return=minimal' },
  )
  await supabaseRequest('/rest/v1/telegram_login_sessions', config, {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      token: hashToken(body.token),
      status: 'pending',
      expires_at: expiresAt,
    },
  })
  return { status: 'pending', expires_at: expiresAt }
}

async function handlePoll(body, config) {
  validateToken(body.token)
  const tokenHash = hashToken(body.token)
  const params = new URLSearchParams({
    select: 'status,expires_at,processing_at',
    token: `eq.${tokenHash}`,
    limit: '1',
  })
  const rows = await supabaseRequest(
    `/rest/v1/telegram_login_sessions?${params.toString()}`,
    config,
  )
  const session = rows?.[0]
  if (!session) return { status: 'expired' }
  const isExpired = new Date(session.expires_at).getTime() <= Date.now()
  if (isExpired && ['pending', 'approved'].includes(session.status)) {
    await supabaseRequest(sessionPath(tokenHash, {
      status: `eq.${session.status}`,
      expires_at: `lte.${new Date().toISOString()}`,
    }), config, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: { status: 'expired' },
    })
    return { status: 'expired' }
  }
  if (
    session.status === 'processing'
    && session.processing_at
    && Date.now() - new Date(session.processing_at).getTime() > 60000
  ) {
    await supabaseRequest(sessionPath(tokenHash, {
      status: 'eq.processing',
      processing_at: `lt.${new Date(Date.now() - 60000).toISOString()}`,
    }), config, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: { status: 'approved', processing_at: null },
    })
    return { status: 'approved' }
  }
  return { status: session.status }
}

async function lookupProfileByTelegramId(telegramId, config) {
  const params = new URLSearchParams({
    select: 'id,email,is_banned,avatar_url',
    telegram_id: `eq.${telegramId}`,
    limit: '1',
  })
  const rows = await supabaseRequest(`/rest/v1/profiles?${params.toString()}`, config)
  return rows?.[0] || null
}

async function lookupIdentity(telegramId, config) {
  const params = new URLSearchParams({
    select: 'user_id',
    telegram_user_id: `eq.${telegramId}`,
    limit: '1',
  })
  const rows = await supabaseRequest(`/rest/v1/telegram_identities?${params.toString()}`, config)
  return rows?.[0]?.user_id || null
}

async function lookupProfileByEmail(email, config) {
  const params = new URLSearchParams({
    select: 'id,email,is_banned,avatar_url',
    email: `eq.${email}`,
    limit: '1',
  })
  const rows = await supabaseRequest(`/rest/v1/profiles?${params.toString()}`, config)
  return rows?.[0] || null
}

async function lookupProfileById(userId, config) {
  const params = new URLSearchParams({
    select: 'id,email,is_banned,avatar_url',
    id: `eq.${userId}`,
    limit: '1',
  })
  const rows = await supabaseRequest(`/rest/v1/profiles?${params.toString()}`, config)
  return rows?.[0] || null
}

async function createAuthUser(email, telegramUser, config) {
  const metadata = {
    first_name: telegramUser.first_name,
    last_name: telegramUser.last_name,
    full_name: telegramUser.full_name,
    avatar_url: telegramUser.avatar_url,
    telegram_id: telegramUser.telegram_id,
    telegram_username: telegramUser.username,
    auth_provider: 'telegram_bot',
  }
  const response = await supabaseRequest('/auth/v1/admin/users', config, {
    method: 'POST',
    body: {
      email,
      password: randomBytes(48).toString('base64url'),
      email_confirm: true,
      user_metadata: metadata,
    },
  })
  const userId = response?.user?.id || response?.id
  if (!userId) throw new Error('Supabase did not return the Telegram account ID.')
  return userId
}

async function upsertTelegramProfile(userId, email, telegramUser, config) {
  const metadata = {
    first_name: telegramUser.first_name,
    last_name: telegramUser.last_name,
    full_name: telegramUser.full_name,
    avatar_url: telegramUser.avatar_url,
    telegram_id: telegramUser.telegram_id,
    telegram_username: telegramUser.username,
    auth_provider: 'telegram_bot',
  }
  await supabaseRequest('/auth/v1/admin/users/' + encodeURIComponent(userId), config, {
    method: 'PUT',
    body: { user_metadata: metadata },
  })

  await supabaseRequest('/rest/v1/profiles?on_conflict=id', config, {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      id: userId,
      email,
      telegram_id: telegramUser.telegram_id,
      first_name: telegramUser.first_name,
      last_name: telegramUser.last_name,
      full_name: telegramUser.full_name,
      avatar_url: telegramUser.avatar_url,
    },
  })

  await supabaseRequest('/rest/v1/telegram_identities?on_conflict=telegram_user_id', config, {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      telegram_user_id: telegramUser.telegram_id,
      user_id: userId,
      username: telegramUser.username,
    },
  })
}

async function createSupabaseLoginLink(email, config) {
  const generated = await supabaseRequest('/auth/v1/admin/generate_link', config, {
    method: 'POST',
    body: { type: 'magiclink', email },
  })
  const tokenHash = generated?.properties?.hashed_token
  if (!tokenHash) throw new Error('Supabase did not return a one-time login token.')
  return tokenHash
}

async function handleComplete(body, config) {
  validateToken(body.token)
  const tokenHash = hashToken(body.token)
  const existingRows = await supabaseRequest(
    `${sessionPath(tokenHash)}&select=status,telegram_id,auth_token_hash,auth_email`,
    config,
  )
  const existing = existingRows?.[0]
  if (existing?.status === 'consumed' && existing.auth_token_hash) {
    const telegramId = String(existing.telegram_id || '')
    return {
      status: 'approved',
      email: existing.auth_email || `telegram-${telegramId}@users.booknow.invalid`,
      token_hash: existing.auth_token_hash,
    }
  }

  const claimedAt = new Date().toISOString()
  const claimedRows = await supabaseRequest(
    sessionPath(tokenHash, {
      status: 'eq.approved',
      expires_at: `gt.${claimedAt}`,
    }),
    config,
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: { status: 'processing', processing_at: claimedAt },
    },
  )
  const login = claimedRows?.[0]
  if (!login) {
    const current = await handlePoll(body, config)
    if (current.status === 'approved' || current.status === 'processing' || current.status === 'pending') {
      return { status: current.status }
    }
    const error = new Error('Telegram login has not been approved or has already been used.')
    error.status = current.status === 'consumed' ? 409 : 400
    throw error
  }

  const telegramId = String(login.telegram_id || '')
  const firstName = String(login.full_name || '').trim().split(/\s+/)[0] || ''
  const lastName = String(login.full_name || '').trim().split(/\s+/).slice(1).join(' ')
  const telegramUser = {
    telegram_id: telegramId,
    first_name: firstName,
    last_name: lastName,
    full_name: String(login.full_name || '').trim() || 'Telegram foydalanuvchisi',
    username: String(login.username || '').trim(),
    avatar_url: String(login.avatar_url || '').trim(),
  }
  const syntheticEmail = `telegram-${telegramId}@users.booknow.invalid`

  try {
    if (!/^\d+$/.test(telegramId)) {
      throw new Error('Telegram identity is missing from the approved session.')
    }
    let profile = await lookupProfileByTelegramId(telegramId, config)
    if (!profile) {
      const existingUserId = await lookupIdentity(telegramId, config)
      if (existingUserId) {
        profile = await lookupProfileById(existingUserId, config)
      } else {
        profile = await lookupProfileByEmail(syntheticEmail, config)
      }
    }
    if (!telegramUser.avatar_url) telegramUser.avatar_url = profile?.avatar_url || ''
    const accountEmail = profile?.email || syntheticEmail
    if (profile?.is_banned) {
      await supabaseRequest(sessionPath(tokenHash, { status: 'eq.processing' }), config, {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: { status: 'rejected', processing_at: null },
      })
      const error = new Error('Bu akkaunt bloklangan. Yordam uchun administrator bilan bog‘laning.')
      error.status = 403
      throw error
    }

    let userId = profile?.id
    if (!userId) {
      try {
        userId = await createAuthUser(syntheticEmail, telegramUser, config)
      } catch (error) {
        const existingProfile = await lookupProfileByEmail(syntheticEmail, config)
        if (!existingProfile) throw error
        if (existingProfile.is_banned) {
          const bannedError = new Error('Bu akkaunt bloklangan. Yordam uchun administrator bilan bog‘laning.')
          bannedError.status = 403
          throw bannedError
        }
        userId = existingProfile.id
      }
    }

    await upsertTelegramProfile(userId, accountEmail, telegramUser, config)
    const tokenHashForAuth = await createSupabaseLoginLink(accountEmail, config)
    const consumedRows = await supabaseRequest(
      sessionPath(tokenHash, { status: 'eq.processing' }),
      config,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: {
          status: 'consumed',
          processing_at: null,
          auth_token_hash: tokenHashForAuth,
          auth_email: accountEmail,
        },
      },
    )
    if (!consumedRows?.length) throw new Error('Telegram login session could not be consumed.')
    return { status: 'approved', email: accountEmail, token_hash: tokenHashForAuth }
  } catch (error) {
    if (error.status !== 403) {
      await supabaseRequest(sessionPath(tokenHash, { status: 'eq.processing' }), config, {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: { status: 'approved', processing_at: null },
      }).catch((resetError) => {
        console.error('Could not release Telegram login claim:', resetError.message)
      })
    }
    throw error
  }
}

async function sendTelegramMessage(chatId, text, replyMarkup) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN
  if (!botToken) throw new Error('Telegram bot is not configured.')
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`${telegramApiUrl}/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
      signal: controller.signal,
    })
    const result = await response.json()
    if (!response.ok || !result.ok) {
      throw new Error('Telegram could not deliver the bot reply.')
    }
  } finally {
    clearTimeout(timeoutId)
  }
}

async function handleTelegramUpdate(update) {
  const message = update?.message
  const from = message?.from
  const text = typeof message?.text === 'string' ? message.text.trim() : ''
  if (!message?.chat?.id || !from?.id) return

  const loginCommand = text.match(/^\/start(?:@\w+)?\s+login_([A-Za-z0-9_-]{43})$/)
  if (loginCommand) {
    const tokenHash = hashToken(loginCommand[1])
    const telegramId = String(from.id)
    const fullName = [from.first_name, from.last_name]
      .filter((name) => typeof name === 'string' && name.trim())
      .map((name) => name.trim())
      .join(' ')
      .slice(0, 120)
    const username = typeof from.username === 'string' ? from.username.trim().slice(0, 64) : ''
    const now = new Date().toISOString()
    await sendTelegramMessage(
      message.chat.id,
      '⏳ Kirish soʻrovingiz qabul qilindi. Tasdiqlash holati tekshirilmoqda…',
    )
    let loginConfirmed = false
    try {
      const config = getSupabaseConfig()
      const approved = await supabaseRequest(
        sessionPath(tokenHash, {
          status: 'eq.pending',
          expires_at: `gt.${now}`,
        }),
        config,
        {
          method: 'PATCH',
          prefer: 'return=representation',
          body: {
            status: 'approved',
            telegram_id: telegramId,
            full_name: fullName,
            username,
            avatar_url: '',
          },
        },
      )
      const alreadyApprovedParams = new URLSearchParams({
        select: 'status,telegram_id',
        token: `eq.${tokenHash}`,
        limit: '1',
      })
      const existing = approved?.length
        ? null
        : (await supabaseRequest(
            `/rest/v1/telegram_login_sessions?${alreadyApprovedParams.toString()}`,
            config,
          ))?.[0]
      loginConfirmed = Boolean(
        approved?.length
        || (
          ['approved', 'processing', 'consumed'].includes(existing?.status)
          && existing.telegram_id === telegramId
        ),
      )
    } catch (error) {
      console.error('Could not confirm Telegram login with Supabase:', error)
      await sendTelegramMessage(
        message.chat.id,
        'Hozircha kirishni tasdiqlab boʻlmadi. Iltimos, brauzerdagi oynadan qayta urinib koʻring.',
      )
      return
    }

    await sendTelegramMessage(
      message.chat.id,
      loginConfirmed
        ? '✅ Kirish tasdiqlandi! Endi brauzerga (BookNow saytiga) qayting.'
        : 'Bu kirish so‘rovi muddati tugagan yoki allaqachon ishlatilgan. Saytda yangidan urinib ko‘ring.',
    )
    return
  }

  await sendTelegramMessage(
    message.chat.id,
    'Assalomu alaykum! BookNow — stadion, choyxona, restoran va xizmatlarni navbatsiz band qilish platformasiga xush kelibsiz!',
    {
      inline_keyboard: [[{
        text: '🚀 Ilovani ochish',
        web_app: { url: appUrl },
      }]],
    },
  )
}

async function readRequestBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > 1024 * 1024) {
      const error = new Error('Request body is too large.')
      error.status = 413
      throw error
    }
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  return text ? JSON.parse(text) : {}
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end()
  if (req.method !== 'POST') return res.status(200).json({ ok: true })

  try {
    const update = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
    const body = update === undefined ? await readRequestBody(req) : update
    const isTelegramUpdate = body && typeof body === 'object'
      && (body.update_id !== undefined || body.message !== undefined)
    if (isTelegramUpdate) {
      const configuredSecret = process.env.TELEGRAM_WEBHOOK_SECRET
      const receivedSecret = req.headers['x-telegram-bot-api-secret-token']
      if (
        !configuredSecret
        || typeof receivedSecret !== 'string'
        || !constantTimeEqual(receivedSecret, configuredSecret)
      ) {
        return jsonResponse(res, configuredSecret ? 401 : 503, {
          error: 'Telegram webhook authentication is not configured.',
        })
      }
      await handleTelegramUpdate(body)
      return res.status(200).json({ ok: true })
    }

    const origin = req.headers.origin
    if (typeof origin !== 'string' || !getAllowedOrigins().has(origin)) {
      return jsonResponse(res, 403, { error: 'Origin not allowed.' })
    }
    const config = getSupabaseConfig()
    if (!process.env.TELEGRAM_BOT_TOKEN) {
      throw new Error('Telegram bot is not configured.')
    }

    let result
    if (body?.action === 'start') result = await handleCreate(body, config)
    else if (body?.action === 'poll') result = await handlePoll(body, config)
    else if (body?.action === 'complete') result = await handleComplete(body, config)
    else return jsonResponse(res, 400, { error: 'Unsupported Telegram action.' })
    return jsonResponse(
      res,
      body.action === 'complete' && ['pending', 'processing'].includes(result.status) ? 202 : 200,
      result,
    )
  } catch (error) {
    const status = Number.isInteger(error?.status) ? error.status : 500
    if (status >= 500) console.error('Telegram API request failed:', error)
    return jsonResponse(res, status, {
      error: status >= 500 ? 'Telegram login is temporarily unavailable.' : error.message,
    })
  }
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '1mb',
    },
  },
  maxDuration: 30,
}
