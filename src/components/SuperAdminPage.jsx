import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'
import VenueEmptyState from './VenueEmptyState.jsx'
import { useAuth } from '../context/AuthContext.js'
import { supabase } from '../lib/supabase.js'
import { formatUzbekPhoneInput, normalizeUzbekMobilePhone, UZBEK_MOBILE_PHONE_ERROR } from '../utils/uzbek-mobile-phone.js'

const tabs = [
  { id: 'overview', label: 'Boshqaruv paneli', icon: 'home' },
  { id: 'ads', label: 'Reklama va to‘lovlar', icon: 'sparkle' },
  { id: 'categories', label: 'Yangi bo‘lim arizalari', icon: 'explore' },
  { id: 'venues', label: 'Joylar nazorati', icon: 'pin' },
  { id: 'users', label: 'Foydalanuvchilar va bronlar', icon: 'profile' },
]

const emptyData = {
  ads: [],
  orders: [],
  adRequests: [],
  requests: [],
  categories: [],
  businesses: [],
  profiles: [],
  bookings: [],
}

function formatPrice(value) {
  return `${Number(value || 0).toLocaleString('ru-RU')} UZS`
}

function SuperAdminPage({ onBack, onChat, onCreateBusiness }) {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('overview')
  const [data, setData] = useState(emptyData)
  const [metrics, setMetrics] = useState({
    users: 0,
    businesses: 0,
    bookings: 0,
    revenue: 0,
    pendingAds: 0,
    pendingCategories: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const [hasMoreProfiles, setHasMoreProfiles] = useState(false)
  const [isLoadingMoreProfiles, setIsLoadingMoreProfiles] = useState(false)
  const [hasMoreBookings, setHasMoreBookings] = useState(false)
  const [isLoadingMoreBookings, setIsLoadingMoreBookings] = useState(false)
  const [categoryName, setCategoryName] = useState('')
  const [categoryImage, setCategoryImage] = useState('')
  const [bannerDraft, setBannerDraft] = useState({
    title: '',
    subtitle: '',
    image_url: '',
    target_url: '',
    tier: 'hero_banner',
    business_id: '',
    duration_days: 7,
  })
  const [editingAdId, setEditingAdId] = useState(null)
  const [editingBusinessId, setEditingBusinessId] = useState(null)
  const [businessDraft, setBusinessDraft] = useState({ name: '', description: '', phone: '' })
  const [workingId, setWorkingId] = useState('')

  const loadData = useCallback(async () => {
    if (!supabase) {
      setError('Supabase sozlanmagan.')
      setIsLoading(false)
      return
    }

    const [
      adsResult,
      ordersResult,
      adRequestsResult,
      requestsResult,
      categoriesResult,
      businessesResult,
      profilesResult,
      bookingsResult,
      metricsResult,
    ] = await Promise.all([
      supabase.from('ads').select('id, title, subtitle, image_url, target_url, tier, business_id, duration_days, is_active, expires_at, created_at, payment_status, price_uzs').order('created_at', { ascending: false }),
      supabase.from('ad_orders').select('id, title, tier, price_uzs, duration_days, payment_status, telegram_invoice_id, created_at').order('created_at', { ascending: false }),
      supabase.from('ad_requests').select('id, user_id, business_id, title, subtitle, image_url, target_url, tier, duration_days, price_uzs, contact_phone, status, created_at').order('created_at', { ascending: false }),
      supabase.from('category_requests').select('id, user_id, business_name, requested_category_name, description, phone, status, admin_note, created_at').order('created_at', { ascending: false }),
      supabase.from('platform_categories').select('id, name, image_url, is_active').order('name'),
      supabase.from('businesses').select('id, name, title, category, phone, business_listing, is_active, is_verified, is_featured, description, image_url, created_at').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, first_name, last_name, email, phone, avatar_url, role, is_banned, created_at').order('created_at', { ascending: false }).range(0, 199),
      supabase.from('bookings').select('*').order('created_at', { ascending: false }).range(0, 199),
      supabase.rpc('get_super_admin_metrics'),
    ])
    const resultError = [
      adsResult.error,
      ordersResult.error,
      adRequestsResult.error,
      requestsResult.error,
      categoriesResult.error,
      businessesResult.error,
      profilesResult.error,
      bookingsResult.error,
      metricsResult.error,
    ].find(Boolean)

    if (resultError) {
      setError(resultError.message)
      setIsLoading(false)
      return
    }

    const nextData = {
      ads: adsResult.data || [],
      orders: ordersResult.data || [],
      adRequests: adRequestsResult.data || [],
      requests: requestsResult.data || [],
      categories: categoriesResult.data || [],
      businesses: businessesResult.data || [],
      profiles: profilesResult.data || [],
      bookings: bookingsResult.data || [],
    }
    setHasMoreBookings((bookingsResult.data || []).length === 200)
    setHasMoreProfiles((profilesResult.data || []).length === 200)
    setData(nextData)
    setMetrics({
      users: Number(metricsResult.data.users || 0),
      businesses: Number(metricsResult.data.businesses || 0),
      bookings: Number(metricsResult.data.bookings || 0),
      revenue: Number(metricsResult.data.revenue || 0),
      pendingAds: Number(metricsResult.data.pendingAds || 0),
      pendingCategories: Number(metricsResult.data.pendingCategories || 0),
    })
    setError('')
    setIsLoading(false)
  }, [])

  useEffect(() => {
    const initialLoadId = window.setTimeout(() => { void loadData() }, 0)
    if (!supabase) return undefined

    const channel = supabase
      .channel('booknow-super-admin-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ads' }, () => void loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ad_orders' }, () => void loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ad_requests' }, () => void loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'category_requests' }, () => void loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'platform_categories' }, () => void loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'businesses' }, () => void loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => void loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => void loadData())
      .subscribe()
    return () => {
      window.clearTimeout(initialLoadId)
      void supabase.removeChannel(channel)
    }
  }, [loadData])

  async function runAction(id, action) {
    setWorkingId(id)
    setNotice('')
    setError('')
    try {
      await action()
      setNotice('O‘zgarish saqlandi.')
      await loadData()
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Amalni bajarib bo‘lmadi.')
    } finally {
      setWorkingId('')
    }
  }

  async function loadMoreBookings() {
    if (!supabase || isLoadingMoreBookings || !hasMoreBookings) return
    setIsLoadingMoreBookings(true)
    try {
      const start = data.bookings.length
      const { data: nextBookings, error: pageError } = await supabase
        .from('bookings')
        .select('id, business_id, user_id, customer_id, customer_name, booking_date, booking_time, status, amount_uzs, created_at')
        .order('created_at', { ascending: false })
        .range(start, start + 199)
      if (pageError) throw pageError
      setData((current) => ({ ...current, bookings: [...current.bookings, ...(nextBookings || [])] }))
      setHasMoreBookings((nextBookings || []).length === 200)
    } catch (pageError) {
      setError(pageError instanceof Error ? pageError.message : 'Bronlarni yuklab bo‘lmadi.')
    } finally {
      setIsLoadingMoreBookings(false)
    }
  }

  async function loadMoreProfiles() {
    if (!supabase || isLoadingMoreProfiles || !hasMoreProfiles) return
    setIsLoadingMoreProfiles(true)
    try {
      const start = data.profiles.length
      const { data: nextProfiles, error: pageError } = await supabase
        .from('profiles')
        .select('id, full_name, first_name, last_name, email, phone, avatar_url, role, is_banned, created_at')
        .order('created_at', { ascending: false })
        .range(start, start + 199)
      if (pageError) throw pageError
      setData((current) => ({ ...current, profiles: [...current.profiles, ...(nextProfiles || [])] }))
      setHasMoreProfiles((nextProfiles || []).length === 200)
    } catch (pageError) {
      setError(pageError instanceof Error ? pageError.message : 'Foydalanuvchilarni yuklab bo‘lmadi.')
    } finally {
      setIsLoadingMoreProfiles(false)
    }
  }

  function updateBusinessFlag(business, field) {
    return runAction(business.id, async () => {
      const { error: updateError } = await supabase
        .from('businesses')
        .update({ [field]: !business[field] })
        .eq('id', business.id)
      if (updateError) throw updateError
    })
  }

  function saveBusinessEdit(event) {
    event.preventDefault()
    const businessId = editingBusinessId
    return runAction(businessId, async () => {
      const normalizedPhone = normalizeUzbekMobilePhone(businessDraft.phone)
      if (!normalizedPhone) throw new Error(UZBEK_MOBILE_PHONE_ERROR)
      const { error: updateError } = await supabase
        .from('businesses')
        .update({
          name: businessDraft.name.trim(),
          description: businessDraft.description.trim(),
          phone: normalizedPhone,
        })
        .eq('id', businessId)
      if (updateError) throw updateError
      setEditingBusinessId(null)
    })
  }

  function saveBanner(event) {
    event.preventDefault()
    return runAction(editingAdId || 'banner', async () => {
      const payload = {
        title: bannerDraft.title.trim(),
        subtitle: bannerDraft.subtitle.trim(),
        image_url: bannerDraft.image_url.trim(),
        target_url: bannerDraft.target_url.trim(),
        tier: bannerDraft.tier,
        business_id: bannerDraft.business_id || null,
        duration_days: Number(bannerDraft.duration_days),
        expires_at: new Date(Date.now() + Number(bannerDraft.duration_days) * 86400000).toISOString(),
      }
      if (!payload.title || !payload.image_url) throw new Error('Sarlavha va rasm manzilini kiriting.')
      const request = editingAdId
        ? supabase.from('ads').update(payload).eq('id', editingAdId)
        : supabase.from('ads').insert({
            ...payload,
            payment_status: 'paid',
            price_uzs: 0,
            is_active: true,
          })
      const { error: saveError } = await request
      if (saveError) throw saveError
      setEditingAdId(null)
      setBannerDraft({
        title: '', subtitle: '', image_url: '', target_url: '',
        tier: 'hero_banner', business_id: '', duration_days: 7,
      })
    })
  }

  function editBanner(ad) {
    setEditingAdId(ad.id)
    setBannerDraft({
      title: ad.title || '',
      subtitle: ad.subtitle || '',
      image_url: ad.image_url || '',
      target_url: ad.target_url || '',
      tier: ad.tier,
      business_id: ad.business_id || '',
      duration_days: ad.duration_days || 7,
    })
  }

  function saveCategory(event) {
    event.preventDefault()
    return runAction('category', async () => {
      const { error: insertError } = await supabase.from('platform_categories').insert({
        name: categoryName.trim(),
        image_url: categoryImage.trim(),
      })
      if (insertError) throw insertError
      setCategoryName('')
      setCategoryImage('')
    })
  }

  const filteredProfiles = useMemo(() => {
    const term = userSearch.trim().toLocaleLowerCase()
    if (!term) return data.profiles
    return data.profiles.filter((profile) => (
      `${profile.full_name} ${profile.email} ${profile.phone}`.toLocaleLowerCase().includes(term)
    ))
  }, [data.profiles, userSearch])

  const profileById = useMemo(() => new Map(data.profiles.map((profile) => [profile.id, profile])), [data.profiles])
  const businessById = useMemo(() => new Map(data.businesses.map((business) => [business.id, business])), [data.businesses])

  return (
    <section className="section-page super-admin-page">
      <SectionPageHeader
        eyebrow="BOOKNOW · CONTROL CENTER"
        title="Super Admin"
        description={`Tizim boshqaruvi · ${user?.email || ''}`}
        onBack={onBack}
        backLabel="Bosh sahifa"
      />
      <nav className="super-admin-tabs no-scrollbar" aria-label="Super Admin bo‘limlari">
        {tabs.map((tab) => (
          <button
            type="button"
            className={activeTab === tab.id ? 'active' : ''}
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            <Icon name={tab.icon} size={17} /> {tab.label}
          </button>
        ))}
      </nav>
      {error && <p className="super-admin-alert error" role="alert">{error}</p>}
      {notice && <p className="super-admin-alert success" role="status">{notice}</p>}
      {isLoading ? (
        <p className="super-admin-loading" role="status">Ma’lumotlar yuklanmoqda…</p>
      ) : (
        <>
          {activeTab === 'overview' && (
            <section className="super-admin-metrics" aria-label="Platforma ko‘rsatkichlari">
              {[
                { key: 'users', label: 'Foydalanuvchilar', value: metrics.users, icon: 'profile', status: 'Jami', target: 'users' },
                { key: 'businesses', label: 'Bizneslar', value: metrics.businesses, icon: 'briefcase', status: 'Jami', target: 'venues' },
                { key: 'bookings', label: 'Bronlar', value: metrics.bookings, icon: 'calendar', status: 'Jami', target: 'users' },
                { key: 'revenue', label: 'Tasdiqlangan bronlar summasi', value: formatPrice(metrics.revenue), icon: 'sparkle', status: 'UZS', target: 'ads' },
                { key: 'pendingAds', label: 'Kutilayotgan reklamalar', value: metrics.pendingAds, icon: 'info', status: 'Kutilmoqda', target: 'ads' },
                { key: 'pendingCategories', label: 'Kutilayotgan bo‘limlar', value: metrics.pendingCategories, icon: 'explore', status: 'Kutilmoqda', target: 'categories' },
              ].map((metric) => (
                <article className={`super-admin-metric metric-${metric.key}`} key={metric.key}>
                  <div className="super-admin-metric-top">
                    <span className="super-admin-metric-icon"><Icon name={metric.icon} size={18} /></span>
                    <span className="super-admin-metric-status">{metric.status}</span>
                  </div>
                  <p>{metric.label}</p>
                  <strong>{typeof metric.value === 'number' ? metric.value.toLocaleString('ru-RU') : metric.value}</strong>
                  <button className="super-admin-metric-link" type="button" onClick={() => setActiveTab(metric.target)}>
                    Batafsil ko‘rish <Icon name="arrowRight" size={14} />
                  </button>
                </article>
              ))}
            </section>
          )}

          {activeTab === 'ads' && (
            <div className="super-admin-columns">
              <section className="super-admin-panel">
                <h2>{editingAdId ? 'Banner ma’lumotlarini tahrirlash' : 'Platforma banneri qo‘shish'}</h2>
                <form className="super-admin-form" onSubmit={saveBanner}>
                  <label>Sarlavha<input required maxLength={120} value={bannerDraft.title} onChange={(event) => setBannerDraft({ ...bannerDraft, title: event.target.value })} /></label>
                  <label>Qisqa matn<input value={bannerDraft.subtitle} onChange={(event) => setBannerDraft({ ...bannerDraft, subtitle: event.target.value })} /></label>
                  <label>Rasm URL<input required type="url" value={bannerDraft.image_url} onChange={(event) => setBannerDraft({ ...bannerDraft, image_url: event.target.value })} /></label>
                  <label>Maqsad URL<input type="url" value={bannerDraft.target_url} onChange={(event) => setBannerDraft({ ...bannerDraft, target_url: event.target.value })} /></label>
                  <label>Banner turi<select value={bannerDraft.tier} onChange={(event) => setBannerDraft({ ...bannerDraft, tier: event.target.value })}><option value="hero_banner">Hero banner</option><option value="vip_top">VIP Top</option></select></label>
                  <label>Biznes (ixtiyoriy)<select value={bannerDraft.business_id} onChange={(event) => setBannerDraft({ ...bannerDraft, business_id: event.target.value })}><option value="">Platforma banneri</option>{data.businesses.map((business) => <option value={business.id} key={business.id}>{business.name}</option>)}</select></label>
                  <label>Davomiyligi (kun)<input type="number" min="1" max="365" value={bannerDraft.duration_days} onChange={(event) => setBannerDraft({ ...bannerDraft, duration_days: event.target.value })} /></label>
                  <div className="super-admin-actions">
                    <button className="super-admin-primary" type="submit">{editingAdId ? 'Saqlash' : 'Banner yaratish'}</button>
                    {editingAdId && <button className="super-admin-secondary" type="button" onClick={() => setEditingAdId(null)}>Bekor qilish</button>}
                  </div>
                </form>
              </section>
              <section className="super-admin-panel">
                <h2>Telegram to‘lovlari va reklamalar</h2>
                <h3>Yangi reklama arizalari</h3>
                {data.adRequests.length === 0 && <p className="super-admin-empty">Yangi reklama arizalari yo‘q.</p>}
                {data.adRequests.map((request) => (
                  <article className="super-admin-row" key={request.id}>
                    <ImageWithFallback src={request.image_url} alt="" className="super-admin-thumb" />
                    <div className="super-admin-row-copy">
                      <strong>{request.title}</strong>
                      <small>{request.tier} · {formatPrice(request.price_uzs)} · {request.duration_days} kun · {request.status}</small>
                      <small>{businessById.get(request.business_id)?.name || 'Biznes'} · {request.contact_phone}</small>
                      {request.subtitle && <p>{request.subtitle}</p>}
                    </div>
                    <div className="super-admin-actions">
                      <button className="super-admin-secondary" onClick={() => onChat?.(request.user_id)}>
                        Mijoz bilan chat
                      </button>
                      {request.status === 'pending' && (
                        <>
                          <button className="super-admin-primary" disabled={workingId === request.id} onClick={() => runAction(request.id, async () => {
                            const { error: activateError } = await supabase.rpc('review_ad_request', {
                              request_id: request.id, decision: 'active',
                            })
                            if (activateError) throw activateError
                          })}>Reklamani Yoqish (Approve &amp; Activate)</button>
                          <button className="super-admin-danger" disabled={workingId === request.id} onClick={() => runAction(request.id, async () => {
                            const { error: rejectError } = await supabase.rpc('review_ad_request', {
                              request_id: request.id, decision: 'rejected',
                            })
                            if (rejectError) throw rejectError
                          })}>Rad etish</button>
                        </>
                      )}
                      <button className="super-admin-danger" disabled={workingId === request.id} onClick={() => {
                        if (window.confirm('Ushbu reklama arizasini va uning reklamasini o‘chirasizmi?')) {
                          void runAction(request.id, async () => {
                            const { error: deleteError } = await supabase.rpc('review_ad_request', {
                              request_id: request.id, decision: 'deleted',
                            })
                            if (deleteError) throw deleteError
                          })
                        }
                      }}>O‘chirish</button>
                    </div>
                  </article>
                ))}
                <h3>Telegram to‘lov buyurtmalari</h3>
                {data.orders.length === 0 && <p className="super-admin-empty">Hozircha reklama buyurtmalari yo‘q.</p>}
                {data.orders.map((order) => (
                  <article className="super-admin-row" key={order.id}>
                    <div className="super-admin-row-copy">
                      <strong>{order.title}</strong>
                      <small>{order.tier} · {formatPrice(order.price_uzs)} · {order.duration_days} kun · {order.payment_status}</small>
                      <small>Telegram invoice: {order.telegram_invoice_id || 'hali yaratilmagan'}</small>
                    </div>
                    {order.payment_status === 'pending_telegram' && (
                      <div className="super-admin-actions">
                        <button className="super-admin-primary" disabled={workingId === order.id} onClick={() => runAction(order.id, async () => {
                          const { error: approveError } = await supabase.rpc('approve_ad_order', { order_id: order.id })
                          if (approveError) throw approveError
                        })}>To‘lovni tasdiqlash</button>
                        <button className="super-admin-danger" disabled={workingId === order.id} onClick={() => runAction(order.id, async () => {
                          const { error: rejectError } = await supabase.from('ad_orders').update({ payment_status: 'rejected' }).eq('id', order.id)
                          if (rejectError) throw rejectError
                        })}>Rad etish</button>
                      </div>
                    )}
                  </article>
                ))}
                <h3>Faol bannerlar</h3>
                {data.ads.map((ad) => (
                  <article className="super-admin-row" key={ad.id}>
                    <ImageWithFallback src={ad.image_url} alt="" className="super-admin-thumb" />
                    <div className="super-admin-row-copy"><strong>{ad.title}</strong><small>{ad.tier} · {ad.is_active ? 'Faol' : 'O‘chiq'}</small></div>
                    <div className="super-admin-actions">
                      <button className="super-admin-secondary" onClick={() => editBanner(ad)}>Tahrirlash</button>
                      <button className="super-admin-secondary" onClick={() => runAction(ad.id, async () => {
                        const { error: toggleError } = await supabase.from('ads').update({ is_active: !ad.is_active }).eq('id', ad.id)
                        if (toggleError) throw toggleError
                      })}>{ad.is_active ? 'O‘chirish' : 'Yoqish'}</button>
                      <button className="super-admin-danger" onClick={() => {
                        if (window.confirm('Ushbu bannerni butunlay o‘chirasizmi?')) {
                          void runAction(ad.id, async () => {
                            const { error: deleteError } = await supabase.from('ads').delete().eq('id', ad.id)
                            if (deleteError) throw deleteError
                          })
                        }
                      }}>O‘chirish</button>
                    </div>
                  </article>
                ))}
              </section>
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="super-admin-columns">
              <section className="super-admin-panel">
                <h2>Kategoriyalarni boshqarish</h2>
                <form className="super-admin-form" onSubmit={saveCategory}>
                  <label>Yangi kategoriya nomi<input required maxLength={80} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} /></label>
                  <label>Muqova rasmi URL<input type="url" value={categoryImage} onChange={(event) => setCategoryImage(event.target.value)} /></label>
                  <button className="super-admin-primary" type="submit">Kategoriya qo‘shish</button>
                </form>
                {data.categories.map((category) => (
                  <article className="super-admin-row" key={category.id}>
                    <span className="super-admin-row-copy"><strong>{category.name}</strong><small>{category.is_active ? 'Faol' : 'Yashirilgan'}</small></span>
                    <div className="super-admin-actions">
                      <button className="super-admin-secondary" onClick={() => runAction(category.id, async () => {
                        const { error: updateError } = await supabase.from('platform_categories').update({ is_active: !category.is_active }).eq('id', category.id)
                        if (updateError) throw updateError
                      })}>{category.is_active ? 'Yashirish' : 'Faollashtirish'}</button>
                      <button className="super-admin-danger" onClick={() => {
                        if (window.confirm(`${category.name} kategoriyasini butunlay o‘chirasizmi?`)) {
                          void runAction(category.id, async () => {
                            const { error: deleteError } = await supabase.from('platform_categories').delete().eq('id', category.id)
                            if (deleteError) throw deleteError
                          })
                        }
                      }}>O‘chirish</button>
                    </div>
                  </article>
                ))}
              </section>
              <section className="super-admin-panel">
                <h2>Bo‘lim ochish arizalari</h2>
                {data.requests.length === 0 && <p className="super-admin-empty">Yangi arizalar yo‘q.</p>}
                {data.requests.map((request) => (
                  <article className="super-admin-row category-request-row" key={request.id}>
                    <div className="super-admin-row-copy">
                      <strong>{request.requested_category_name} · {request.business_name}</strong>
                      <small>{request.phone} · {request.status}</small>
                      <p>{request.description}</p>
                      {request.admin_note && <small>Admin izohi: {request.admin_note}</small>}
                    </div>
                    {request.status === 'pending' && (
                      <div className="super-admin-actions">
                        <button className="super-admin-primary" onClick={() => runAction(request.id, async () => {
                          const { error: reviewError } = await supabase.rpc('review_category_request', {
                            request_id: request.id, decision: 'approved', note: '',
                          })
                          if (reviewError) throw reviewError
                        })}>Tasdiqlash</button>
                        <button className="super-admin-danger" onClick={() => {
                          const note = window.prompt('Rad etish sababini kiriting:') || ''
                          void runAction(request.id, async () => {
                            const { error: reviewError } = await supabase.rpc('review_category_request', {
                              request_id: request.id, decision: 'rejected', note,
                            })
                            if (reviewError) throw reviewError
                          })
                        }}>Rad etish</button>
                      </div>
                    )}
                  </article>
                ))}
              </section>
            </div>
          )}

          {activeTab === 'venues' && (
            <section className="super-admin-panel">
              <h2>Barcha biznes joylari · {data.businesses.length}</h2>
              {data.businesses.length === 0 ? (
                <VenueEmptyState onCreateBusiness={onCreateBusiness} />
              ) : null}
              {data.businesses.map((business) => (
                <article className="super-admin-row venue-admin-row" key={business.id}>
                  <ImageWithFallback src={business.image_url} alt="" className="super-admin-thumb" />
                  {editingBusinessId === business.id ? (
                    <form className="super-admin-inline-form" onSubmit={saveBusinessEdit}>
                      <input aria-label="Biznes nomi" required value={businessDraft.name} onChange={(event) => setBusinessDraft({ ...businessDraft, name: event.target.value })} />
                      <input aria-label="Telefon" type="tel" inputMode="tel" value={businessDraft.phone} onChange={(event) => setBusinessDraft({ ...businessDraft, phone: formatUzbekPhoneInput(event.target.value) })} />
                      <input aria-label="Tavsif" value={businessDraft.description} onChange={(event) => setBusinessDraft({ ...businessDraft, description: event.target.value })} />
                      <button className="super-admin-primary" type="submit">Saqlash</button>
                    </form>
                  ) : (
                    <div className="super-admin-row-copy"><strong>{business.name}</strong><small>{business.category} · {business.phone} · {business.business_listing ? 'Ochiq' : 'Yashirin'}</small></div>
                  )}
                  <div className="super-admin-actions">
                    <button className="super-admin-secondary" onClick={() => updateBusinessFlag(business, 'is_verified')}>{business.is_verified ? 'Tasdiqlangan' : 'Tasdiqlash'}</button>
                    <button className="super-admin-secondary" onClick={() => updateBusinessFlag(business, 'is_featured')}>{business.is_featured ? 'VIP yoqilgan' : 'VIP yoqish'}</button>
                    <button className="super-admin-secondary" onClick={() => updateBusinessFlag(business, 'is_active')}>{business.is_active ? 'Faolsizlantirish' : 'Faollashtirish'}</button>
                    <button className="super-admin-secondary" onClick={() => {
                      setEditingBusinessId(business.id)
                      setBusinessDraft({ name: business.name, description: business.description || '', phone: formatUzbekPhoneInput(business.phone || '') })
                    }}>Tahrirlash</button>
                    <button className="super-admin-danger" onClick={() => {
                      if (window.confirm(`${business.name} va unga tegishli bronlarni o‘chirasizmi?`)) {
                        void runAction(business.id, async () => {
                          const { error: deleteError } = await supabase.from('businesses').delete().eq('id', business.id)
                          if (deleteError) throw deleteError
                        })
                      }
                    }}>O‘chirish</button>
                  </div>
                </article>
              ))}
            </section>
          )}

          {activeTab === 'users' && (
            <>
              <section className="super-admin-panel">
                <h2>Ro‘yxatdan o‘tgan foydalanuvchilar · {data.profiles.length}</h2>
                <input className="super-admin-search" type="search" placeholder="Ism, email yoki telefon bo‘yicha qidirish" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} />
                {filteredProfiles.map((profile) => (
                  <article className="super-admin-row" key={profile.id}>
                    <div className="super-admin-avatar">{profile.avatar_url ? <ImageWithFallback src={profile.avatar_url} alt="" /> : (profile.full_name || profile.email || '?').slice(0, 1).toUpperCase()}</div>
                    <div className="super-admin-row-copy"><strong>{profile.full_name || `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || 'Nomsiz foydalanuvchi'}</strong><small>{profile.email} · {profile.phone}</small></div>
                    <span className="super-admin-role">{profile.role}</span>
                    <button
                      className={profile.is_banned ? 'super-admin-primary' : 'super-admin-danger'}
                      disabled={profile.id === user?.id || workingId === profile.id}
                      onClick={() => runAction(profile.id, async () => {
                        const { error: banError } = await supabase.rpc('set_profile_banned', {
                          target_user_id: profile.id,
                          should_ban: !profile.is_banned,
                        })
                        if (banError) throw banError
                      })}
                    >{profile.is_banned ? 'Blokdan chiqarish' : 'Bloklash'}</button>
                  </article>
                ))}
                {hasMoreProfiles && (
                  <button className="super-admin-secondary" type="button" disabled={isLoadingMoreProfiles} onClick={() => void loadMoreProfiles()}>
                    {isLoadingMoreProfiles ? 'Yuklanmoqda…' : 'Keyingi 200 ta foydalanuvchini yuklash'}
                  </button>
                )}
              </section>
              <section className="super-admin-panel super-admin-bookings">
                <h2>Global bronlar · so‘nggi {data.bookings.length} ta</h2>
                {data.bookings.map((booking) => (
                  <article className="super-admin-row" key={booking.id}>
                    <div className="super-admin-row-copy">
                      <strong>{businessById.get(booking.business_id)?.name || 'O‘chirilgan biznes'}</strong>
                      <small>{profileById.get(booking.user_id || booking.customer_id)?.full_name || booking.customer_name || 'Foydalanuvchi'} · {booking.booking_date} {String(booking.booking_time).slice(0, 5)}</small>
                    </div>
                    <span className={`super-admin-status ${booking.status}`}>{booking.status}</span>
                    <strong>{formatPrice(booking.amount_uzs)}</strong>
                  </article>
                ))}
                {hasMoreBookings && (
                  <button className="super-admin-secondary" type="button" disabled={isLoadingMoreBookings} onClick={() => void loadMoreBookings()}>
                    {isLoadingMoreBookings ? 'Yuklanmoqda…' : 'Keyingi 200 ta bronni yuklash'}
                  </button>
                )}
              </section>
            </>
          )}
        </>
      )}
    </section>
  )
}

export default SuperAdminPage
