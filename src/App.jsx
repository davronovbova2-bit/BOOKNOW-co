import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import CategorySection from './components/CategorySection.jsx'
import AdvertisementPage from './components/AdvertisementPage.jsx'
import BookingPage from './components/BookingPage.jsx'
import ChatPage from './components/ChatPage.jsx'
import ExplorePage from './components/ExplorePage.jsx'
import Icon from './components/Icon.jsx'
import LoginPage from './components/LoginPage.jsx'
import MyBookingsPage from './components/MyBookingsPage.jsx'
import NotificationsPage from './components/NotificationsPage.jsx'
import OnboardingTutorial from './components/OnboardingTutorial.jsx'
import PaymentMethodsPage from './components/PaymentMethodsPage.jsx'
import ProfilePage from './components/ProfilePage.jsx'
import SavedPlacesPage from './components/SavedPlacesPage.jsx'
import SettingsPage from './components/SettingsPage.jsx'
import Sidebar from './components/Sidebar.jsx'
import BookNowLogo from './components/BookNowLogo.jsx'
import PaidAdsCarousel from './components/PaidAdsCarousel.jsx'
import SuperAdminPage from './components/SuperAdminPage.jsx'
import TopBar from './components/TopBar.jsx'
import { exploreCategories } from './data/discover.js'
import { useAppSettings } from './context/AppSettingsContext.jsx'
import { useAuth } from './context/AuthContext.js'
import { useBusinesses } from './context/BusinessContext.js'
import { useProfile } from './context/ProfileContext.js'
import { supabase } from './lib/supabase.js'
import { getSupportAdminProfile } from './utils/support-admin.js'
import AuthCallback from './pages/AuthCallback.jsx'

const BusinessAdminPage = lazy(() => import('./components/BusinessAdminPage.jsx'))
const CreateBusinessPage = lazy(() => import('./components/CreateBusiness.jsx'))
const superAdminEmail = import.meta.env.VITE_SUPER_ADMIN_EMAIL || ''
const tutorialSeenStorageKey = 'booknow_tutorial_seen'
const publicAdsStorageKey = 'booknow.public-ads'
const legacyPublicAdsStorageKey = 'booknow_cached_ads'

function readCachedAds() {
  try {
    const storedAds = window.localStorage.getItem(publicAdsStorageKey)
      || window.localStorage.getItem(legacyPublicAdsStorageKey)
    if (!storedAds) return []
    const ads = JSON.parse(storedAds)
    return Array.isArray(ads) ? ads : []
  } catch (error) {
    console.warn('Could not read cached BookNow advertisements:', error)
    return []
  }
}

function writeCachedAds(ads) {
  try {
    const adsForCache = ads.map((ad) => ({
      ...ad,
      image_url: ad.image_url?.startsWith('data:') ? '' : ad.image_url,
    }))
    window.localStorage.setItem(publicAdsStorageKey, JSON.stringify(adsForCache))
    window.localStorage.setItem(legacyPublicAdsStorageKey, JSON.stringify(adsForCache))
  } catch (error) {
    console.warn('Could not save cached BookNow advertisements:', error)
  }
}

function hasSeenTutorial() {
  try {
    return window.localStorage.getItem(tutorialSeenStorageKey) === 'true'
  } catch (error) {
    console.error('Could not read the onboarding tutorial preference:', error)
    return false
  }
}

function isSuperAdminPath(pathname) {
  return pathname.replace(/\/+$/, '') === '/super-admin'
}

function AppIntro() {
  return createPortal(
    <div className="app-intro-overlay" role="status" aria-label="BOOKNOW ilovasi yuklanmoqda">
      <div className="app-intro-brand">
        <BookNowLogo variant="intro" />
        <span className="app-intro-tagline">HAR LAHZA QADRLI</span>
        <span className="app-intro-loader" aria-hidden="true"><i /></span>
      </div>
    </div>,
    document.body,
  )
}

function mergeCategoryDefinitions(categories = []) {
  const merged = new Map(exploreCategories.map((category) => [category.name, category]))
  categories.forEach((category) => {
    if (!category?.name) return
    const base = merged.get(category.name)
    merged.set(category.name, {
      ...base,
      ...category,
      image: category.image_url || category.image || base?.image || '',
      icon: category.icon || base?.icon || 'sparkle',
    })
  })
  return Array.from(merged.values())
}

const mobileNavigation = [
  { section: 'Home', label: 'nav.home', icon: 'home' },
  { section: 'Explore', label: 'nav.explore', icon: 'explore' },
  { section: 'Chat', label: 'nav.chat', icon: 'messages' },
  { section: 'My bookings', label: 'nav.bookings', icon: 'calendar' },
  { section: 'Business Admin', label: 'nav.businessShort', icon: 'briefcase' },
  { section: 'Super Admin', label: 'Super Admin', icon: 'shield' },
  { section: 'Profile', label: 'nav.profile', icon: 'profile' },
]

