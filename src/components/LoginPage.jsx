import { useEffect, useRef, useState } from 'react'
import { GoogleLogin } from '@react-oauth/google'
import BookNowLogo from './BookNowLogo.jsx'
import { useAuth } from '../context/AuthContext.js'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import {
  formatUzbekPhoneInput,
  isValidUzbekMobilePhone,
  UZBEK_MOBILE_PHONE_ERROR,
} from '../utils/uzbek-mobile-phone.js'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || ''
const telegramBotUsername = import.meta.env.VITE_TELEGRAM_BOT_USERNAME?.trim() || ''
const isTelegramLocalhost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(window.location.hostname)
const canUseTelegramWidget = Boolean(
  telegramBotUsername
  && !isTelegramLocalhost
  && window.location.protocol === 'https:',
)

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

function getSocialSignInErrorMessage(error) {
  const message = typeof error === 'string'
    ? error
    : error && typeof error.message === 'string'
      ? error.message
      : ''

  if (error?.code === 'PGRST205' || message.includes("Could not find the table 'public.profiles'")) {
    return 'Supabase bazasida public.profiles jadvali yoʻq. supabase/migrations papkasidagi migration SQL faylini Supabase SQL Editor’da ishga tushiring.'
  }
  return message || 'Ijtimoiy tarmoq orqali kirish amalga oshmadi.'
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width="20" height="20">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.5 9.5 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18Z" />
      <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.2 11.4-8.2Z" />
    </svg>
  )
}

function TelegramMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <circle cx="12" cy="12" r="12" fill="#27A7E7" />
      <path fill="#fff" d="m18.7 6.9-2.5 12c-.2.9-.7 1.1-1.4.7l-4-3-1.9 1.8c-.2.2-.4.4-.8.4l.3-4.1 7.5-6.8c.3-.3-.1-.4-.5-.2l-9.3 5.9-4-1.3c-.9-.3-.9-.9.2-1.3l15.6-6c.7-.3 1.3.2 1.1 1.9Z" />
    </svg>
  )
}

function PasswordToggle({ visible, onToggle, label }) {
  return (
    <button
      className="auth-password-toggle"
      type="button"
      aria-label={label}
      aria-pressed={visible}
      onClick={onToggle}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {visible ? (
          <>
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </>
        ) : (
          <>
            <path d="m3 3 18 18M10.6 5.2A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a15.7 15.7 0 0 1-3.1 3.9M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.3 0 2.5-.3 3.5-.8" />
          </>
        )}
      </svg>
    </button>
  )
}

