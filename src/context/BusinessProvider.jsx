import { useEffect, useState } from 'react'
import { exploreCategories } from '../data/discover.js'
import { getBusinessCategoryProfile } from '../data/business-categories.js'
import {
  getBusinessPricingErrorKey,
  serializeBusinessPricing,
} from '../data/business-pricing.js'
import {
  getBusinessImagePaths,
  uploadBusinessImages,
  removeUploadedBusinessImages,
} from '../lib/business-images.js'
import {
  getSupabaseConfigurationError,
  requireSupabaseAuthUser,
  supabase,
} from '../lib/supabase.js'
import {
  normalizeUzbekMobilePhone,
  UZBEK_MOBILE_PHONE_ERROR,
} from '../utils/uzbek-mobile-phone.js'
import { BusinessContext } from './BusinessContext.js'
import { useAuth } from './AuthContext.js'

const businessCacheVersion = 1
const legacyBusinessCacheKey = 'booknow_cached_venues'
const businessColumns = [
  'id', 'owner_id', 'category', 'name', 'description', 'phone', 'address',
  'location', 'latitude', 'longitude', 'place_id', 'map_url', 'price_uzs',
  'unit', 'image_url', 'images', 'rating', 'distance', 'outdoor', 'available_today',
  'configuration', 'pricing', 'additional_services', 'primary_offers',
  'open_time', 'close_time', 'created_at', 'business_listing', 'is_active',
  'is_verified', 'is_featured',
].join(', ')
const bookingColumns = [
  'id', 'business_id', 'customer_id', 'user_id', 'owner_id', 'customer_name',
  'customer_phone', 'summary', 'summary_lines', 'booking_date', 'booking_time',
  'start_time', 'notes', 'amount_uzs', 'total_price', 'payment_receipt_url',
  'status', 'created_at', 'updated_at',
].join(', ')

function getBusinessCacheKey(userId) {
  return `booknow.business-data.${userId || 'public'}`
}

function readBusinessCache(userId) {
  try {
    const raw = window.localStorage.getItem(getBusinessCacheKey(userId))
    if (raw) {
      const cached = JSON.parse(raw)
      if (cached?.version === businessCacheVersion && Array.isArray(cached.businesses)) {
        return {
          businesses: cached.businesses,
          bookings: Array.isArray(cached.bookings) ? cached.bookings : [],
        }
      }
    }
    const legacyRaw = window.localStorage.getItem(legacyBusinessCacheKey)
    if (!legacyRaw) return null
    const legacyCache = JSON.parse(legacyRaw)
    const legacyBusinesses = Array.isArray(legacyCache)
      ? legacyCache
      : legacyCache?.businesses
    if (!Array.isArray(legacyBusinesses)) return null
    return { businesses: legacyBusinesses, bookings: [] }
  } catch (error) {
    console.warn('Could not read cached BookNow venue data:', error)
    return null
  }
}

function writeBusinessCache(userId, nextBusinesses, nextBookings) {
  try {
    const businessesForCache = nextBusinesses.map((business) => ({
      ...business,
      image: business.image?.startsWith('data:') ? '' : business.image,
      additionalServices: (business.additionalServices || []).map((service) => ({
        ...service,
        image: service.image?.startsWith('data:') ? '' : service.image,
      })),
      primaryOffers: (business.primaryOffers || []).map((offer) => ({
        ...offer,
        image: offer.image?.startsWith('data:') ? '' : offer.image,
      })),
    }))
    window.localStorage.setItem(getBusinessCacheKey(userId), JSON.stringify({
      version: businessCacheVersion,
      businesses: businessesForCache,
      bookings: nextBookings,
    }))
    window.localStorage.setItem(legacyBusinessCacheKey, JSON.stringify(
      businessesForCache.filter((business) => (
        business.isActive !== false && business.businessListing !== false
      )),
    ))
  } catch (error) {
    console.warn('Could not save cached BookNow venue data:', error)
  }
}

function readCachedOwnerId() {
  try {
    const raw = window.localStorage.getItem('booknow.auth.user')
      || window.localStorage.getItem('booknow_user')
    const cachedUser = raw ? JSON.parse(raw) : null
    return typeof cachedUser?.id === 'string' ? cachedUser.id : ''
  } catch (error) {
    console.warn('Could not read the cached BookNow account for business creation:', error)
    return ''
  }
}