function getBookingVenueIdFromPath() {
  const match = window.location.pathname.match(/^\/booking\/([a-z0-9-]+)\/?$/i)
  return match?.[1] || null
}

function getBusinessIdFromPath() {
  return window.location.pathname === '/business-admin'
    ? new URLSearchParams(window.location.search).get('business')
    : null
}

function getChatUserIdFromPath() {
  const match = window.location.pathname.match(/^\/chat\/([a-z0-9-]+)\/?$/i)
  return match?.[1] || null
}

function getChatPartnerFromHistory(partnerId = getChatUserIdFromPath()) {
  const partner = window.history.state?.partner
  return partnerId && partner?.id === partnerId ? partner : null
}

function getInitialDestination(isAuthenticated) {
  const { pathname, search } = window.location
  const params = new URLSearchParams(search)
  const next = params.get('next')
  if (next) return next
  if (params.has('payment_reference') && !isAuthenticated) return '/payment-methods'
  if (pathname !== '/' && pathname !== '/login' && !isAuthenticated) return `${pathname}${search}`
  return '/'
}

class BusinessPageErrorBoundary extends Component {
  state = { hasError: false, error: null }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('Business page render failed:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message
        || String(this.state.error || 'Xatolik tafsiloti mavjud emas.')
      return (
        <section className="section-page" role="alert">
          <h1>Biznes sahifasini ochib bo‘lmadi</h1>
          <p className="business-form-error">
            Sahifada xatolik yuz berdi. Bosh sahifaga qaytib, qayta urinib ko‘ring.
          </p>
          <pre className="business-form-error">{errorMessage}</pre>
          <a className="business-apply-button" href="/">Bosh sahifaga qaytish</a>
        </section>
      )
    }
    return this.props.children
  }
}