function LoginPage({ onSuccess, onBack }) {
  const { signIn, signUp, signInSocial, signInDemo, loadError, loadErrorMessage } = useAuth()
  const { t } = useAppSettings()
  const [mode, setMode] = useState('signIn')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pendingSocialAuth, setPendingSocialAuth] = useState(null)
  const [showTelegramPreview, setShowTelegramPreview] = useState(false)
  const telegramWidgetRef = useRef(null)
  const authCallbacksRef = useRef({ signInSocial, onSuccess })

  useEffect(() => {
    authCallbacksRef.current = { signInSocial, onSuccess }
  }, [signInSocial, onSuccess])

  useEffect(() => {
    if (!canUseTelegramWidget || !telegramWidgetRef.current) return undefined

    window.onTelegramAuth = (telegramUser) => {
      setError('')
      setNotice('')
      setPendingSocialAuth(null)
      void completeSocialSignIn('telegram', { authData: telegramUser })
    }

    const script = document.createElement('script')
    script.src = 'https://telegram.org/js/telegram-widget.js?22'
    script.async = true
    script.setAttribute('data-telegram-login', telegramBotUsername)
    script.setAttribute('data-size', 'large')
    script.setAttribute('data-request-access', 'write')
    script.setAttribute('data-radius', '8')
    script.setAttribute('data-onauth', 'onTelegramAuth(user)')
    script.onerror = () => setError('Telegram tugmasini yuklab boʻlmadi. Sayt domeni Telegram bot sozlamalarida ruxsat etilganini tekshiring.')
    telegramWidgetRef.current.replaceChildren()
    telegramWidgetRef.current.appendChild(script)

    return () => {
      script.remove()
      delete window.onTelegramAuth
    }
  }, [])

  useEffect(() => {
    if (!showTelegramPreview) return undefined
    function handleEscape(event) {
      if (event.key === 'Escape') setShowTelegramPreview(false)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [showTelegramPreview])

  function resetMessages() {
    setError('')
    setNotice('')
  }

  function changeMode(nextMode) {
    setMode(nextMode)
    resetMessages()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    resetMessages()

    if (mode === 'signUp' && fullName.trim().split(/\s+/).filter(Boolean).length < 2) {
      setError('Ism va familiyangizni toʻliq kiriting.')
      return
    }
    if (mode === 'signUp' && !isValidUzbekMobilePhone(phone)) {
      setError(UZBEK_MOBILE_PHONE_ERROR)
      return
    }
    if (mode === 'signIn' && !isValidEmail(phone) && !isValidUzbekMobilePhone(phone)) {
      setError(UZBEK_MOBILE_PHONE_ERROR)
      return
    }
    if (!password) {
      setError('Parolni kiriting.')
      return
    }
    if (mode === 'signUp' && password.length < 8) {
      setError('Parol kamida 8 ta belgidan iborat boʻlishi kerak.')
      return
    }
    if (mode === 'signUp' && password !== confirmPassword) {
      setError('Parollar mos kelmadi.')
      return
    }
    if (mode === 'signUp' && !termsAccepted) {
      setError('Davom etish uchun foydalanish shartlariga rozilik bildiring.')
      return
    }

    setIsSubmitting(true)
    try {
      if (mode === 'signUp') {
        await signUp({ fullName, phone, password })
      } else {
        await signIn({ identifier: phone, password })
      }
      onSuccess()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Kirish amalga oshmadi. Qayta urinib koʻring.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function completeSocialSignIn(provider, credential) {
    setError('')
    setNotice('')
    setIsSubmitting(true)
    try {
      const callbacks = authCallbacksRef.current
      await callbacks.signInSocial(provider, credential)
      callbacks.onSuccess()
    } catch (socialError) {
      setError(getSocialSignInErrorMessage(socialError))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function completeDemoSignIn() {
    resetMessages()
    setIsSubmitting(true)
    try {
      await signInDemo()
      onSuccess()
    } catch (demoError) {
      setError(demoError instanceof Error
        ? demoError.message
        : 'Demo kirishi muvaffaqiyatsiz. Supabase Auth’da anonim kirishni yoqing.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleGoogleSuccess(response) {
    if (!response.credential) {
      setError('Google akkauntidan tasdiqlovchi javob olinmadi.')
      return
    }
    setPendingSocialAuth({ provider: 'google', credential: response.credential })
    setError('')
    setNotice('')
  }

  function continueWithSocialSignIn() {
    if (!isValidUzbekMobilePhone(phone)) {
      setError(UZBEK_MOBILE_PHONE_ERROR)
      setNotice('')
      return
    }
    void completeSocialSignIn(pendingSocialAuth.provider, {
      credential: pendingSocialAuth.credential,
      phone,
    })
  }

  function showSocialAuthNotice(provider) {
    setError('')
    setNotice(
      provider === 'Google'
        ? 'Google uchun VITE_GOOGLE_CLIENT_ID sozlamasini kiriting va saytingiz manzilini Google Console’da ruxsat eting.'
        : 'Telegram uchun VITE_TELEGRAM_BOT_USERNAME va API serverda TELEGRAM_BOT_TOKEN sozlamalarini kiriting.',
    )
  }

  function showTelegramAuthInfo() {
    setShowTelegramPreview(true)
    setError('')
    setNotice('')
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <button className="auth-brand" type="button" onClick={onBack} aria-label="Bosh sahifaga qaytish">
          <BookNowLogo variant="login" />
        </button>

        <p className="auth-eyebrow">BOOKNOW HISOBI</p>
        <h1 id="auth-title">{mode === 'signIn' ? 'Xush kelibsiz' : 'Booknow’ga qoʻshiling'}</h1>
        <p className="auth-intro">
          {mode === 'signIn'
            ? 'Davom etish uchun akkauntingizga kiring.'
            : 'Joylarni bron qilish yoki biznesingizni joylashtirish uchun akkaunt yarating.'}
        </p>

        <div className="auth-mode-switch" role="tablist" aria-label="Kirish yoki roʻyxatdan oʻtish">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signIn'}
            className={mode === 'signIn' ? 'selected' : ''}
            onClick={() => changeMode('signIn')}
          >
            Kirish
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signUp'}
            className={mode === 'signUp' ? 'selected' : ''}
            onClick={() => changeMode('signUp')}
          >
            Roʻyxatdan oʻtish
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {mode === 'signUp' && (
            <label className="auth-field">
              <span>Ism va Familiya</span>
              <input
                autoComplete="name"
                maxLength={120}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Ism va familiyangiz"
              />
            </label>
          )}

          <label className="auth-field">
            <span>{mode === 'signIn' ? 'Email yoki telefon raqami' : 'Telefon raqami'}</span>
            <input
              required
              autoComplete={mode === 'signIn' ? 'username' : 'tel'}
              inputMode={mode === 'signIn' ? 'email' : 'tel'}
              type={mode === 'signIn' ? 'text' : 'tel'}
              value={phone}
              onChange={(event) => {
                const value = event.target.value
                setPhone(mode === 'signIn' && /[a-z@]/i.test(value) ? value : formatUzbekPhoneInput(value))
              }}
              placeholder={mode === 'signIn' ? 'email@example.com yoki +998 (__) ___-__-__' : '+998 (__) ___-__-__'}
            />
          </label>

          <label className="auth-field">
            <span>Parol</span>
            <span className="auth-password-input">
              <input
                autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Parolingiz"
              />
              <PasswordToggle
                visible={showPassword}
                onToggle={() => setShowPassword((current) => !current)}
                label={showPassword ? 'Parolni yashirish' : 'Parolni koʻrsatish'}
              />
            </span>
          </label>

          {mode === 'signUp' && (
            <>
              <label className="auth-field">
                <span>Parolni tasdiqlash</span>
                <span className="auth-password-input">
                  <input
                    autoComplete="new-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Parolni qayta kiriting"
                  />
                  <PasswordToggle
                    visible={showConfirmPassword}
                    onToggle={() => setShowConfirmPassword((current) => !current)}
                    label={showConfirmPassword ? 'Parolni yashirish' : 'Parolni koʻrsatish'}
                  />
                </span>
              </label>
              <label className="auth-terms">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                />
                <span>Foydalanish shartlari va maxfiylik qoidalariga roziman.</span>
              </label>
            </>
          )}

          {mode === 'signIn' && (
            <button
              className="auth-forgot"
              type="button"
              onClick={() => setNotice('Parolni tiklash xizmati hozircha ulanmagan.')}
            >
              Parolni unutdingizmi?
            </button>
          )}

          {(error || loadError) && (
            <p className="auth-message error" role="alert">
              {error || loadErrorMessage || 'Supabase sozlamalarini tekshiring va qayta urinib koʻring.'}
            </p>
          )}
          {notice && <p className="auth-message" role="status">{notice}</p>}

          <button className="auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Tekshirilmoqda…' : mode === 'signIn' ? 'Kirish' : 'Akkaunt yaratish'}
          </button>
        </form>

        {pendingSocialAuth && (
          <div className="auth-social-phone-step">
            <p className="auth-message" role="status">
              Akkauntingiz tasdiqlandi. Telefon raqamingizni kiriting va davom eting.
            </p>
            <button
              className="auth-submit"
              type="button"
              disabled={isSubmitting}
              onClick={continueWithSocialSignIn}
            >
              {isSubmitting
                ? 'Tekshirilmoqda…'
                : `${pendingSocialAuth.provider === 'google' ? 'Google' : 'Telegram'} bilan davom etish`}
            </button>
          </div>
        )}

        <div className="auth-divider"><span>Yoki tezkor kirish</span></div>
        <div className="auth-socials">
          {googleClientId
            ? (
              <div className="auth-provider-widget auth-google-widget">
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => setError('Google orqali kirish amalga oshmadi. Qayta urinib koʻring.')}
                  theme="filled_black"
                  size="large"
                  shape="rectangular"
                  text="continue_with"
                  width="190"
                  locale="uz"
                />
              </div>
            )
            : (
              <button
                type="button"
                className="auth-social-button"
                onClick={() => showSocialAuthNotice('Google')}
                disabled={isSubmitting}
              >
                <GoogleMark />
                <span>Google orqali davom etish</span>
              </button>
            )}
          {canUseTelegramWidget
            ? <div className="auth-provider-widget auth-telegram-widget" ref={telegramWidgetRef} />
            : (
              <button
                type="button"
                className="auth-social-button"
                onClick={isTelegramLocalhost ? showTelegramAuthInfo : () => showSocialAuthNotice('Telegram')}
                disabled={isSubmitting}
              >
                <TelegramMark />
                <span>Telegram orqali davom etish</span>
              </button>
            )}
        </div>

        {showTelegramPreview && (
          <div
            className="auth-telegram-modal-backdrop"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowTelegramPreview(false)
            }}
          >
            <section
              className="auth-telegram-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="telegram-preview-title"
            >
              <span className="auth-telegram-modal-icon"><TelegramMark /></span>
              <h2 id="telegram-preview-title">Telegram orqali davom etish</h2>
              <p>
                Telegram Login Widget localhost domenida ishlamaydi. Haqiqiy kirish HTTPS
                saytingiz Telegram bot sozlamalarida ruxsat etilgach avtomatik faollashadi.
              </p>
              <button
                type="button"
                className="auth-submit"
                onClick={() => setShowTelegramPreview(false)}
              >
                Tushunarli
              </button>
            </section>
          </div>
        )}

        <p className="auth-demo-note">
          Google va telefon/parol orqali kirish Supabase akkauntingiz bilan ishlaydi.
        </p>
        <button
          className="auth-social-button"
          type="button"
          disabled={isSubmitting}
          onClick={completeDemoSignIn}
        >
          {t('auth.demo')}
        </button>
      </section>
    </main>
  )
}

export default LoginPage
