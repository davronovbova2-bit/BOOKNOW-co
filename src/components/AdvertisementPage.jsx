import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'
import { useAuth } from '../context/AuthContext.js'
import { useBusinesses } from '../context/BusinessContext.js'
import { useProfile } from '../context/ProfileContext.js'
import { supabase } from '../lib/supabase.js'
import { getSupportAdminProfile } from '../utils/support-admin.js'
import { normalizeUzbekMobilePhone, UZBEK_MOBILE_PHONE_ERROR } from '../utils/uzbek-mobile-phone.js'

const plans = {
  3: { days: 3, price: 5000, label: '3 kun' },
  7: { days: 7, price: 10000, label: '7 kun' },
  15: { days: 15, price: 20000, label: '15 kun' },
  30: { days: 30, price: 40000, label: '30 kun' },
}
const maxImageBytes = 2 * 1024 * 1024
const extensionsByType = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function isSafeTargetUrl(value) {
  if (!value) return true
  if (value.startsWith('/') && !value.startsWith('//')) return true
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

function isSafeImageUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

function AdvertisementPage({ initialBusinessId = '', onBack, onChat, onCreateBusiness }) {
  const { user } = useAuth()
  const { profile } = useProfile()
  const { ownedBusinesses, isLoading: businessesLoading } = useBusinesses()
  const [businessId, setBusinessId] = useState(initialBusinessId)
  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [tier, setTier] = useState('vip_top')
  const [duration, setDuration] = useState('7')
  const [targetUrl, setTargetUrl] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const imagePreview = useMemo(
    () => imageFile ? URL.createObjectURL(imageFile) : imageUrl,
    [imageFile, imageUrl],
  )
  const [contactPhoneDraft, setContactPhoneDraft] = useState('')
  const [hasEditedContactPhone, setHasEditedContactPhone] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [requestSubmitted, setRequestSubmitted] = useState(false)
  const [supportAdmin, setSupportAdmin] = useState(null)
  const selectedBusiness = ownedBusinesses.find((item) => item.id === businessId)
    || ownedBusinesses.find((item) => item.id === initialBusinessId)
    || ownedBusinesses[0]
    || null
  const contactPhone = hasEditedContactPhone
    ? contactPhoneDraft
    : user?.phone || profile.phone || ''

  useEffect(() => () => {
    if (imagePreview.startsWith('blob:')) URL.revokeObjectURL(imagePreview)
  }, [imagePreview])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function handleKeyDown(event) {
      if (event.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onBack])

  async function submitOrder(event) {
    event.preventDefault()
    setError('')
    if (isSubmitting) return

    if (!supabase) {
      setError('Supabase sozlanmagan.')
      return
    }
    if (!user || !selectedBusiness) {
      setError('Reklama berish uchun biznesingizni tanlang.')
      return
    }
    if (imageFile && (!extensionsByType[imageFile.type] || imageFile.size > maxImageBytes)) {
      setError('JPG, PNG yoki WebP formatidagi 2 MB gacha rasm tanlang.')
      return
    }
    if (!imageFile && !imageUrl.trim()) {
      setError('Banner rasmini yuklang yoki rasm havolasini kiriting.')
      return
    }
    if (imageUrl.trim() && !imageFile && !isSafeImageUrl(imageUrl.trim())) {
      setError('Rasm uchun HTTPS yoki HTTP havolasini kiriting.')
      return
    }
    if (!title.trim() || !isSafeTargetUrl(targetUrl.trim())) {
      setError('Sarlavha va xavfsiz yo‘naltirish manzilini tekshiring.')
      return
    }
    const normalizedPhone = normalizeUzbekMobilePhone(contactPhone)
    if (!normalizedPhone) {
      setError(UZBEK_MOBILE_PHONE_ERROR)
      return
    }

    setIsSubmitting(true)
    let uploadedPath = ''
    try {
      const adminProfile = await getSupportAdminProfile()
      if (adminProfile.id === user.id) throw new Error('O‘zingizga reklama arizasi yubora olmaysiz.')

      let submittedImageUrl = imageUrl.trim()
      if (imageFile) {
        const path = `${user.id}/${selectedBusiness.id}/${window.crypto.randomUUID()}.${extensionsByType[imageFile.type]}`
        const { error: uploadError } = await supabase.storage
          .from('ad-banners')
          .upload(path, imageFile, { contentType: imageFile.type, upsert: false })
        if (uploadError) throw uploadError
        uploadedPath = path
        const { data: imageData } = supabase.storage.from('ad-banners').getPublicUrl(path)
        submittedImageUrl = imageData.publicUrl
      }

      const plan = plans[duration]
      const { error: orderError } = await supabase.rpc('create_ad_request', {
        requested_business_id: selectedBusiness.id,
        ad_title: title.trim(),
        ad_subtitle: subtitle.trim(),
        ad_image_url: submittedImageUrl,
        ad_target_url: targetUrl.trim() || `/booking/${encodeURIComponent(selectedBusiness.id)}`,
        ad_tier: tier,
        ad_duration_days: plan.days,
        contact_phone: normalizedPhone,
        support_admin_user_id: adminProfile.id,
      })
      if (orderError) throw orderError

      setSupportAdmin(adminProfile)
      setRequestSubmitted(true)
    } catch (submitError) {
      if (uploadedPath) {
        try {
          const { error: cleanupError } = await supabase.storage.from('ad-banners').remove([uploadedPath])
          if (cleanupError) console.error('Could not clean up an unused advertisement image:', cleanupError.message)
        } catch (cleanupError) {
          console.error('Could not clean up an unused advertisement image:', cleanupError)
        }
      }
      setError(submitError instanceof Error ? submitError.message : 'Reklama buyurtmasini saqlab bo‘lmadi.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return createPortal(
    <div
      className="ad-request-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onBack()
      }}
    >
      <section
        className="section-page advertisement-page ad-request-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Reklama arizasi"
      >
        <button className="ad-request-close" type="button" onClick={onBack} aria-label="Yopish">
          <Icon name="close" size={18} />
        </button>
      <SectionPageHeader
        eyebrow="BIZNESINGIZNI TANITING"
        title="Reklama joylashtirish"
        description="Bosh sahifa banneri yoki VIP Top joylashuv uchun ariza yuboring. To‘lov va tafsilotlarni Super Admin bilan chatda kelishasiz."
        onBack={onBack}
      />
      {businessesLoading ? (
        <p className="super-admin-loading" role="status">Biznes ma’lumotlari yuklanmoqda…</p>
      ) : ownedBusinesses.length === 0 ? (
        <div className="ad-request-no-business">
          <span className="ad-payment-icon"><Icon name="briefcase" size={22} /></span>
          <h2>Avval biznesingizni qo‘shing</h2>
          <p>Reklama joylashtirish uchun BookNow’da faol biznes sahifangiz bo‘lishi kerak.</p>
          <button className="advertisement-save-button" type="button" onClick={onCreateBusiness}>
            Biznes qo‘shish <Icon name="arrowRight" size={16} />
          </button>
        </div>
      ) : requestSubmitted ? (
        <div className="ad-payment-result" role="status">
          <span className="ad-payment-icon"><Icon name="check" size={22} /></span>
          <div>
            <h2>Reklama arizasi yuborildi</h2>
            <p>Arizangiz Super Admin’ga yuborildi. To‘lov va reklama tafsilotlarini chatda kelishib oling.</p>
            <button
              type="button"
              className="advertisement-save-button ad-request-chat-button"
              onClick={() => {
                onBack()
                onChat?.(supportAdmin.id, null, supportAdmin)
              }}
            >
              Super Admin bilan Chatga o'tish <Icon name="messages" size={17} />
            </button>
            <button type="button" className="super-admin-secondary ad-request-again" onClick={() => setRequestSubmitted(false)}>
              Yana ariza yuborish
            </button>
          </div>
        </div>
      ) : (
        <div className="advertisement-layout">
          <form className="advertisement-form" onSubmit={submitOrder}>
            <label className="advertisement-field">
              <span>Joy nomi yoki havola · biznes / maskan</span>
              <select required value={selectedBusiness?.id || ''} onChange={(event) => setBusinessId(event.target.value)}>
                {ownedBusinesses.map((business) => <option value={business.id} key={business.id}>{business.name}</option>)}
              </select>
            </label>
            <label className="advertisement-field">
              <span>Reklama sarlavhasi</span>
              <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="advertisement-field">
              <span>Qisqa tavsif</span>
              <textarea rows={3} maxLength={300} value={subtitle} onChange={(event) => setSubtitle(event.target.value)} />
            </label>
            <label className="advertisement-field">
              <span>Reklama turi</span>
              <select value={tier} onChange={(event) => setTier(event.target.value)}>
                <option value="hero_banner">Bosh sahifa Banner</option>
                <option value="vip_top">VIP Top joy</option>
              </select>
            </label>
            <label className="advertisement-field">
              <span>Davomiyligi</span>
              <select value={duration} onChange={(event) => setDuration(event.target.value)}>
                {Object.entries(plans).map(([days, plan]) => (
                  <option value={days} key={days}>{plan.label} · {plan.price.toLocaleString('ru-RU')} UZS</option>
                ))}
              </select>
            </label>
            <label className="advertisement-field">
              <span>Banner rasmi</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  setImageFile(event.target.files?.[0] || null)
                  if (event.target.files?.[0]) setImageUrl('')
                }}
              />
              <small>JPG, PNG yoki WebP · eng ko‘pi 2 MB. Yoki quyida rasm havolasini kiriting.</small>
            </label>
            <label className="advertisement-field">
              <span>Banner rasmi havolasi</span>
              <input
                type="url"
                placeholder="https://..."
                value={imageUrl}
                onChange={(event) => {
                  setImageUrl(event.target.value)
                  if (event.target.value) setImageFile(null)
                }}
              />
            </label>
            <label className="advertisement-field">
              <span>Yo‘naltirish manzili (ixtiyoriy)</span>
              <input type="url" placeholder="https://... yoki bo‘sh qoldiring" value={targetUrl} onChange={(event) => setTargetUrl(event.target.value)} />
              <small>Bo‘sh qoldirilsa, mijoz biznesingiz bandlov sahifasiga o‘tadi.</small>
            </label>
            <label className="advertisement-field">
              <span>Aloqa uchun telefon raqami</span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={contactPhone}
                placeholder="+998 90 123 45 67"
                onChange={(event) => {
                  setHasEditedContactPhone(true)
                  setContactPhoneDraft(event.target.value)
                }}
              />
            </label>
            <div className="advertisement-price-row">
              <span>{plans[duration].label} uchun taxminiy narx</span>
              <strong>{plans[duration].price.toLocaleString('ru-RU')} UZS</strong>
            </div>
            {error && <p className="advertisement-form-error" role="alert">{error}</p>}
            <button className="advertisement-save-button" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Ariza yuborilmoqda…' : 'Reklama arizasini yuborish'}
              <Icon name="arrowRight" size={16} />
            </button>
          </form>

          <aside className="advertisement-preview">
            <h2>Banner ko‘rinishi</h2>
            <article className="advertisement-preview-card">
              {imagePreview ? <ImageWithFallback src={imagePreview} alt="" /> : (
                <div className="advertisement-preview-placeholder"><Icon name="sparkle" size={24} /><span>Banner rasmi</span></div>
              )}
              <div className="advertisement-preview-content">
                <span className="advertisement-preview-kicker">REKLAMA · {tier === 'vip_top' ? 'VIP TOP' : 'HERO'}</span>
                <h3>{title || selectedBusiness.name}</h3>
                <p>{subtitle || 'Qisqa reklama tavsifi shu yerda ko‘rinadi.'}</p>
                <div className="advertisement-preview-price"><span>{plans[duration].label}</span><strong>{plans[duration].price.toLocaleString('ru-RU')} UZS</strong></div>
              </div>
            </article>
          </aside>
        </div>
      )}
      </section>
    </div>,
    document.body,
  )
}

export default AdvertisementPage
