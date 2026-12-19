import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { describe, it } from 'node:test'
import { verifyGoogleCredential } from './google-credential.js'

function encodeJson(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

async function createToken(claims, privateKey, kid) {
  const header = encodeJson({ alg: 'RS256', kid, typ: 'JWT' })
  const payload = encodeJson(claims)
  const content = `${header}.${payload}`
  const signature = await webcrypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    privateKey,
    new TextEncoder().encode(content),
  )
  return `${content}.${Buffer.from(signature).toString('base64url')}`
}

describe('browser Google credential verification', () => {
  it('explains when Google signing keys cannot be fetched', async () => {
    const header = encodeJson({ alg: 'RS256', kid: 'offline-key' })
    const claims = encodeJson({ sub: 'user' })
    await assert.rejects(
      verifyGoogleCredential(`${header}.${claims}.c2ln`, 'booknow-web-client', {
        fetchImpl: async () => { throw new Error('offline') },
      }),
      /Google sertifikat serveriga ulanib/,
    )
  })

  it('verifies a Google token locally and rejects invalid signatures and claims', async () => {
    const { privateKey, publicKey } = await webcrypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify'],
    )
    const kid = 'browser-test-key'
    const now = Date.now()
    const nowSeconds = Math.floor(now / 1000)
    const claims = {
      iss: 'https://accounts.google.com',
      aud: 'booknow-web-client',
      sub: 'google-subject-browser',
      iat: nowSeconds,
      exp: nowSeconds + 3600,
      email_verified: true,
      email: 'user@example.com',
      given_name: 'Ali',
      family_name: 'Valiyev',
      name: 'Ali Valiyev',
      picture: 'https://example.com/avatar.png',
    }
    const token = await createToken(claims, privateKey, kid)
    const jwk = { ...await webcrypto.subtle.exportKey('jwk', publicKey), kid, alg: 'RS256', use: 'sig' }
    let keyRequestCount = 0
    const fetchImpl = async (url) => {
      assert.equal(url, 'https://www.googleapis.com/oauth2/v3/certs')
      keyRequestCount += 1
      return {
        ok: true,
        headers: new Headers({ 'cache-control': 'public, max-age=300' }),
        json: async () => ({ keys: [jwk] }),
      }
    }

    const user = await verifyGoogleCredential(token, 'booknow-web-client', { fetchImpl, now })
    assert.equal(user.id, 'google:google-subject-browser')
    assert.equal(user.email, 'user@example.com')
    assert.equal(user.fullName, 'Ali Valiyev')
    assert.equal(user.authProvider, 'google')
    assert.equal(keyRequestCount, 1)

    const wrongAudience = await createToken(
      { ...claims, aud: 'another-client' },
      privateKey,
      kid,
    )
    await assert.rejects(
      verifyGoogleCredential(wrongAudience, 'booknow-web-client', { fetchImpl, now }),
      /Google akkauntini tasdiqlab/,
    )

    const attackerKey = await webcrypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify'],
    )
    const invalidSignature = await createToken(claims, attackerKey.privateKey, kid)
    await assert.rejects(
      verifyGoogleCredential(invalidSignature, 'booknow-web-client', { fetchImpl, now }),
      /Google akkauntini tasdiqlab/,
    )
  })

})
