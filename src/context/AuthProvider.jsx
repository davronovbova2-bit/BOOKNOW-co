import { useEffect, useRef, useState } from 'react'
import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { AuthContext } from './AuthContext.js'
import {
  getSupabaseConfigurationError,
  requireSupabaseAuthUser,
  supabase,
} from '../lib/supabase.js'
import {
  normalizeUzbekMobilePhone,
  UZBEK_MOBILE_PHONE_ERROR,
} from '../utils/uzbek-mobile-phone.js'

const validRoles = ['customer', 'venue_owner', 'super_admin']
const cachedUserStorageKey = 'booknow.auth.user'
const legacyCachedUserStorageKey = 'booknow_user'
const pendingGooglePhoneStorageKey = 'booknow.auth.google.pending-phone'
const authTimeoutMs = 2000
const googleIdentityClientId = '299337697313-kpeleholb3jid137cp9fum06k9k4vvhe.apps.googleusercontent.com'
const googleIdentityScriptUrl = 'https://accounts.google.com/gsi/client'
let googleIdentityScriptPromise

function isNativeGoogleLogin() {
  return Capacitor.isNativePlatform() || navigator.userAgent.includes('wv')
}

function loadGoogleIdentityScript() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  if (googleIdentityScriptPromise) return googleIdentityScriptPromise

  googleIdentityScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = googleIdentityScriptUrl
    script.async = true
    script.defer = true
    script.onload = () => {
      if (window.google?.accounts?.id) {
        resolve(window.google.accounts.id)
      } else {
        reject(new Error('Google Identity Services skripti yuklanmadi.'))
      }
    }
    script.onerror = () => reject(new Error('Google Identity Services skriptini yuklab boʻlmadi.'))
    document.head.appendChild(script)
  }).catch((error) => {
    googleIdentityScriptPromise = null
    throw error
  })

  return googleIdentityScriptPromise
}

function requestGoogleIdentityCredential(identity) {
  return new Promise((resolve, reject) => {
    let settled = false
    let timeoutId
    const finish = (error, credential) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      if (error) reject(error)
      else resolve(credential)
    }

    identity.initialize({
      client_id: googleIdentityClientId,
      callback: (response) => {
        if (!response?.credential) {
          finish(new Error('Google hisob maʼlumotlarini olib boʻlmadi.'))
          return
        }
        finish(null, response.credential)
      },
    })

    timeoutId = window.setTimeout(() => {
      finish(new Error('Google orqali kirish vaqti tugadi. Qayta urinib koʻring.'))
    }, 60000)

    identity.prompt((notification) => {
      if (settled) return
      if (notification.isNotDisplayed()) {
        const reason = notification.getNotDisplayedReason()
        finish(new Error(`Google kirish oynasini koʻrsatib boʻlmadi${reason ? ` (${reason})` : ''}.`))
      } else if (notification.isSkippedMoment()) {
        finish(new Error('Google orqali kirish bekor qilindi.'))
      }
    })
  })
}

function readCachedUser() {
  let cachedUser = null
  try {
    const cachedValue = window.localStorage.getItem(cachedUserStorageKey)
      || window.localStorage.getItem(legacyCachedUserStorageKey)
    cachedUser = cachedValue ? JSON.parse(cachedValue) : null
  } catch (error) {
    console.warn('Could not read the cached BookNow account:', error)
  }
  if (cachedUser && typeof cachedUser.id === 'string') return cachedUser

  try {
    const configuredUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
    if (!configuredUrl) return null
    const projectRef = new URL(configuredUrl).hostname.split('.')[0]
    const storedSession = window.localStorage.getItem(`sb-${projectRef}-auth-token`)
    if (!storedSession) return null
    const parsedSession = JSON.parse(storedSession)
    const authUser = parsedSession?.user || parsedSession?.currentSession?.user
    return authUser && typeof authUser.id === 'string' ? toAppUser(authUser, null) : null
  } catch (error) {
    console.warn('Could not hydrate the cached Supabase account:', error)
    return null
  }
}

function writeCachedUser(user) {
  try {
    if (user) {
      const serializedUser = JSON.stringify(user)
      window.localStorage.setItem(cachedUserStorageKey, serializedUser)
      window.localStorage.setItem(legacyCachedUserStorageKey, serializedUser)
    } else {
      window.localStorage.removeItem(cachedUserStorageKey)
      window.localStorage.removeItem(legacyCachedUserStorageKey)
    }
  } catch (error) {
    console.warn('Could not save the cached BookNow account:', error)
  }
}

