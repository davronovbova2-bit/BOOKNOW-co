const googleKeysUrl = 'https://www.googleapis.com/oauth2/v3/certs'
const allowedIssuers = new Set(['accounts.google.com', 'https://accounts.google.com'])
const keyCache = new Map()
let keysExpiresAt = 0
let keysFetchedAt = 0

function decodeBase64Url(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

function decodeJsonPart(value) {
  try {
    return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)))
  } catch {
    throw new Error('Google’dan yaroqsiz kirish maʼlumoti olindi.')
  }
}

async function loadGoogleKeys(fetchImpl, now) {
  let response
  try {
    response = await fetchImpl(googleKeysUrl)
  } catch {
    throw new Error('Google sertifikat serveriga ulanib boʻlmadi. Internet aloqasini tekshiring.')
  }
  if (!response.ok) {
    throw new Error('Google sertifikatlarini yuklab boʻlmadi. Keyinroq qayta urinib koʻring.')
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error('Google sertifikat serveridan yaroqsiz javob olindi.')
  }
  if (!Array.isArray(payload.keys)) {
    throw new Error('Google sertifikat serveridan yaroqsiz javob olindi.')
  }

  const cryptoProvider = globalThis.crypto
  if (!cryptoProvider?.subtle) {
    throw new Error('Bu brauzerda Google tokenini xavfsiz tekshirib boʻlmaydi.')
  }

  const importedKeys = await Promise.all(payload.keys
    .filter((key) => key?.kty === 'RSA' && typeof key.kid === 'string')
    .map(async (key) => [
      key.kid,
      await cryptoProvider.subtle.importKey(
        'jwk',
        key,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      ),
    ]))

  keyCache.clear()
  for (const [kid, key] of importedKeys) keyCache.set(kid, key)

  const cacheControl = response.headers.get('cache-control') || ''
  const maxAge = Number(cacheControl.match(/max-age=(\d+)/i)?.[1] || 300)
  keysExpiresAt = now + Math.max(60, Math.min(maxAge, 24 * 60 * 60)) * 1000
  keysFetchedAt = now
}

async function getGoogleKey(kid, fetchImpl, now) {
  const cacheExpired = now >= keysExpiresAt
  const unknownKeyNeedsRefresh = !keyCache.has(kid) && now - keysFetchedAt >= 60_000
  if (cacheExpired || keyCache.size === 0 || unknownKeyNeedsRefresh) {
    await loadGoogleKeys(fetchImpl, now)
  }

  const key = keyCache.get(kid)
  if (!key) throw new Error('Google token imzosi tanilmadi. Qayta kirib koʻring.')
  return key
}

export async function verifyGoogleCredential(
  token,
  clientId,
  { fetchImpl = fetch, now = Date.now() } = {},
) {
  if (typeof token !== 'string' || token.length > 12_000 || !clientId) {
    throw new Error('Google kirish maʼlumotlari notoʻgʻri.')
  }

  const parts = token.split('.')
  if (parts.length !== 3) throw new Error('Google token formati notoʻgʻri.')
  const header = decodeJsonPart(parts[0])
  const claims = decodeJsonPart(parts[1])
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') {
    throw new Error('Google token imzosi turi notoʻgʻri.')
  }

  const key = await getGoogleKey(header.kid, fetchImpl, now)
  const validSignature = await globalThis.crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    decodeBase64Url(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  )
  const nowSeconds = Math.floor(now / 1000)
  const audienceMatches = claims.aud === clientId
    || (Array.isArray(claims.aud) && claims.aud.includes(clientId))

  if (
    !validSignature
    || !audienceMatches
    || !allowedIssuers.has(claims.iss)
    || !Number.isFinite(claims.exp)
    || claims.exp <= nowSeconds
    || !Number.isFinite(claims.iat)
    || claims.iat > nowSeconds + 60
    || typeof claims.sub !== 'string'
    || !claims.sub
    || claims.email_verified !== true
  ) {
    throw new Error('Google akkauntini tasdiqlab boʻlmadi. Qayta urinib koʻring.')
  }

  const firstName = typeof claims.given_name === 'string'
    ? claims.given_name.slice(0, 120)
    : (typeof claims.name === 'string' ? claims.name.slice(0, 120) : '')
  const lastName = typeof claims.family_name === 'string' ? claims.family_name.slice(0, 120) : ''
  const fullName = typeof claims.name === 'string'
    ? claims.name.slice(0, 240)
    : `${firstName} ${lastName}`.trim().slice(0, 240)

  return {
    id: `google:${claims.sub}`,
    firstName,
    lastName,
    fullName,
    email: typeof claims.email === 'string' ? claims.email.slice(0, 320) : '',
    phone: '',
    avatar: typeof claims.picture === 'string' && claims.picture.startsWith('https://')
      ? claims.picture.slice(0, 2048)
      : '',
    role: 'customer',
    authProvider: 'google',
    isDemo: false,
  }
}