function App() {
  const { t, settings, updateSetting } = useAppSettings()
  const { profile, isRegistered, role: profileRole } = useProfile()
  const { user, isAuthenticated, isLoading: authLoading, signOut } = useAuth()
  const {
    businesses,
    ownedBusinesses,
    isLoading: businessesLoading,
    loadError: businessesLoadError,
    loadErrorMessage: businessesLoadErrorMessage,
  } = useBusinesses()
  const [bookingVenueId, setBookingVenueId] = useState(getBookingVenueIdFromPath)
  const [businessId, setBusinessId] = useState(getBusinessIdFromPath)
  const [chatUserId, setChatUserId] = useState(getChatUserIdFromPath)
  const [chatVenueId, setChatVenueId] = useState(() => new URLSearchParams(window.location.search).get('venue'))
  const [chatPartner, setChatPartner] = useState(getChatPartnerFromHistory)
  const [activeNav, setActiveNav] = useState(() => (
    window.location.pathname === '/login'
      ? 'Login'
      : !isAuthenticated && window.location.pathname !== '/'
        && window.location.pathname !== '/explore'
        ? 'Login'
        : window.location.pathname === '/explore'
          ? 'Explore'
        : getBookingVenueIdFromPath()
          ? 'Booking'
            : window.location.pathname === '/chat' || getChatUserIdFromPath()
              ? 'Chat'
          : new URLSearchParams(window.location.search).has('payment_reference')
            ? 'Payment methods'
            : 'Home'
  ))
  const [pendingDestination, setPendingDestination] = useState(() => getInitialDestination(isAuthenticated))
  const [activeCategory, setActiveCategory] = useState('All')
  const [query, setQuery] = useState('')
  const location = settings.location
  const homeSearchRef = useRef(null)
  const [todayTimestamp] = useState(() => Date.now())
  const [activeAds, setActiveAds] = useState(readCachedAds)
  const [activeCategories, setActiveCategories] = useState(exploreCategories)
  const [supportError, setSupportError] = useState('')
  const pendingSupportRef = useRef(false)
  const supportHandlerRef = useRef(null)
  const [showAppIntro, setShowAppIntro] = useState(true)
  const [showTutorial, setShowTutorial] = useState(false)
  const [showAdRequestModal, setShowAdRequestModal] = useState(false)
  const [adRequestBusinessId, setAdRequestBusinessId] = useState('')
  const standaloneSections = [
    'Notifications',
    'Profile',
    'Business Admin',
    'Advertisement',
    'My bookings',
    'Chat',
    'Payment methods',
    'Saved',
    'Settings',
    'Super Admin',
  ]

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timerId = window.setTimeout(() => {
      setShowAppIntro(false)
      if (!hasSeenTutorial()) setShowTutorial(true)
    }, reducedMotion ? 250 : 2700)
    return () => window.clearTimeout(timerId)
  }, [])

  function completeTutorial() {
    try {
      window.localStorage.setItem(tutorialSeenStorageKey, 'true')
    } catch (error) {
      console.error('Could not save the onboarding tutorial preference:', error)
    }
    setShowTutorial(false)
  }

  useEffect(() => {
    function syncRoute() {
      const { pathname, search } = window.location
      if (isSuperAdminPath(pathname)) {
        if (authLoading) return
        if (!superAdminEmail || user?.email !== superAdminEmail) {
          window.history.replaceState({}, '', '/')
          setActiveNav('Home')
          setBookingVenueId(null)
          setBusinessId(null)
          setChatUserId(null)
          setChatVenueId(null)
          return
        }
        setActiveNav('Super Admin')
        setBookingVenueId(null)
        setBusinessId(null)
        setChatUserId(null)
        setChatVenueId(null)
        return
      }
      if (pathname === '/login') {
        if (isAuthenticated) {
          window.history.replaceState({}, '', '/')
          setActiveNav('Home')
          setBookingVenueId(null)
          setBusinessId(null)
          setChatUserId(null)
          setChatVenueId(null)
          return
        }
        setPendingDestination(new URLSearchParams(search).get('next') || '/')
        setActiveNav('Login')
        setBookingVenueId(null)
        setBusinessId(null)
        setChatUserId(null)
        setChatVenueId(null)
        return
      }

      if (pathname === '/business-create' && !isAuthenticated) {
        setActiveNav('Business Admin')
        setBookingVenueId(null)
        setBusinessId(null)
        setChatUserId(null)
        setChatVenueId(null)
        return
      }

      if (pathname === '/' && new URLSearchParams(search).has('payment_reference')) {
        if (!isAuthenticated) {
          const destination = '/payment-methods'
          setPendingDestination(destination)
          window.history.replaceState({}, '', `/login?next=${encodeURIComponent(destination)}`)
          setActiveNav('Login')
          return
        }
        setActiveNav('Payment methods')
        return
      }

      if (!isAuthenticated && pathname !== '/' && pathname !== '/explore') {
        const destination = `${pathname}${search}`
        setPendingDestination(destination)
        window.history.replaceState({}, '', `/login?next=${encodeURIComponent(destination)}`)
        setActiveNav('Login')
        setBookingVenueId(null)
        setChatUserId(null)
        setChatVenueId(null)
        return
      }

      const venueId = getBookingVenueIdFromPath()
      if (venueId) {
        setBookingVenueId(venueId)
        setBusinessId(null)
        setChatUserId(null)
        setActiveNav('Booking')
      } else if (pathname === '/chat' || getChatUserIdFromPath()) {
        setBookingVenueId(null)
        setBusinessId(null)
        setChatUserId(null)
        setChatVenueId(null)
        const partnerId = getChatUserIdFromPath()
        setChatUserId(partnerId)
        setChatPartner(getChatPartnerFromHistory(partnerId))
        setChatVenueId(new URLSearchParams(search).get('venue'))
        setActiveNav('Chat')
      } else if (pathname === '/explore') {
        const category = new URLSearchParams(search).get('category') || 'All'
        setActiveCategory(category)
        setBookingVenueId(null)
        setBusinessId(null)
        setActiveNav('Explore')
      } else if (pathname === '/support') {
        window.history.replaceState({}, '', '/')
        setBookingVenueId(null)
        setBusinessId(null)
        setChatUserId(null)
        setChatVenueId(null)
        setActiveNav('Home')
        pendingSupportRef.current = true
      } else if (isSuperAdminPath(pathname)) {
        window.history.replaceState({}, '', '/super-admin')
        setBookingVenueId(null)
        setChatUserId(null)
        setBusinessId(null)
        setActiveNav('Super Admin')
      } else {
        const routeSections = {
          '/profile': 'Profile',
          '/saved': 'Saved',
          '/my-bookings': 'My bookings',
          '/notifications': 'Notifications',
          '/payment-methods': 'Payment methods',
          '/settings': 'Settings',
          '/advertisement': 'Advertisement',
          '/business-admin': 'Business Admin',
          '/business-create': 'Business Admin',
          '/chat': 'Chat',
        }
        setBookingVenueId(null)
        setChatUserId(null)
        setChatVenueId(null)
        setBusinessId(pathname === '/business-admin'
          ? new URLSearchParams(search).get('business')
          : null)
        setActiveNav(routeSections[pathname] || 'Home')
      }
    }

    window.addEventListener('popstate', syncRoute)
    if (window.location.pathname !== '/' || new URLSearchParams(window.location.search).has('payment_reference')) {
      syncRoute()
    }
    return () => window.removeEventListener('popstate', syncRoute)
  }, [authLoading, isAuthenticated, user?.email])

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    let requestInFlight = false
    let requestRevision = 0
    async function loadAds() {
      if (requestInFlight) return
      requestInFlight = true
      const currentRequestRevision = ++requestRevision
      const requestTimeoutId = window.setTimeout(() => {
        if (currentRequestRevision === requestRevision) requestInFlight = false
      }, 2000)
      try {
        const { data, error } = await supabase
          .from('ads')
          .select('id, business_id, title, subtitle, image_url, target_url, tier, expires_at, created_at')
          .eq('is_active', true)
          .eq('payment_status', 'paid')
          .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
          .order('created_at', { ascending: false })
        if (error) throw error
        if (active && currentRequestRevision === requestRevision) {
          const nextAds = data || []
          setActiveAds(nextAds)
          writeCachedAds(nextAds)
        }
      } catch (error) {
        console.error('Could not refresh active advertisements:', error)
      } finally {
        window.clearTimeout(requestTimeoutId)
        if (currentRequestRevision === requestRevision) requestInFlight = false
      }
    }
    void loadAds()
    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') void loadAds()
    }
    window.addEventListener('booknow:resume', refreshWhenVisible)
    const channel = supabase
      .channel('booknow-public-ads')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ads' }, () => void loadAds())
      .subscribe()
    return () => {
      active = false
      window.removeEventListener('booknow:resume', refreshWhenVisible)
      void supabase.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    let wasHidden = document.visibilityState === 'hidden'
    let lastRecoveryAt = 0
    function recoverAfterReturn() {
      if (document.visibilityState !== 'visible') {
        wasHidden = true
        return
      }
      if (!wasHidden && Date.now() - lastRecoveryAt < 30000) return
      wasHidden = false
      lastRecoveryAt = Date.now()
      window.dispatchEvent(new Event('booknow:resume'))
    }

    document.addEventListener('visibilitychange', recoverAfterReturn)
    window.addEventListener('focus', recoverAfterReturn)
    return () => {
      document.removeEventListener('visibilitychange', recoverAfterReturn)
      window.removeEventListener('focus', recoverAfterReturn)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    async function loadCategories() {
      const { data, error } = await supabase
        .from('platform_categories')
        .select('name, image_url')
        .eq('is_active', true)
        .order('name')
      if (error) {
        console.error('Could not load active platform categories:', error.message)
        return
      }
      if (active) {
        setActiveCategories(mergeCategoryDefinitions(data || []))
      }
    }
    void loadCategories()
    const channel = supabase
      .channel('booknow-public-categories')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'platform_categories' }, () => void loadCategories())
      .subscribe()
    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    supportHandlerRef.current = openSuperAdminSupport
  })

  useEffect(() => {
    if (!isAuthenticated || !pendingSupportRef.current) return
    pendingSupportRef.current = false
    void supportHandlerRef.current?.()
  }, [isAuthenticated])

  useEffect(() => {
    function focusHomeSearch(event) {
      if (
        homeSearchRef.current
        && (event.metaKey || event.ctrlKey)
        && event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault()
        homeSearchRef.current?.focus()
      }
    }

    window.addEventListener('keydown', focusHomeSearch)
    return () => window.removeEventListener('keydown', focusHomeSearch)
  }, [])

  useEffect(() => {
    const city = location.split(',')[0].trim()
    const localizedCity = settings.language === 'uz-UZ' && city === 'Tashkent' ? 'Toshkent' : city
    document.title = settings.language === 'uz-UZ'
      ? `BOOKNOW — ${localizedCity}ni kashf eting`
      : settings.language === 'ru-RU'
        ? `BOOKNOW — Откройте для себя ${localizedCity}`
        : `BOOKNOW — Discover ${localizedCity}`
  }, [location, settings.language])

  function requireLogin(destination) {
    setPendingDestination(destination)
    setBookingVenueId(null)
    setBusinessId(null)
    setChatVenueId(null)
    const loginUrl = `/login?next=${encodeURIComponent(destination)}`
    if (window.location.pathname === '/login') {
      window.history.replaceState({}, '', loginUrl)
    } else {
      window.history.pushState({ booknowLogin: true }, '', loginUrl)
    }
    setActiveNav('Login')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function returnToHome() {
    window.history.replaceState({}, '', '/')
    setBookingVenueId(null)
    setBusinessId(null)
    setChatUserId(null)
    setChatVenueId(null)
    setPendingDestination('/')
    setActiveNav('Home')
  }

  function completeLogin() {
    const destination = pendingDestination || new URLSearchParams(window.location.search).get('next') || '/'
    let target
    try {
      target = new URL(destination, window.location.origin)
    } catch {
      target = new URL('/', window.location.origin)
    }
    if (target.origin !== window.location.origin) target = new URL('/', window.location.origin)
    if (
      isSuperAdminPath(target.pathname)
      && (!superAdminEmail || user?.email !== superAdminEmail)
    ) {
      target = new URL('/', window.location.origin)
    }

    const venueId = target.pathname.match(/^\/booking\/([a-z0-9-]+)\/?$/i)?.[1]
    if (venueId) {
      window.history.replaceState({ booknowBooking: true }, '', target.pathname)
      setBookingVenueId(venueId)
      setBusinessId(null)
      setChatUserId(null)
      setActiveNav('Booking')
    } else if (target.pathname === '/chat' || target.pathname.match(/^\/chat\/([a-z0-9-]+)\/?$/i)) {
      const partnerId = target.pathname.match(/^\/chat\/([a-z0-9-]+)\/?$/i)?.[1] || null
      window.history.replaceState({}, '', `${target.pathname}${target.search}`)
      setBookingVenueId(null)
      setBusinessId(null)
      setChatUserId(partnerId)
      setChatVenueId(target.searchParams.get('venue'))
      setActiveNav('Chat')
    } else if (target.pathname === '/explore') {
      const category = target.searchParams.get('category') || 'All'
      const exploreParams = new URLSearchParams({ category })
      const searchTerm = target.searchParams.get('q')?.trim()
      if (searchTerm) exploreParams.set('q', searchTerm)
      window.history.replaceState({}, '', `/explore?${exploreParams.toString()}`)
      setActiveCategory(category)
      setBookingVenueId(null)
      setBusinessId(null)
      setActiveNav('Explore')
    } else if (target.pathname === '/support') {
      window.history.replaceState({}, '', '/')
      setBookingVenueId(null)
      setBusinessId(null)
      setChatUserId(null)
      setChatVenueId(null)
      setActiveNav('Home')
      pendingSupportRef.current = true
    } else {
      const routeSections = {
        '/profile': 'Profile',
        '/saved': 'Saved',
        '/my-bookings': 'My bookings',
        '/notifications': 'Notifications',
        '/payment-methods': 'Payment methods',
        '/settings': 'Settings',
        '/advertisement': 'Advertisement',
        '/business-admin': 'Business Admin',
        '/business-create': 'Business Admin',
        '/chat': 'Chat',
      }
      const section = routeSections[target.pathname]
      const businessQuery = target.pathname === '/business-admin' ? target.search : ''
      window.history.replaceState({}, '', section ? `${target.pathname}${businessQuery}` : '/')
      setBookingVenueId(null)
      setChatUserId(null)
      setBusinessId(
        target.pathname === '/business-admin'
          ? target.searchParams.get('business')
          : null,
      )
      setActiveNav(section || 'Home')
    }
    setPendingDestination('/')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function finishLogout() {
    signOut()
    returnToHome()
  }

  function changeLocation(nextLocation) {
    updateSetting('location', nextLocation)
  }

  function clearBookingRoute() {
    if (getBookingVenueIdFromPath()) {
      window.history.replaceState({}, '', '/')
      setBookingVenueId(null)
    }
  }

  function openBooking(venueId) {
    if (!isAuthenticated) {
      requireLogin(`/booking/${encodeURIComponent(venueId)}`)
      return
    }
    window.history.pushState({ booknowBooking: true }, '', `/booking/${encodeURIComponent(venueId)}`)
    setBookingVenueId(venueId)
    setBusinessId(null)
    setChatUserId(null)
    setActiveNav('Booking')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function openAdRequest(requestBusinessId = '') {
    if (!isAuthenticated) {
      requireLogin('/advertisement')
      return
    }
    setAdRequestBusinessId(requestBusinessId)
    setShowAdRequestModal(true)
  }

  function openChat(userId = null, venueId = null, partner = null) {
    if (!isAuthenticated) {
      requireLogin(userId ? `/chat/${encodeURIComponent(userId)}` : '/chat')
      return
    }
    const chatPath = userId ? `/chat/${encodeURIComponent(userId)}` : '/chat'
    const destination = venueId ? `${chatPath}?venue=${encodeURIComponent(venueId)}` : chatPath
    window.history.pushState(partner ? { partner } : {}, '', destination)
    setBookingVenueId(null)
    setBusinessId(null)
    setChatUserId(userId)
    setChatVenueId(venueId)
    setChatPartner(partner)
    setActiveNav('Chat')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function openSuperAdminSupport() {
    setSupportError('')
    if (!isAuthenticated) {
      pendingSupportRef.current = true
      requireLogin('/support')
      return
    }

    const normalizedEmail = user?.email?.trim().toLowerCase()
    const configuredAdminEmail = superAdminEmail.trim().toLowerCase()
    if (
      profileRole === 'super_admin'
      || user?.role === 'super_admin'
      || (configuredAdminEmail && normalizedEmail === configuredAdminEmail)
    ) {
      openChat()
      return
    }

    if (!supabase) {
      setSupportError(t('support.supabaseMissing'))
      return
    }

    try {
      const partner = await getSupportAdminProfile()
      openChat(partner.id, null, partner)
    } catch (error) {
      console.error('Could not find the Super Admin support account:', error)
      setSupportError(error instanceof Error ? error.message : t('support.lookupError'))
    }
  }

  function returnToChats() {
    window.history.replaceState({}, '', '/chat')
    setChatUserId(null)
    setChatVenueId(null)
    setChatPartner(null)
    setActiveNav('Chat')
  }

  function openBusiness(business) {
    const destination = `/business-admin?business=${encodeURIComponent(business.id)}`
    window.history.pushState({}, '', destination)
    setBusinessId(business.id)
    setBookingVenueId(null)
    setActiveNav('Business Admin')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function openBusinessCreate() {
    if (!isAuthenticated) {
      requireLogin('/business-create')
      return
    }

    window.history.pushState({}, '', '/business-create')
    setBookingVenueId(null)
    setBusinessId(null)
    setChatUserId(null)
    setChatVenueId(null)
    setActiveNav('Business Admin')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function closeBusiness() {
    window.history.replaceState({}, '', '/business-admin')
    setBusinessId(null)
  }

  function returnFromBooking() {
    if (window.history.state?.booknowBooking) {
      window.history.back()
      return
    }

    window.history.replaceState({}, '', '/explore?category=All')
    setActiveCategory('All')
    setActiveNav('Explore')
  }

  function openExplore(category = 'All', searchTerm = '') {
    const categoryAliases = {
      Football: 'Football Fields',
      Dining: 'Restaurants',
      Wellness: 'SPA & Wellness',
    }
    const selectedCategory = categoryAliases[category] || category
    const normalizedSearch = searchTerm.trim()
    const exploreParams = new URLSearchParams({ category: selectedCategory })
    if (normalizedSearch) exploreParams.set('q', normalizedSearch)
    const exploreUrl = `/explore?${exploreParams.toString()}`
    clearBookingRoute()
    setBusinessId(null)
    if (window.location.pathname === '/explore') {
      window.history.replaceState({}, '', exploreUrl)
    } else {
      window.history.pushState({}, '', exploreUrl)
    }
    setActiveCategory(
      selectedCategory === 'All' || activeCategories.some((item) => item.name === selectedCategory)
        ? selectedCategory
        : 'All',
    )
    setActiveNav('Explore')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleNavigation(section) {
    if (!isAuthenticated && section !== 'Home' && section !== 'Explore') {
      const destinations = {
        Explore: '/explore?category=All',
        Profile: '/profile',
        'My bookings': '/my-bookings',
        Saved: '/saved',
        'Payment methods': '/payment-methods',
        Settings: '/settings',
        Advertisement: '/advertisement',
        'Business Admin': '/business-admin',
        Notifications: '/notifications',
        Chat: '/chat',
        'Super Admin': '/super-admin',
      }
      requireLogin(destinations[section] || '/')
      return
    }

    if (section === 'Explore') {
      openExplore()
      return
    }

    if (section === 'Home') {
      returnToHome()
      return
    }

    if (section === 'Super Admin') {
      if (!superAdminEmail || user?.email !== superAdminEmail) {
        returnToHome()
        return
      }
      clearBookingRoute()
      setBusinessId(null)
      window.history.pushState({}, '', '/super-admin')
      setActiveNav('Super Admin')
      return
    }

    const destinations = {
      Profile: '/profile',
      'My bookings': '/my-bookings',
      Saved: '/saved',
      'Payment methods': '/payment-methods',
      Settings: '/settings',
      Advertisement: '/advertisement',
      'Business Admin': '/business-admin',
      Notifications: '/notifications',
      Chat: '/chat',
    }
    clearBookingRoute()
    setBusinessId(null)
    const destination = destinations[section]
    if (destination) window.history.pushState({}, '', destination)
    if (section === 'Chat') {
      setChatUserId(null)
      setChatVenueId(null)
    }
    setActiveNav(section)
  }

  function selectExploreCategory(category) {
    setActiveCategory(category)
    const exploreParams = new URLSearchParams(window.location.search)
    exploreParams.set('category', category)
    window.history.replaceState({}, '', `/explore?${exploreParams.toString()}`)
  }

  const publicBusinesses = businesses.filter((business) => (
    business.isActive !== false && business.businessListing !== false
  ))
  const knownCategoryNames = new Set(activeCategories.map((category) => category.name))
  const homeCategories = mergeCategoryDefinitions([
    ...activeCategories,
    ...publicBusinesses
      .filter((business) => !knownCategoryNames.has(business.category))
      .map((business) => ({
        name: business.category,
        image: business.image,
      })),
  ]).map((category) => ({
    ...category,
    count: publicBusinesses.filter((business) => business.category === category.name).length,
  }))
  const homeDate = new Intl.DateTimeFormat(settings.language, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date(todayTimestamp)).toLocaleUpperCase(settings.language)
  const homeHour = new Date(todayTimestamp).getHours()
  const greetingPeriod = homeHour < 12 ? 'morning' : homeHour < 18 ? 'afternoon' : 'evening'
  const searchShortcut = navigator.platform.startsWith('Mac') ? '⌘ K' : 'Ctrl K'

  const bookingVenue = publicBusinesses.find((business) => business.id === bookingVenueId) || null

  if (window.location.pathname === '/auth-callback') {
    return <AuthCallback />
  }

  if (activeNav === 'Login') {
    return (
      <>
        <LoginPage onSuccess={completeLogin} onBack={returnToHome} />
        {showTutorial && <OnboardingTutorial onComplete={completeTutorial} />}
        {showAppIntro && <AppIntro />}
      </>
    )
  }

  return (
    <div className="app-shell" id="home">
      <Sidebar
        activeNav={activeNav}
        onNavigate={handleNavigation}
        onOpenSupport={openSuperAdminSupport}
      />

      <div className="page-column">
        {!standaloneSections.includes(activeNav) && (
          <TopBar
            activeNav={activeNav}
            location={location}
            onLocationChange={changeLocation}
            onOpenNotifications={() => handleNavigation('Notifications')}
            onOpenSaved={() => handleNavigation('Saved')}
            onOpenProfile={() => handleNavigation('Profile')}
          />
        )}

        {supportError && <p className="support-navigation-error" role="alert">{supportError}</p>}

        <main
          key={`${activeNav}-${bookingVenueId || businessId || chatUserId || ''}`}
          className={
            activeNav === 'Booking'
              ? 'dashboard booking-dashboard'
              : activeNav === 'Explore'
              ? 'dashboard explore-dashboard'
              : activeNav === 'Notifications'
                ? 'dashboard notifications-dashboard'
                : activeNav === 'Profile'
                  ? 'dashboard profile-dashboard'
                  : ['My bookings', 'Payment methods', 'Saved', 'Settings', 'Advertisement', 'Business Admin', 'Super Admin'].includes(activeNav)
                    ? 'dashboard section-dashboard'
                    : activeNav === 'Chat'
                      ? 'dashboard chat-dashboard'
                    : 'dashboard'
          }
        >
          {activeNav === 'Booking' ? (
            <BookingPage
              key={bookingVenueId || 'unknown'}
              venue={bookingVenue}
              location={location}
              onBack={returnFromBooking}
              onChat={openChat}
              onViewBookings={() => handleNavigation('My bookings')}
            />
          ) : activeNav === 'Chat' ? (
            <ChatPage
              userId={chatUserId}
              venueId={chatVenueId}
              partner={chatPartner}
              onOpenConversation={openChat}
              onBackToChats={returnToChats}
            />
          ) : activeNav === 'Explore' ? (
            <ExplorePage
              key={activeCategory}
              categories={homeCategories}
              selectedCategory={activeCategory}
              location={location}
              businesses={publicBusinesses}
              isLoading={businessesLoading}
              loadError={businessesLoadError}
              loadErrorMessage={businessesLoadErrorMessage}
              vipBusinessIds={activeAds.filter((ad) => ad.tier === 'vip_top').map((ad) => ad.business_id)}
              onSelectCategory={selectExploreCategory}
              onBook={openBooking}
              onCreateBusiness={openBusinessCreate}
              onBack={() => handleNavigation('Home')}
            />
          ) : activeNav === 'Notifications' ? (
            <NotificationsPage onBack={() => handleNavigation('Home')} />
          ) : activeNav === 'Profile' ? (
            <ProfilePage
              onNavigate={handleNavigation}
              onLogout={finishLogout}
              onOpenSupport={openSuperAdminSupport}
              onOpenTutorial={() => setShowTutorial(true)}
            />
          ) : activeNav === 'My bookings' ? (
            <MyBookingsPage
              onBack={() => handleNavigation('Profile')}
              onExplore={openExplore}
            />
          ) : activeNav === 'Saved' ? (
            <SavedPlacesPage
              onBack={() => handleNavigation('Profile')}
              onExplore={openExplore}
            />
          ) : activeNav === 'Payment methods' ? (
            <PaymentMethodsPage onBack={() => handleNavigation('Profile')} />
          ) : activeNav === 'Settings' ? (
            <SettingsPage
              onBack={() => handleNavigation('Profile')}
              onOpenSupport={openSuperAdminSupport}
              onOpenTutorial={() => setShowTutorial(true)}
            />
          ) : activeNav === 'Business Admin' ? (
            window.location.pathname === '/business-create' ? (
              <BusinessPageErrorBoundary key="create-business">
                <Suspense fallback={<div className="business-loading" role="status">{t('business.loading')}</div>}>
                  <CreateBusinessPage />
                </Suspense>
              </BusinessPageErrorBoundary>
            ) : (
              <BusinessPageErrorBoundary key="business-admin">
                <Suspense fallback={<div className="business-loading" role="status">{t('business.loading')}</div>}>
                  <BusinessAdminPage
                    categories={activeCategories}
                    businessId={businessId}
                    authLoading={authLoading}
                    onBack={() => handleNavigation('Home')}
                    onOpenBusiness={openBusiness}
                    onCloseBusiness={closeBusiness}
                    onChat={openChat}
                    onBuyAds={() => openAdRequest(businessId)}
                  />
                </Suspense>
              </BusinessPageErrorBoundary>
            )
          ) : activeNav === 'Advertisement' ? (
            <AdvertisementPage
              initialBusinessId={adRequestBusinessId}
              onBack={() => handleNavigation('Home')}
              onChat={openChat}
              onCreateBusiness={openBusinessCreate}
            />
          ) : activeNav === 'Super Admin' ? (
            <SuperAdminPage
              onBack={() => handleNavigation('Home')}
              onChat={openChat}
              onCreateBusiness={openBusinessCreate}
            />
          ) : (
            <>
              <div className="content-column">
                <section className="welcome-section" aria-labelledby="welcome-title">
                  <div>
                    <p className="eyebrow">{homeDate}</p>
                    <h1 id="welcome-title">
                      {t(`home.greeting.${greetingPeriod}`, {
                        name: isRegistered ? profile.firstName : t('account.guest'),
                      })}
                    </h1>
                    <p className="welcome-copy">{t('home.subtitle')}</p>
      </div>
                  <div className="welcome-location">
                    <span className="location-dot" />
                    <span>{location}</span>
                    <Icon name="chevronDown" size={14} />
                  </div>
                </section>

                <form
                  className="search-field"
                  role="search"
                  aria-label={t('home.search')}
                  onSubmit={(event) => {
                    event.preventDefault()
                    openExplore('All', query)
                  }}
                >
                  <button
                    className="home-search-submit"
                    type="submit"
                    aria-label={t('home.search')}
                  >
                    <Icon name="search" size={20} />
                  </button>
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    ref={homeSearchRef}
                    placeholder={t('home.search')}
                    aria-label={t('home.search')}
                  />
                  <span className="search-shortcut">{searchShortcut}</span>
                </form>

                <PaidAdsCarousel
                  ads={activeAds.filter((ad) => ad.tier === 'hero_banner')}
                  onBook={openBooking}
                  onRequestAd={openAdRequest}
                />

                {businessesLoadError && publicBusinesses.length === 0 && (
                  <p className="business-form-error" role="alert">
                    {businessesLoadErrorMessage || t('business.loadError')}
                  </p>
                )}
                <CategorySection
                  categories={homeCategories}
                  activeCategory={activeCategory}
                  isLoading={businessesLoading}
                  onSelect={openExplore}
                  onOpenExplore={() => openExplore()}
                />

                <footer className="page-footer">
                  <span>BOOKNOW</span>
                  <span>{t('home.footer')}</span>
                  <button type="button" onClick={openSuperAdminSupport}>{t('profile.help')}</button>
                </footer>
              </div>

              <aside className="right-rail">
                <section className="reservation-card">
                  <div className="rail-card-top">
                    <span className="live-indicator" />
                    <span>{t('home.tonight', { city: location.split(',')[0].toUpperCase() })}</span>
                  </div>
                  <h2>{t('home.planned')}</h2>
                  <p>{t('home.railCopy')}</p>
                  <button
                    className="reservation-button"
                    onClick={() => openExplore()}
                  >
                    {t('home.exploreTonight')} <Icon name="arrowRight" size={16} />
                  </button>
                  <div className="reservation-art" aria-hidden="true">
                    <span className="art-orbit orbit-one" />
                    <span className="art-orbit orbit-two" />
                    <span className="art-sun" />
                  </div>
                </section>
              </aside>
            </>
          )}
        </main>
      </div>

      {activeNav !== 'Login' && (
        <nav className="mobile-nav" aria-label={t('nav.menu')}>
          {mobileNavigation
            .filter((item) => (
              (item.section !== 'Business Admin' || ownedBusinesses.length > 0)
              && (item.section !== 'Super Admin' || (superAdminEmail && user?.email === superAdminEmail))
            ))
            .map((item) => (
            <button
              key={item.section}
              className={
                (activeNav === item.section ||
                  (item.section === 'Profile' &&
                    (
                      ['My bookings', 'Payment methods', 'Settings'].includes(activeNav)
                      || (activeNav === 'Business Admin' && ownedBusinesses.length === 0)
                    )))
                  ? 'mobile-nav-item active'
                  : 'mobile-nav-item'
              }
              onClick={() => handleNavigation(item.section)}
              aria-label={t(item.label)}
            >
              <Icon name={item.icon} size={20} />
              <span>{t(item.label)}</span>
            </button>
          ))}
        </nav>
      )}
      {showAppIntro && <AppIntro />}
      {showTutorial && <OnboardingTutorial onComplete={completeTutorial} />}
      {showAdRequestModal && (
        <AdvertisementPage
          initialBusinessId={adRequestBusinessId}
          onBack={() => setShowAdRequestModal(false)}
          onChat={openChat}
          onCreateBusiness={() => {
            setShowAdRequestModal(false)
            openBusinessCreate()
          }}
        />
      )}
    </div>
  )
}

export default App