function withTimeout(promise, timeoutMs = authTimeoutMs) {
  let timeoutId
  const timeout = new Promise((resolve) => {
    timeoutId = window.setTimeout(() => resolve(null), timeoutMs)
  })
  return Promise.race([promise, timeout]).finally(() => window.clearTimeout(timeoutId))
}

function getNameParts(fullName = '') {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' '),
  }
}

function toAppUser(authUser, profile) {
  const metadata = authUser.user_metadata || {}
  const names = getNameParts(metadata.full_name || '')
  const role = validRoles.includes(profile?.role) ? profile.role : 'customer'
  return {
    id: authUser.id,
    firstName: profile?.first_name || metadata.first_name || names.firstName,
    lastName: profile?.last_name || metadata.last_name || names.lastName,
    fullName: profile?.full_name || metadata.full_name || '',
    email: authUser.email || profile?.email || '',
    phone: profile?.phone || authUser.phone || metadata.phone || '',
    avatar: profile?.avatar_url || metadata.avatar_url || '',
    role,
    isBanned: Boolean(profile?.is_banned),
    isDemo: Boolean(authUser.is_anonymous),
    authProvider: metadata.auth_provider
      || authUser.app_metadata?.provider
      || (authUser.phone ? 'phone' : 'google'),
  }
}

async function ensureUserProfile(authUser) {
  const { error: ensureError } = await supabase.rpc('ensure_user_profile')
  if (ensureError) throw ensureError

  const { data, error } = await supabase
    .from('profiles')
    .select('id, first_name, last_name, full_name, email, phone, avatar_url, role, is_banned')
    .eq('id', authUser.id)
    .single()
  if (error) throw error
  if (!data) throw new Error('Profilni Supabase bazasida yaratib boʻlmadi.')
  if (data.is_banned) {
    await supabase.auth.signOut()
    throw new Error('Akkauntingiz bloklangan. Yordam uchun administrator bilan bog‘laning.')
  }
  return toAppUser(authUser, data)
}