function createId() {
  return window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `booknow-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function hasIncompletePricedItems(items = []) {
  return items.some((item) => {
    const hasName = Boolean(item.name.trim())
    const hasPrice = item.priceUzs !== ''
    return (hasName || hasPrice) && (
      !hasName
      || !hasPrice
      || !Number.isFinite(Number(item.priceUzs))
      || Number(item.priceUzs) < 0
    )
  })
}

function getErrorMessage(error, fallback) {
  if (typeof error === 'string') return error
  if (typeof error?.message === 'string') return error.message
  return fallback
}

function fromBusinessRow(row) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    category: row.category,
    name: row.name,
    description: row.description || '',
    phone: row.phone,
    address: row.address,
    location: row.location || {
      address: row.address,
      latitude: row.latitude,
      longitude: row.longitude,
      placeId: row.place_id,
    },
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    placeId: row.place_id || '',
    mapUrl: row.map_url || '',
    price: Number(row.price_uzs),
    unit: row.unit || '',
    image: row.image_url,
    images: Array.isArray(row.images) ? row.images : [],
    rating: Number(row.rating || 0),
    distance: Number(row.distance || 0),
    outdoor: Boolean(row.outdoor),
    today: Boolean(row.available_today),
    configuration: row.configuration || {},
    pricing: row.pricing || {},
    additionalServices: row.additional_services || [],
    primaryOffers: row.primary_offers || [],
    openTime: String(row.open_time).slice(0, 5),
    closeTime: String(row.close_time).slice(0, 5),
    createdAt: row.created_at,
    businessListing: Boolean(row.business_listing),
    isActive: row.is_active !== false,
    isVerified: Boolean(row.is_verified),
    isFeatured: Boolean(row.is_featured),
  }
}

function toBusinessRow(business) {
  return {
    id: business.id,
    owner_id: business.ownerId,
    category: business.category,
    name: business.name,
    description: business.description,
    phone: business.phone,
    address: business.address,
    location: business.location,
    latitude: business.latitude,
    longitude: business.longitude,
    place_id: business.placeId || null,
    map_url: business.mapUrl || '',
    price_uzs: business.price,
    unit: business.unit,
    image_url: business.image,
    images: Array.isArray(business.images) ? business.images : [],
    rating: business.rating || 0,
    distance: business.distance || 0,
    outdoor: Boolean(business.outdoor),
    available_today: business.today !== false,
    configuration: business.configuration || {},
    pricing: business.pricing || {},
    additional_services: business.additionalServices || [],
    primary_offers: business.primaryOffers || [],
    open_time: business.openTime,
    close_time: business.closeTime,
    business_listing: business.businessListing !== false,
    is_active: business.isActive !== false,
    is_verified: Boolean(business.isVerified),
    is_featured: Boolean(business.isFeatured),
  }
}

function fromBookingRow(row, businesses) {
  const business = businesses.find((item) => item.id === row.business_id)
  return {
    id: row.id,
    businessId: row.business_id,
    ownerId: row.owner_id || business?.ownerId || '',
    businessName: business?.name || '',
    category: business?.category || '',
    businessPhone: business?.phone || '',
    businessAddress: business?.address || '',
    businessMapUrl: business?.mapUrl || '',
    customerId: row.user_id || row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    summary: row.summary,
    summaryLines: row.summary_lines || [],
    date: row.booking_date,
    time: String(row.start_time || row.booking_time).slice(0, 5),
    notes: row.notes || '',
    amountUzs: Number(row.total_price ?? row.amount_uzs),
    paymentReceiptUrl: row.payment_receipt_url || '',
    status: row.status === 'accepted' ? 'confirmed' : row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function BusinessProvider({ children }) {
  const { user, isLoading: authLoading } = useAuth()
  const userId = user?.id
  const [businesses, setBusinesses] = useState(() => readBusinessCache(userId)?.businesses || [])
  const [bookings, setBookings] = useState(() => readBusinessCache(userId)?.bookings || [])
  const [isLoading, setIsLoading] = useState(() => !readBusinessCache(userId))
  const [loadError, setLoadError] = useState(false)
  const [loadErrorMessage, setLoadErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    if (authLoading) return () => { active = false }
    if (!supabase) {
      setBusinesses([])
      setBookings([])
      setLoadError(true)
      setLoadErrorMessage(getSupabaseConfigurationError())
      setIsLoading(false)
      return () => { active = false }
    }

    const cachedData = readBusinessCache(userId)
    if (cachedData) {
      setBusinesses(cachedData.businesses)
      setBookings(cachedData.bookings)
    } else {
      setBusinesses([])
      setBookings([])
    }
    setLoadError(false)
    setLoadErrorMessage('')
    setIsLoading(!cachedData)
    let requestInFlight = false
    let requestRevision = 0
    function handleLoadError(error) {
      if (!active) return
      setLoadError(true)
      setLoadErrorMessage(getErrorMessage(error, 'Supabase maʼlumotlarini yuklab boʻlmadi.'))
    }

    async function loadData() {
      if (requestInFlight) return
      requestInFlight = true
      const currentRequestRevision = ++requestRevision
      const requestTimeoutId = window.setTimeout(() => {
        if (currentRequestRevision === requestRevision) requestInFlight = false
      }, 2000)
      try {
        let businessQuery = supabase.from('businesses').select(businessColumns)
        businessQuery = userId
          ? businessQuery
          .or(`and(is_active.eq.true,business_listing.eq.true),owner_id.eq.${userId}`)
          : businessQuery
          .eq('is_active', true)
          .eq('business_listing', true)
        const [businessResult, bookingResult] = await Promise.all([
          businessQuery.order('created_at', { ascending: false }),
          userId
            ? supabase.from('bookings')
              .select(bookingColumns)
              .or(`user_id.eq.${userId},customer_id.eq.${userId},owner_id.eq.${userId}`)
              .order('created_at', { ascending: false })
            : Promise.resolve({ data: [], error: null }),
        ])
        if (businessResult.error) throw businessResult.error
        if (bookingResult.error) throw bookingResult.error

        const nextBusinesses = (businessResult.data || []).map(fromBusinessRow)
        const nextBookings = (bookingResult.data || []).map((booking) => (
          fromBookingRow(booking, nextBusinesses)
        ))
        if (active && currentRequestRevision === requestRevision) {
          setBusinesses(nextBusinesses)
          setBookings(nextBookings)
          writeBusinessCache(userId, nextBusinesses, nextBookings)
          setLoadError(false)
          setLoadErrorMessage('')
        }
      } finally {
        window.clearTimeout(requestTimeoutId)
        if (currentRequestRevision === requestRevision) requestInFlight = false
      }
    }

    function refreshData() {
      const refreshPromise = loadData()
        .catch(handleLoadError)
      let timeoutId
      const timeoutPromise = new Promise((resolve) => {
        timeoutId = window.setTimeout(resolve, 2000)
      })
      void Promise.race([refreshPromise, timeoutPromise])
        .finally(() => window.clearTimeout(timeoutId))
        .then(() => {
          if (active) setIsLoading(false)
        })
    }

    refreshData()
    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') refreshData()
    }
    window.addEventListener('booknow:resume', refreshWhenVisible)
    const channel = supabase
      .channel(`booknow-business-data-${userId || 'public'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'businesses' }, refreshData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, refreshData)
      .subscribe()

    return () => {
      active = false
      window.removeEventListener('booknow:resume', refreshWhenVisible)
      void supabase.removeChannel(channel)
    }
  }, [authLoading, userId])

  async function createBusiness(input) {
    const ownerId = user?.id || readCachedOwnerId()
    if (!ownerId || user?.isDemo) throw new Error('Biznes yaratish uchun haqiqiy akkauntga kiring.')
    const authUser = await requireSupabaseAuthUser(ownerId)
    const authenticatedOwnerId = authUser.id || ownerId
    const { data: existingProfile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', authenticatedOwnerId)
      .maybeSingle()
    if (profileError) throw profileError
    if (!existingProfile) {
      const { error: ensureProfileError } = await supabase.rpc('ensure_user_profile')
      if (ensureProfileError) throw ensureProfileError
      const { data: ensuredProfile, error: verifyProfileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', authenticatedOwnerId)
        .maybeSingle()
      if (verifyProfileError) throw verifyProfileError
      if (!ensuredProfile) throw new Error('Foydalanuvchi profili Supabase bazasida yaratilmagan.')
    }
    const category = exploreCategories.find((item) => item.name === input.category)
      || (typeof input.category === 'string' ? { name: input.category } : null)
    const categoryProfile = getBusinessCategoryProfile(input.category)
    const name = input.name.trim()
    const address = input.location?.address?.trim() || ''
    const hasLocation = input.location != null
    const latitude = hasLocation ? Number(input.location.latitude) : 0
    const longitude = hasLocation ? Number(input.location.longitude) : 0
    const locationIsValid = !hasLocation || (
      Boolean(address)
      && Number.isFinite(latitude)
      && latitude >= -90
      && latitude <= 90
      && Number.isFinite(longitude)
      && longitude >= -180
      && longitude <= 180
    )
    const location = {
      name: hasLocation ? input.location.name?.trim() || address : '',
      address,
      latitude,
      longitude,
      placeId: hasLocation ? input.location.placeId || '' : '',
    }
    const image = typeof input.image === 'string' && input.image.trim()
      ? input.image.trim()
      : category?.image || ''
    const additionalServices = (input.additionalServices || [])
      .filter((service) => (
        service.name.trim()
        && service.priceUzs !== ''
        && Number.isFinite(Number(service.priceUzs))
        && Number(service.priceUzs) >= 0
      ))
      .map((service) => ({
        id: service.id || createId(),
        name: service.name.trim(),
        priceUzs: Number(service.priceUzs),
        image: service.image || '',
      }))
    const primaryOffers = (input.primaryOffers || [])
      .filter((offer) => offer.name.trim() && offer.priceUzs !== '')
      .map((offer) => ({
        id: offer.id || createId(),
        name: offer.name.trim(),
        priceUzs: Number(offer.priceUzs),
        image: offer.image || '',
      }))
    const price = Number(input.priceUzs)
    const normalizedPhone = normalizeUzbekMobilePhone(input.phone)
    const pricingErrorKey = getBusinessPricingErrorKey(input.category, input.pricing)
    if (
      !category
      || !category.name.trim()
      || !categoryProfile
      || !name
      || !image
      || !locationIsValid
      || !normalizedPhone
      || !Number.isFinite(price)
      || price < 0
      || pricingErrorKey
      || hasIncompletePricedItems(input.additionalServices || [])
      || (categoryProfile.primaryOffers && hasIncompletePricedItems(input.primaryOffers || []))
    ) {
      throw new Error('Biznes maʼlumotlari va asosiy bandlov narxini tekshiring.')
    }

    const businessId = createId()
    const business = {
      id: businessId,
      ownerId: authenticatedOwnerId,
      category: category.name,
      name,
      description: input.description.trim(),
      phone: normalizedPhone,
      address,
      location,
      latitude,
      longitude,
      placeId: location.placeId,
      mapUrl: hasLocation
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}${location.placeId ? `&query_place_id=${encodeURIComponent(location.placeId)}` : ''}`
        : '',
      price,
      unit: categoryProfile.unit,
      image,
      images: [],
      rating: 0,
      distance: 0,
      outdoor: false,
      today: true,
      configuration: input.configuration || {},
      pricing: serializeBusinessPricing(input.category, input.pricing),
      additionalServices,
      primaryOffers,
      openTime: input.openTime,
      closeTime: input.closeTime,
      businessListing: true,
    }
    let uploadedBusiness = business
    let uploadedPaths = []
    try {
      const uploaded = await uploadBusinessImages(business, authenticatedOwnerId, businessId)
      uploadedBusiness = uploaded.business
      uploadedPaths = uploaded.uploadedPaths
    } catch (imageError) {
      let errorMessage
      try {
        errorMessage = imageError?.message || JSON.stringify(imageError) || String(imageError)
      } catch {
        errorMessage = String(imageError)
      }
      console.error('Business image upload failed; continuing with the category placeholder:', imageError)
      window.alert(`Xato: ${errorMessage}. Biznes standart rasm bilan saqlanmoqda.`)
      uploadedBusiness = {
        ...business,
        image: category?.image || image,
        images: [],
        additionalServices: business.additionalServices.map((service) => ({ ...service, image: '' })),
        primaryOffers: business.primaryOffers.map((offer) => ({ ...offer, image: '' })),
      }
    }
    const { data, error } = await supabase
      .from('businesses')
      .insert(toBusinessRow(uploadedBusiness))
      .select('*')
      .single()
    if (error) {
      try {
        await removeUploadedBusinessImages(uploadedPaths)
      } catch (cleanupError) {
        console.error('Could not clean up uploaded business images after insert failure:', cleanupError)
      }
      throw error
    }

    const createdBusiness = fromBusinessRow(data)
    const nextBusinesses = [createdBusiness, ...businesses]
    setBusinesses(nextBusinesses)
    writeBusinessCache(authenticatedOwnerId, nextBusinesses, bookings)
    return createdBusiness
  }

  async function updateBusiness(businessId, update) {
    if (!user || user.isDemo) throw new Error('Biznesni yangilash uchun haqiqiy akkauntga kiring.')
    const authUser = await requireSupabaseAuthUser(user.id)
    const existing = businesses.find((business) => (
      business.id === businessId && business.ownerId === authUser.id
    ))
    if (!existing) throw new Error('Biznesni topib boʻlmadi.')
    if (update.image !== undefined && (
      typeof update.image !== 'string'
      || !update.image.trim()
    )) {
      throw new Error('Biznesning asosiy rasmini qoʻshing.')
    }
    if (update.price !== undefined && (!Number.isFinite(Number(update.price)) || Number(update.price) < 0)) {
      throw new Error('Asosiy narxni tekshiring.')
    }
    if (update.pricing && getBusinessPricingErrorKey(existing.category, update.pricing)) {
      throw new Error('Yoqilgan xizmatlar narxlarini tekshiring.')
    }
    if (Array.isArray(update.additionalServices) && hasIncompletePricedItems(update.additionalServices)) {
      throw new Error('Qoʻshimcha xizmatlar narxlarini tekshiring.')
    }
    if (Array.isArray(update.primaryOffers) && getBusinessCategoryProfile(existing.category).primaryOffers && (
      update.primaryOffers.some((offer) => (
        !offer.name.trim()
        || offer.priceUzs === ''
        || !Number.isFinite(Number(offer.priceUzs))
        || Number(offer.priceUzs) < 0
      ))
    )) {
      throw new Error('Menyu bandlari va narxlarini tekshiring.')
    }

    const nextBusiness = {
      ...existing,
      ...update,
      unit: getBusinessCategoryProfile(existing.category).unit || existing.unit,
      pricing: update.pricing
        ? serializeBusinessPricing(existing.category, update.pricing)
        : existing.pricing,
      primaryOffers: Array.isArray(update.primaryOffers)
        ? update.primaryOffers.map((offer) => ({
          ...offer,
          id: offer.id || createId(),
          name: offer.name.trim(),
          priceUzs: Number(offer.priceUzs),
        }))
        : existing.primaryOffers,
      additionalServices: Array.isArray(update.additionalServices)
        ? update.additionalServices
          .filter((service) => service.name.trim() && service.priceUzs !== '')
          .map((service) => ({
            ...service,
            id: service.id || createId(),
            name: service.name.trim(),
            priceUzs: Number(service.priceUzs),
          }))
        : existing.additionalServices,
    }
    if (nextBusiness.additionalServices.some((service) => (
      !service.name || !Number.isFinite(service.priceUzs) || service.priceUzs < 0
    ))) {
      throw new Error('Qoʻshimcha xizmatlar narxlarini tekshiring.')
    }

    const uploaded = await uploadBusinessImages(nextBusiness, authUser.id, businessId)
    const { data, error } = await supabase
      .from('businesses')
      .update(toBusinessRow(uploaded.business))
      .eq('id', businessId)
      .select('*')
      .single()
    if (error) {
      await removeUploadedBusinessImages(uploaded.uploadedPaths)
      throw error
    }

    const savedBusiness = fromBusinessRow(data)
    const nextBusinesses = businesses.map((business) => (
      business.id === businessId ? savedBusiness : business
    ))
    setBusinesses(nextBusinesses)
    writeBusinessCache(user.id, nextBusinesses, bookings)
    return savedBusiness
  }

  async function deleteBusiness(businessId) {
    if (!user || user.isDemo) throw new Error('Biznesni oʻchirish uchun haqiqiy akkauntga kiring.')
    const authUser = await requireSupabaseAuthUser(user.id)
    const existing = businesses.find((business) => (
      business.id === businessId && business.ownerId === authUser.id
    ))
    if (!existing) throw new Error('Oʻchiriladigan biznes topilmadi.')

    const imagePaths = getBusinessImagePaths(existing, authUser.id, businessId)
    const { data, error } = await supabase
      .from('businesses')
      .delete()
      .eq('id', businessId)
      .eq('owner_id', authUser.id)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!data) throw new Error('Biznes oʻchirilmadi. Ruxsat yoki ulanishni tekshiring.')

    let imageCleanupError = ''
    try {
      await removeUploadedBusinessImages(imagePaths)
    } catch (cleanupError) {
      imageCleanupError = getErrorMessage(cleanupError, 'Biznes rasmlarini storage’dan oʻchirib boʻlmadi.')
    }

    const nextBusinesses = businesses.filter((business) => business.id !== businessId)
    const nextBookings = bookings.filter((booking) => booking.businessId !== businessId)
    setBusinesses(nextBusinesses)
    setBookings(nextBookings)
    writeBusinessCache(user.id, nextBusinesses, nextBookings)
    return { imageCleanupError }
  }

  async function createBooking(input) {
    if (!user || user.isDemo) throw new Error('Bandlov yuborish uchun haqiqiy akkauntga kiring.')
    const authUser = await requireSupabaseAuthUser(user.id)
    const customerPhone = normalizeUzbekMobilePhone(input.phone || user.phone)
    if (!customerPhone) throw new Error(UZBEK_MOBILE_PHONE_ERROR)
    const business = businesses.find((item) => item.id === input.businessId)
    if (!business) throw new Error('Biznesni topib boʻlmadi.')
    if (!Array.isArray(input.summaryLines) || !input.summaryLines.length) {
      throw new Error('Bandlov maʼlumotlarini toʻliq kiriting.')
    }

    const bookingPayload = {
      business_id: business.id,
      user_id: authUser.id,
      owner_id: business.ownerId,
      customer_id: authUser.id,
      customer_name: user.fullName || `${user.firstName} ${user.lastName}`.trim(),
      customer_phone: customerPhone,
      summary: input.summaryLines.join(' · '),
      summary_lines: input.summaryLines,
      booking_date: input.date,
      booking_time: input.time,
      start_time: input.time,
      notes: input.notes || '',
      amount_uzs: Math.round(input.amountUzs),
      total_price: Math.round(input.amountUzs),
      payment_method: 'cash',
      duration_or_days: 1,
      guests_count: 1,
      selected_options: input.summaryLines,
      status: 'pending',
    }

    if (!supabase) {
      throw new Error(getSupabaseConfigurationError())
    }

    const { data, error } = await supabase
      .from('bookings')
      .insert(bookingPayload)
      .select('*')
      .single()
    if (error) throw error

    const createdBooking = fromBookingRow(data, businesses)
    const nextBookings = [createdBooking, ...bookings]
    setBookings(nextBookings)
    writeBusinessCache(user.id, businesses, nextBookings)
    return createdBooking
  }

  async function updateBookingStatus(bookingId, status) {
    if (!user || user.isDemo) throw new Error('Bandlovni boshqarish uchun haqiqiy akkauntga kiring.')
    if (!supabase) throw new Error(getSupabaseConfigurationError())
    await requireSupabaseAuthUser(user.id)
    if (!['accepted', 'confirmed', 'rejected', 'cancelled'].includes(status)) {
      throw new TypeError('Bandlov holati notoʻgʻri.')
    }

    const { data, error } = await supabase
      .from('bookings')
      .update({ status })
      .eq('id', bookingId)
      .eq('status', 'pending')
      .select('*')
      .maybeSingle()
    if (error) throw error
    if (!data) throw new Error('Bandlov topilmadi yoki u boʻyicha qaror qabul qilingan.')

    const updatedBooking = fromBookingRow(data, businesses)
    const nextBookings = bookings.map((booking) => (
      booking.id === bookingId ? updatedBooking : booking
    ))
    setBookings(nextBookings)
    writeBusinessCache(user.id, businesses, nextBookings)
    return updatedBooking
  }

  const ownedBusinesses = businesses.filter((business) => business.ownerId === user?.id)
  const ownedBusinessIds = new Set(ownedBusinesses.map((business) => business.id))
  const ownedBookings = bookings.filter((booking) => ownedBusinessIds.has(booking.businessId))
  const customerBookings = bookings.filter((booking) => booking.customerId === user?.id)

  return (
    <BusinessContext.Provider value={{
      businesses,
      bookings,
      ownedBusinesses,
      ownedBookings,
      customerBookings,
      isLoading,
      loadError,
      loadErrorMessage,
      createBusiness,
      updateBusiness,
      deleteBusiness,
      createBooking,
      updateBookingStatus,
    }}>
      {children}
    </BusinessContext.Provider>
  )
}
