import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const allowedOrigins = new Set(
  (Deno.env.get('BOOKNOW_ALLOWED_ORIGINS') || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
)

function corsHeaders(origin: string) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false
  let mismatch = 0
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return mismatch === 0
}

async function verifyTelegramData(authData: Record<string, unknown>, botToken: string) {
  const hash = typeof authData.hash === 'string' ? authData.hash : ''
  const authDate = Number(authData.auth_date)
  const telegramId = String(authData.id || '')
  if (!/^[0-9a-f]{64}$/i.test(hash) || !/^\d+$/.test(telegramId)) return null
  if (!Number.isInteger(authDate) || Date.now() / 1000 - authDate > 86400 || authDate > Date.now() / 1000 + 60) {
    return null
  }

  const dataCheckString = Object.entries(authData)
    .filter(([key, value]) => key !== 'hash' && value !== undefined && value !== null)
    .map(([key, value]) => `${key}=${String(value)}`)
    .sort()
    .join('\n')
  const secretKey = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(botToken))
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    secretKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', hmacKey, new TextEncoder().encode(dataCheckString))
  return constantTimeEqual(toHex(new Uint8Array(signature)), hash) ? { telegramId, authDate } : null
}

function normalizeUzbekPhone(value: unknown) {
  if (typeof value !== 'string') return ''
  const digits = value.replace(/\D/g, '')
  const national = digits.startsWith('998') ? digits.slice(3) : digits
  return /^\d{9}$/.test(national) ? `+998${national}` : ''
}

function getTelegramPhotoUrl(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.toString() : ''
  } catch {
    return ''
  }
}

function randomPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(48))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin') || ''
  if (request.method === 'OPTIONS') {
    if (!allowedOrigins.has(origin)) return new Response('Origin not allowed', { status: 403 })
    return new Response('ok', { headers: corsHeaders(origin) })
  }
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 })
  if (!allowedOrigins.has(origin)) return Response.json({ error: 'Origin not allowed' }, { status: 403 })

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const telegramBotToken = Deno.env.get('TELEGRAM_BOT_TOKEN')
  if (!supabaseUrl || !serviceRoleKey || !telegramBotToken) {
    return Response.json({ error: 'Telegram sign-in is not configured' }, {
      status: 503,
      headers: corsHeaders(origin),
    })
  }

  try {
    const body = await request.json()
    const authData = body?.authData
    const phone = normalizeUzbekPhone(body?.phone)
    if (!authData || typeof authData !== 'object' || Array.isArray(authData)) {
      return Response.json({ error: 'Valid Telegram data is required' }, {
        status: 400,
        headers: corsHeaders(origin),
      })
    }

    const verified = await verifyTelegramData(authData, telegramBotToken)
    if (!verified) {
      return Response.json({ error: 'Telegram data could not be verified' }, {
        status: 401,
        headers: corsHeaders(origin),
      })
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const challenge = await admin.from('telegram_login_challenges').insert({
      auth_hash: String(authData.hash),
      expires_at: new Date((verified.authDate + 86400) * 1000).toISOString(),
    })
    if (challenge.error) {
      const replayed = challenge.error.code === '23505'
      return Response.json({ error: replayed ? 'Telegram sign-in data was already used' : 'Could not record Telegram sign-in' }, {
        status: replayed ? 401 : 500,
        headers: corsHeaders(origin),
      })
    }

    const identity = await admin
      .from('telegram_identities')
      .select('user_id')
      .eq('telegram_user_id', verified.telegramId)
      .maybeSingle()
    if (identity.error) throw identity.error

    let userId = identity.data?.user_id
    const firstName = typeof authData.first_name === 'string' ? authData.first_name.trim() : ''
    const lastName = typeof authData.last_name === 'string' ? authData.last_name.trim() : ''
    const username = typeof authData.username === 'string' ? authData.username.trim() : ''
    const photoUrl = getTelegramPhotoUrl(authData.photo_url)
    const fullName = `${firstName} ${lastName}`.trim() || username || 'Telegram user'
    const email = `telegram-${verified.telegramId}@users.booknow.invalid`
    const existingProfile = userId
      ? await admin.from('profiles').select('phone, avatar_url').eq('id', userId).maybeSingle()
      : { data: null, error: null }
    if (existingProfile.error) throw existingProfile.error
    const resolvedPhone = phone || existingProfile.data?.phone || ''
    const resolvedPhotoUrl = photoUrl || existingProfile.data?.avatar_url || ''
    const userMetadata = {
      first_name: firstName,
      last_name: lastName,
      full_name: fullName,
      ...(resolvedPhone ? { phone: resolvedPhone } : {}),
      ...(resolvedPhotoUrl ? { avatar_url: resolvedPhotoUrl } : {}),
      auth_provider: 'telegram',
      telegram_id: verified.telegramId,
      telegram_username: username,
    }

    if (!userId) {
      const created = await admin.auth.admin.createUser({
        email,
        password: randomPassword(),
        email_confirm: true,
        user_metadata: userMetadata,
      })
      if (created.error) throw created.error
      userId = created.data.user.id

      const link = await admin.from('telegram_identities').insert({
        telegram_user_id: verified.telegramId,
        user_id: userId,
        username,
      })
      if (link.error) {
        await admin.auth.admin.deleteUser(userId)
        throw link.error
      }
    } else {
      const updated = await admin.auth.admin.updateUserById(userId, {
        user_metadata: userMetadata,
      })
      if (updated.error) throw updated.error
      const profileChanges: Record<string, string> = {
        first_name: firstName,
        last_name: lastName,
        full_name: fullName,
        avatar_url: resolvedPhotoUrl,
      }
      if (resolvedPhone) profileChanges.phone = resolvedPhone
      const profile = await admin.from('profiles').update(profileChanges).eq('id', userId)
      if (profile.error) throw profile.error
      const identityUpdate = await admin
        .from('telegram_identities')
        .update({ username })
        .eq('telegram_user_id', verified.telegramId)
      if (identityUpdate.error) throw identityUpdate.error
    }

    const generated = await admin.auth.admin.generateLink({ type: 'magiclink', email })
    if (generated.error) throw generated.error
    const tokenHash = generated.data.properties?.hashed_token
    if (!tokenHash) throw new Error('Supabase did not return a sign-in token')

    return Response.json({ email, token_hash: tokenHash }, {
      status: 200,
      headers: corsHeaders(origin),
    })
  } catch (error) {
    console.error('Telegram authentication failed:', error)
    return Response.json({ error: 'Telegram authentication failed' }, {
      status: 500,
      headers: corsHeaders(origin),
    })
  }
})
