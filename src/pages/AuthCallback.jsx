import { useEffect, useMemo } from 'react'

function AuthCallback() {
  const callback = useMemo(() => {
    const { search, hash } = window.location
    const params = new URLSearchParams(search)
    const hashParams = new URLSearchParams(hash.replace(/^#/, ''))
    const hasResponse = params.has('code')
      || params.has('access_token')
      || hashParams.has('access_token')
      || hashParams.has('code')

    return {
      hasResponse,
      isAndroid: /Android/i.test(navigator.userAgent),
      deepLink: `uz.booknow.app://auth/callback${search}${hash}`,
    }
  }, [])

  useEffect(() => {
    if (callback.isAndroid && callback.hasResponse) {
      window.location.href = callback.deepLink
    }

    const fallbackTimer = window.setTimeout(() => {
      window.location.replace('/')
    }, 3000)

    return () => window.clearTimeout(fallbackTimer)
  }, [callback])

  return (
    <main className="auth-callback-page">
      <section className="auth-callback-card">
        <p className="auth-callback-eyebrow">BOOKNOW</p>
        <h1>Kirish tasdiqlandi</h1>
        <p>BookNow ilovasiga qaytib, davom eting.</p>
        <a className="auth-callback-button" href={callback.deepLink}>
          BookNow ilovasiga qaytish
        </a>
        <a className="auth-callback-web-link" href="/">
          Saytda davom etish
        </a>
      </section>
    </main>
  )
}

export default AuthCallback
