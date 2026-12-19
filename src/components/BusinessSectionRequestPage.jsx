import { useState } from 'react'
import { useAuth } from '../context/AuthContext.js'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { supabase } from '../lib/supabase.js'
import { useBusinesses } from '../context/BusinessContext.js'
import {
  formatUzbekPhoneInput,
  normalizeUzbekMobilePhone,
  UZBEK_MOBILE_PHONE_ERROR,
} from '../utils/uzbek-mobile-phone.js'
import Icon from './Icon.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'

function BusinessSectionRequestPage({ onBack }) {
  const { t } = useAppSettings()
  const { user } = useAuth()
  const { ownedBusinesses } = useBusinesses()
  const [businessId, setBusinessId] = useState(ownedBusinesses[0]?.id || '')
  const [sectionName, setSectionName] = useState('')
  const [description, setDescription] = useState('')
  const [phone, setPhone] = useState(() => formatUzbekPhoneInput(user?.phone || ''))
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submitRequest(event) {
    event.preventDefault()
    if (isSubmitting) return
    setError('')

    const name = sectionName.trim()
    const details = description.trim()
    const business = ownedBusinesses.find((item) => item.id === businessId)
    const normalizedPhone = normalizeUzbekMobilePhone(phone)
    if (!name || !details || !business || !normalizedPhone) {
      if (!normalizedPhone) {
        setError(UZBEK_MOBILE_PHONE_ERROR)
        return
      }
      setError(t('business.sectionRequestRequired'))
      return
    }

    if (!user || !supabase) {
      setError(t('business.sectionRequestSaveError'))
      return
    }

    try {
      setIsSubmitting(true)
      const { error: saveError } = await supabase.from('category_requests').insert({
        user_id: user.id,
        business_name: business.name,
        requested_category_name: name,
        description: details,
        phone: normalizedPhone,
      })
      if (saveError) throw saveError
      setSubmitted(true)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t('business.sectionRequestSaveError'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="section-page business-admin-page business-section-request-page">
      <SectionPageHeader
        eyebrow={t('business.sectionRequestEyebrow')}
        title={t('business.sectionRequestTitle')}
        description={t('business.sectionRequestDescription')}
        onBack={onBack}
        backLabel={t('business.back')}
      />

      {submitted ? (
        <div className="business-section-request-success" role="status">
          <span className="business-section-request-success-icon"><Icon name="check" size={20} /></span>
          <div>
            <h2>{t('business.sectionRequestSaved')}</h2>
            <p>{t('business.sectionRequestSent')}</p>
          </div>
          <button className="business-apply-button" type="button" onClick={onBack}>
            {t('business.back')}
          </button>
        </div>
      ) : (
        <form className="business-section-request-form" onSubmit={submitRequest}>
          <p className="business-section-request-note">Biznesingizga mos yo‘nalish ro‘yxatda bo‘lmasa, ariza yuboring. Super administrator so‘rovingizni ko‘rib chiqadi.</p>
          {ownedBusinesses.length === 0 ? (
            <p className="business-form-error" role="alert">Ariza yuborish uchun avval biznes yarating.</p>
          ) : (
            <label className="business-form-field">
              <span>Biznes</span>
              <select required value={businessId} onChange={(event) => setBusinessId(event.target.value)}>
                {ownedBusinesses.map((businessOption) => (
                  <option value={businessOption.id} key={businessOption.id}>{businessOption.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="business-form-field">
            <span>So‘ralayotgan yangi yo‘nalish</span>
            <input
              required
              maxLength={80}
              value={sectionName}
              onChange={(event) => setSectionName(event.target.value)}
            />
          </label>
          <label className="business-form-field">
            <span>Izoh va ehtiyoj</span>
            <textarea
              required
              rows={4}
              maxLength={600}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label className="business-form-field">
            <span>Aloqa telefoni</span>
            <input
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+998 (__) ___-__-__"
              value={phone}
              onChange={(event) => setPhone(formatUzbekPhoneInput(event.target.value))}
            />
          </label>
          {error && <p className="business-form-error" role="alert">{error}</p>}
          <div className="business-form-actions">
            <button className="business-secondary-button" type="button" onClick={onBack}>
              {t('business.cancel')}
            </button>
            <button className="business-apply-button" type="submit" disabled={isSubmitting || !ownedBusinesses.length}>
              <Icon name="check" size={17} /> {t(isSubmitting ? 'business.saving' : 'business.sectionRequestSubmit')}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

export default BusinessSectionRequestPage