function requireSupabase() {
  if (!supabase) {
    throw new Error(getSupabaseConfigurationError() || 'Supabase sozlanmagan.')
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readCachedUser)
  const userRef = useRef(user)
  const sessionRevisionRef = useRef(0)
  const [isLoading, setIsLoading] = useState(Boolean(supabase) && !user)
  const [loadError, setLoadError] = useState(!supabase)
  const [loadErrorMessage, setLoadErrorMessage] = useState(getSupabaseConfigurationError)

  useEffect(() => {
    if (!isNativeGoogleLogin()) return
    void loadGoogleIdentityScript().catch((error) => {
      console.warn('Google Identity Services preloading failed:', error)
    })
  }, [])

  useEffect(() => {
    if (!supabase) return undefined

    let active = true

    function setCurrentUser(nextUser) {
      userRef.current = nextUser
      setUser(nextUser)
      writeCachedUser(nextUser)
    }

    function handleSessionError(error, revision) {
      if (!active || revision !== sessionRevisionRef.current) return
      setLoadError(true)
      setLoadErrorMessage(error instanceof Error ? error.message : 'Kirish holatini tekshirib boʻlmadi.')
      setIsLoading(false)
    }

    async function hydrateSessionUser(authUser, revision) {
      const profilePromise = (async () => {
        const nextUser = await ensureUserProfile(authUser)
        const pendingGooglePhone = window.sessionStorage.getItem(pendingGooglePhoneStorageKey)
        if (authUser.app_metadata?.provider !== 'google' || !pendingGooglePhone) return nextUser

        const normalizedPhone = normalizeUzbekMobilePhone(pendingGooglePhone)
        if (!normalizedPhone) throw new Error(UZBEK_MOBILE_PHONE_ERROR)
        const { error } = await supabase
          .from('profiles')
          .update({ phone: normalizedPhone })
          .eq('id', authUser.id)
        if (error) throw error
        window.sessionStorage.removeItem(pendingGooglePhoneStorageKey)
        return ensureUserProfile(authUser)
      })()
      const nextUser = await withTimeout(profilePromise)
      if (nextUser && active && revision === sessionRevisionRef.current) {
        setCurrentUser(nextUser)
        setLoadError(false)
        setLoadErrorMessage('')
        setIsLoading(false)
        return
      }

      if (active && revision === sessionRevisionRef.current) {
        if (!userRef.current) {
          setLoadError(true)
          setLoadErrorMessage('Profilni yuklash uzoq davom etmoqda. Internet aloqasini tekshiring.')
        }
        setIsLoading(false)
      }

      profilePromise.then((resolvedUser) => {
        if (!active || revision !== sessionRevisionRef.current) return
        setCurrentUser(resolvedUser)
        setLoadError(false)
        setLoadErrorMessage('')
        setIsLoading(false)
      }).catch((error) => handleSessionError(error, revision))
    }

    function applySession(session, { event = '', force = false } = {}) {
      if (session?.user?.id === userRef.current?.id && (
        event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED'
      )) {
        return Promise.resolve()
      }
      const revision = ++sessionRevisionRef.current
      if (!session?.user) {
        if (active && (force || !userRef.current || event === 'SIGNED_OUT')) {
          setCurrentUser(null)
          setLoadError(false)
          setLoadErrorMessage('')
          setIsLoading(false)
        }
        return Promise.resolve()
      }

      if (session.user.id !== userRef.current?.id) setIsLoading(true)
      return hydrateSessionUser(session.user, revision).catch((error) => {
        handleSessionError(error, revision)
      })
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      queueMicrotask(() => {
        void applySession(session, { event })
      })
    })

    function refreshSessionAfterResume() {
      const sessionPromise = supabase.auth.getSession()
      void withTimeout(sessionPromise).then((sessionResult) => {
        if (!active || !sessionResult) return
        if (sessionResult.error) throw sessionResult.error
        if (sessionResult.data.session) {
          void applySession(sessionResult.data.session, { event: 'RESUME', force: true })
        }
      }).catch((error) => {
        if (userRef.current) {
          console.error('Could not refresh the account after returning to the app:', error)
        } else {
          handleSessionError(error, sessionRevisionRef.current)
        }
      })
    }
    window.addEventListener('booknow:resume', refreshSessionAfterResume)

    const bootRevision = sessionRevisionRef.current
    const sessionPromise = supabase.auth.getSession()
    void withTimeout(sessionPromise).then((sessionResult) => {
      if (!active) return
      if (!sessionResult) {
        if (!userRef.current) {
          setLoadError(true)
          setLoadErrorMessage('Kirish holatini tekshirish uzoq davom etmoqda. Internet aloqasini tekshiring.')
        }
        setIsLoading(false)
        sessionPromise.then(({ data, error }) => {
          if (error) throw error
          if (active && sessionRevisionRef.current === bootRevision) {
            void applySession(data.session, { force: true })
          }
        }).catch((error) => handleSessionError(error, bootRevision))
        return
      }
      if (sessionResult.error) throw sessionResult.error
      if (sessionRevisionRef.current === bootRevision) {
        void applySession(sessionResult.data.session, { force: true })
      }
    }).catch((error) => handleSessionError(error, bootRevision))

    return () => {
      active = false
      window.removeEventListener('booknow:resume', refreshSessionAfterResume)
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined

    let active = true
    let listenerHandle = null
    const handledUrls = new Set()

    async function handleOAuthCallback(url) {
      if (!active || typeof url !== 'string' || !url.startsWith('uz.booknow.app://')) return

      let callbackUrl
      try {
        callbackUrl = new URL(url)
      } catch (error) {
        console.error('Could not parse the BookNow OAuth deep link:', error)
        return
      }

      if (callbackUrl.hostname !== 'auth' || callbackUrl.pathname !== '/callback') return
      if (handledUrls.has(url)) return
      handledUrls.add(url)

      if (!supabase) {
        console.error('Cannot complete the BookNow OAuth deep link without Supabase configuration.')
        window.sessionStorage.removeItem(pendingGooglePhoneStorageKey)
        return
      }

      let sessionError
      try {
        const code = callbackUrl.searchParams.get('code')
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          sessionError = error
        } else {
          const tokens = new URLSearchParams(callbackUrl.hash.replace(/^#/, ''))
          const accessToken = tokens.get('access_token')
          const refreshToken = tokens.get('refresh_token')
          if (!accessToken || !refreshToken) {
            console.error('The BookNow OAuth deep link did not contain a code or a complete session.')
            window.sessionStorage.removeItem(pendingGooglePhoneStorageKey)
            return
          }
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          })
          sessionError = error
        }
      } catch (error) {
        console.error('Could not establish a Supabase session from the BookNow OAuth deep link:', error)
        window.sessionStorage.removeItem(pendingGooglePhoneStorageKey)
        return
      }

      if (sessionError) {
        console.error('Could not establish a Supabase session from the BookNow OAuth deep link:', sessionError)
        window.sessionStorage.removeItem(pendingGooglePhoneStorageKey)
        return
      }

      if (!active) return
      window.history.replaceState({}, '', '/')
      window.dispatchEvent(new PopStateEvent('popstate'))
    }

    async function registerDeepLinkListener() {
      try {
        listenerHandle = await CapacitorApp.addListener('appUrlOpen', ({ url }) => {
          void handleOAuthCallback(url).catch((error) => {
            console.error('Could not process the BookNow OAuth deep link:', error)
          })
        })
        if (!active) {
          await listenerHandle.remove()
          return
        }
      } catch (error) {
        console.error('Could not register the BookNow OAuth deep-link listener:', error)
        return
      }

      try {
        const launchUrl = await CapacitorApp.getLaunchUrl()
        if (active && launchUrl?.url) await handleOAuthCallback(launchUrl.url)
      } catch (error) {
        console.error('Could not read the BookNow app launch URL:', error)
      }
    }

    void registerDeepLinkListener()

    return () => {
      active = false
      if (listenerHandle) {
        void listenerHandle.remove().catch((error) => {
          console.error('Could not remove the BookNow OAuth deep-link listener:', error)
        })
      }
    }
  }, [])

  async function signUp({ fullName, phone, password }) {
    requireSupabase()
    const normalizedPhone = normalizeUzbekMobilePhone(phone)
    const names = getNameParts(fullName)
    if (!normalizedPhone) throw new Error(UZBEK_MOBILE_PHONE_ERROR)
    if (!names.firstName || !names.lastName || password.length < 8) {
      throw new Error('Ism, familiya, telefon va kamida 8 belgili parolni toʻgʻri kiriting.')
    }

    const { data, error } = await supabase.auth.signUp({
      phone: normalizedPhone,
      password,
      options: {
        data: {
          first_name: names.firstName,
          last_name: names.lastName,
          full_name: fullName.trim(),
          phone: normalizedPhone,
          auth_provider: 'phone',
        },
      },
    })
    if (error) throw error
    if (!data.user) throw new Error('Supabase yangi akkauntni qaytarmadi.')
    if (!data.session) {
      throw new Error('Telefon tasdigʻi talab qilinyapti. SMS provayderini sozlang yoki sinov uchun Supabase Auth’da telefon tasdigʻini oʻchiring.')
    }

    const nextUser = await ensureUserProfile(data.user)
    userRef.current = nextUser
    setUser(nextUser)
    writeCachedUser(nextUser)
    setLoadError(false)
    return nextUser
  }

  async function signIn({ identifier, password }) {
    requireSupabase()
    const loginIdentifier = identifier.trim()
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginIdentifier)
    const normalizedPhone = isEmail ? '' : normalizeUzbekMobilePhone(loginIdentifier)
    if ((!isEmail && !normalizedPhone) || !password) {
      throw new Error(isEmail ? 'Email manzil va parolni toʻgʻri kiriting.' : UZBEK_MOBILE_PHONE_ERROR)
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      ...(isEmail ? { email: loginIdentifier } : { phone: normalizedPhone }),
      password,
    })
    if (error) throw error
    if (!data.user) throw new Error('Kirish yakunlanmadi.')
    const nextUser = await ensureUserProfile(data.user)
    userRef.current = nextUser
    setUser(nextUser)
    writeCachedUser(nextUser)
    setLoadError(false)
    return nextUser
  }

  async function signInDemo() {
    requireSupabase()
    const { data, error } = await supabase.auth.signInAnonymously({
      options: {
        data: {
          full_name: 'Demo foydalanuvchi',
          auth_provider: 'demo',
        },
      },
    })
    if (error) throw error
    if (!data.user) throw new Error('Demo hisobini yaratib boʻlmadi.')
    const nextUser = await ensureUserProfile(data.user)
    userRef.current = nextUser
    setUser(nextUser)
    writeCachedUser(nextUser)
    setLoadError(false)
    return nextUser
  }

  async function signInGoogleOAuth(phone) {
    requireSupabase()
    const normalizedPhone = normalizeUzbekMobilePhone(phone)
    if (!normalizedPhone) throw new Error(UZBEK_MOBILE_PHONE_ERROR)
    const isNative = isNativeGoogleLogin()

    if (isNative) {
      window.sessionStorage.removeItem(pendingGooglePhoneStorageKey)
      try {
        const identity = await loadGoogleIdentityScript()
        const credential = await requestGoogleIdentityCredential(identity)
        const { data, error } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: credential,
        })
        if (error) throw error
        if (!data.user) throw new Error('Google orqali kirish yakunlanmadi.')

        await ensureUserProfile(data.user)
        const { error: phoneError } = await supabase
          .from('profiles')
          .update({ phone: normalizedPhone })
          .eq('id', data.user.id)
        if (phoneError) throw phoneError

        const nextUser = await ensureUserProfile(data.user)
        userRef.current = nextUser
        setUser(nextUser)
        writeCachedUser(nextUser)
        setLoadError(false)
        setLoadErrorMessage('')
        setIsLoading(false)
        return true
      } catch (error) {
        window.sessionStorage.removeItem(pendingGooglePhoneStorageKey)
        throw error
      }
    }

    window.sessionStorage.setItem(pendingGooglePhoneStorageKey, normalizedPhone)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth-callback`,
      },
    })
    if (error) {
      window.sessionStorage.removeItem(pendingGooglePhoneStorageKey)
      throw error
    }

    return false
  }

  async function signInTelegramSession(token) {
    requireSupabase()
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      throw new Error('Telegram kirish tokeni yaroqsiz.')
    }

    const deadline = Date.now() + 60000
    let result
    while (Date.now() < deadline) {
      const response = await fetch('/api/telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'complete', token }),
      })
      result = await response.json().catch(() => null)
      if (response.status === 202 && ['pending', 'processing'].includes(result?.status)) {
        await new Promise((resolve) => window.setTimeout(resolve, 500))
        continue
      }
      if (!response.ok || result?.status !== 'approved' || !result.email || !result.token_hash) {
        throw new Error(result?.error || 'Telegram kirishini yakunlab boʻlmadi.')
      }
      break
    }
    if (!result?.email || !result?.token_hash) throw new Error('Telegram kirish soʻrovining vaqti tugadi.')

    const { data, error } = await supabase.auth.verifyOtp({
      email: result.email,
      token_hash: result.token_hash,
      type: 'magiclink',
    })
    if (error) throw error
    if (!data.user) throw new Error('Telegram orqali Supabase sessiyasi ochilmadi.')

    const nextUser = await ensureUserProfile(data.user)
    userRef.current = nextUser
    setUser(nextUser)
    writeCachedUser(nextUser)
    setLoadError(false)
    setLoadErrorMessage('')
    setIsLoading(false)
    return nextUser
  }

  async function updateUser(nextUser) {
    requireSupabase()
    if (!user || !nextUser || nextUser.id !== user.id) {
      throw new Error('Profilni yangilash uchun tizimga kiring.')
    }
    const authUser = await requireSupabaseAuthUser(user.id)
    const normalizedPhone = normalizeUzbekMobilePhone(nextUser.phone)
    if (!normalizedPhone) throw new Error(UZBEK_MOBILE_PHONE_ERROR)

    const { data, error } = await supabase
      .from('profiles')
      .update({
        first_name: nextUser.firstName.trim(),
        last_name: nextUser.lastName.trim(),
        full_name: nextUser.fullName.trim(),
        email: nextUser.email.trim(),
        phone: normalizedPhone,
        avatar_url: nextUser.avatar || '',
      })
      .eq('id', authUser.id)
      .select('id, first_name, last_name, full_name, email, phone, avatar_url, role, is_banned')
      .single()
    if (error) throw error

    const updatedUser = toAppUser({ ...user, ...nextUser }, data)
    userRef.current = updatedUser
    setUser(updatedUser)
    writeCachedUser(updatedUser)
    return updatedUser
  }

  async function signOut() {
    requireSupabase()
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    userRef.current = null
    setUser(null)
    writeCachedUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        loadError,
        loadErrorMessage,
        signIn,
        signUp,
        signInGoogleOAuth,
        signInTelegramSession,
        signInDemo,
        signOut,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
