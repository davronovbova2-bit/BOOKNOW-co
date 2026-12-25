import { useState } from 'react'
import { exploreCategories } from '../data/discover.js'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { getBusinessCategoryProfile } from '../data/business-categories.js'
import { getBookingTemplateForCategory } from '../data/bookingTemplates.js'
import {
  createBusinessPricingState,
  getBusinessPricingGroups,
  getBusinessPricingErrorKey,
  getBusinessStartingPrice,
  requiresBusinessBasePrice,
  serializeBusinessPricing,
} from '../data/business-pricing.js'
import Icon from './Icon.jsx'
import BusinessImageField from './BusinessImageField.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'
import BusinessPricingEditor from './BusinessPricingEditor.jsx'
import GoogleMapsLocationPicker from './GoogleMapsLocationPicker.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'
import {
  formatUzbekPhoneInput,
  isValidUzbekMobilePhone,
  normalizeUzbekMobilePhone,
  UZBEK_MOBILE_PHONE_ERROR,
} from '../utils/uzbek-mobile-phone.js'

function BusinessSetupForm({ category, initialPhone, onBack, onCreate }) {
  const { t } = useAppSettings()
  const bookingTemplate = getBookingTemplateForCategory(category) || {}
  const type = bookingTemplate.type || 'hourly_space'
  const categoryProfileData = getBusinessCategoryProfile(category) || {}
  const categoryProfile = {
    ...categoryProfileData,
    unit: categoryProfileData.unit || 'hour',
    priceLabelKey: categoryProfileData.priceLabelKey || 'business.price.roomHour',
    fields: Array.isArray(categoryProfileData.fields)
      ? categoryProfileData.fields.filter(Boolean)
      : [],
    addOnSuggestions: Array.isArray(categoryProfileData.addOnSuggestions)
      ? categoryProfileData.addOnSuggestions
      : [],
    primaryOffers: Boolean(categoryProfileData.primaryOffers),
  }
  const categoryImage = exploreCategories.find((item) => item.name === category)?.image || ''
  const needsBasePrice = requiresBusinessBasePrice(category)
  const hasPricingGroups = getBusinessPricingGroups(category).length > 0
  const [name, setName] = useState('')
  const [venueImage, setVenueImage] = useState('')
  const [pendingImages, setPendingImages] = useState(() => new Set())
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState(null)
  const [phone, setPhone] = useState(() => formatUzbekPhoneInput(
    typeof initialPhone === 'string' ? initialPhone : '',
  ))
  const [priceUzs, setPriceUzs] = useState('')
  const [pricing, setPricing] = useState(() => createBusinessPricingState(category, { isNew: true }))
  const [openTime, setOpenTime] = useState('09:00')
  const [closeTime, setCloseTime] = useState('22:00')
  const [configuration, setConfiguration] = useState(() => Object.fromEntries(
    categoryProfile.fields.map((field) => [
      field.id,
      field.defaultValue
        ?? (field.type === 'checkbox' || field.type === 'multi'
          ? field.type === 'multi' ? [] : false
          : field.options?.[0] || ''),
    ]),
  ))
  const [additionalServices, setAdditionalServices] = useState([])
  const [primaryOffers, setPrimaryOffers] = useState([])
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateVenueImage(nextImage) {
    setVenueImage(nextImage || '')
  }

  function updatePendingImage(id, pending) {
    setPendingImages((current) => {
      const next = new Set(current)
      if (pending) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function updateAddOn(id, changes) {
    setAdditionalServices((current) => current.map((service) => (
      service.id === id ? { ...service, ...changes } : service
    )))
  }

  function addAddOn(name = '') {
    setAdditionalServices((current) => [...current, {
      id: `extra-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name,
      priceUzs: '',
      image: '',
    }])
  }

  function updatePrimaryOffer(id, changes) {
    setPrimaryOffers((current) => current.map((offer) => (
      offer.id === id ? { ...offer, ...changes } : offer
    )))
  }

  function toggleConfigurationOption(fieldId, value) {
    setConfiguration((current) => {
      const selected = Array.isArray(current[fieldId]) ? current[fieldId] : []
      return {
        ...current,
        [fieldId]: selected.includes(value)
          ? selected.filter((item) => item !== value)
          : [...selected, value],
      }
    })
  }

  function renderCategoryField(field) {
    const value = configuration[field.id]
    const options = Array.isArray(field.options) ? field.options : []
    if (field.type === 'checkbox') {
      return (
        <label className="business-config-check" key={field.id}>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => setConfiguration((current) => ({ ...current, [field.id]: event.target.checked }))}
          />
          <span>{t(field.labelKey)}</span>
        </label>
      )
    }

    if (field.type === 'multi') {
      return (
        <fieldset className="business-config-options" key={field.id}>
          <legend>{t(field.labelKey)}</legend>
          <div>
            {options.map((option) => (
              <label className="business-config-check" key={option}>
                <input
                  type="checkbox"
                  checked={(Array.isArray(value) ? value : []).includes(option)}
                  onChange={() => toggleConfigurationOption(field.id, option)}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )
    }

    if (field.type === 'select') {
      return (
        <label className="business-form-field" key={field.id}>
          <span>{t(field.labelKey)}</span>
          <select value={value || ''} onChange={(event) => setConfiguration((current) => ({ ...current, [field.id]: event.target.value }))}>
            {options.map((option) => <option value={option} key={option}>{option}</option>)}
          </select>
        </label>
      )
    }

    return (
      <label className="business-form-field" key={field.id}>
        <span>{t(field.labelKey)}</span>
        <input
          required={field.type === 'number'}
          min={field.type === 'number' ? field.min : undefined}
          type={field.type}
          value={value}
          onChange={(event) => setConfiguration((current) => ({
            ...current,
            [field.id]: field.type === 'number' ? event.target.value : event.target.value,
          }))}
        />
      </label>
    )
  }

  async function submit(event) {
    event.preventDefault()
    if (isSubmitting) return
    setError('')
    if (pendingImages.size) {
      setError('Rasm hali tayyor emas. Yuklanish tugashini kuting.')
      return
    }
    if (!isValidUzbekMobilePhone(phone)) {
      setError(UZBEK_MOBILE_PHONE_ERROR)
      return
    }
    if (needsBasePrice && (
      priceUzs === ''
      || !Number.isFinite(Number(priceUzs))
      || Number(priceUzs) < 0
    )) {
      setError(t('business.basePriceRequired'))
      return
    }
    const pricingErrorKey = getBusinessPricingErrorKey(category, pricing)
    if (pricingErrorKey) {
      setError(t(pricingErrorKey))
      return
    }
    if (additionalServices.some((service) => (
      (service.name.trim() || service.priceUzs !== '')
      && (
        !service.name.trim()
        || service.priceUzs === ''
        || !Number.isFinite(Number(service.priceUzs))
        || Number(service.priceUzs) < 0
      )
    ))) {
      setError(t('business.addOnPriceRequired'))
      return
    }
    if (categoryProfile.primaryOffers && primaryOffers.some((offer) => (
      (offer.name.trim() || offer.priceUzs !== '')
      && (
        !offer.name.trim()
        || offer.priceUzs === ''
        || !Number.isFinite(Number(offer.priceUzs))
        || Number(offer.priceUzs) < 0
      )
    ))) {
      setError(t('business.mainOfferRequired'))
      return
    }
    try {
      setIsSubmitting(true)
      await onCreate({
        category,
        name,
        image: venueImage,
        description,
        location,
        phone: normalizeUzbekMobilePhone(phone),
        priceUzs: needsBasePrice
          ? Number(priceUzs)
          : getBusinessStartingPrice(category, pricing, primaryOffers),
        pricing: serializeBusinessPricing(category, pricing),
        openTime,
        closeTime,
        configuration,
        unit: categoryProfile.unit,
        additionalServices,
        primaryOffers: categoryProfile.primaryOffers ? primaryOffers : [],
      })
    } catch (submitError) {
      let errorMessage
      try {
        errorMessage = submitError?.message || JSON.stringify(submitError) || String(submitError)
      } catch {
        errorMessage = String(submitError)
      }
      console.error('Business creation failed:', submitError)
      window.alert(`Xato: ${errorMessage}`)
      setError(errorMessage || t('business.saveError'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="section-page business-admin-page business-setup-page">
      <SectionPageHeader
        eyebrow={t('business.setupEyebrow')}
        title={t('business.setupTitle', { category: t(`categoryName.${category}`) })}
        description={t('business.setupDescription')}
        onBack={onBack}
        backLabel={t('business.backToCategories')}
      />

      <form className="business-setup-form" onSubmit={submit}>
        <div className="business-setup-category">
          <ImageWithFallback src={categoryImage} alt="" />
          <div>
            <span className="eyebrow">{t('business.bookingType')}</span>
            <strong>{t(`booking.template.${type}`)}</strong>
            <small>{t(categoryProfile.priceLabelKey)}</small>
          </div>
        </div>

        <nav className="business-form-nav" aria-label={t('business.setupTitle', { category: t(`categoryName.${category}`) })}>
          <a href="#venue-details">{t('business.placeInformation')}</a>
          {(needsBasePrice || hasPricingGroups) && <a href="#offer-prices">{t('business.pricing.title')}</a>}
          {categoryProfile.primaryOffers && <a href="#menu-offers">{t('business.mainMenu')}</a>}
          <a href="#category-details">{t('business.categoryDetails')}</a>
          <a href="#business-extras">{t('business.additionalServices')}</a>
        </nav>

        <section className="business-form-section" id="venue-details">
          <h2>{t('business.placeInformation')}</h2>
          <div className="business-form-grid">
            <label className="business-form-field">
              <span>{t('business.name')}</span>
              <input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <div className="business-form-field-wide">
              <BusinessImageField
                id="venue-cover"
                kind="venue"
                image={venueImage}
                onChange={updateVenueImage}
                allowRemove={false}
                onPendingChange={updatePendingImage}
              />
            </div>
            <label className="business-form-field">
              <span>{t('business.phone')}</span>
              <input
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={22}
                value={phone}
                aria-invalid={Boolean(phone) && !isValidUzbekMobilePhone(phone)}
                onChange={(event) => setPhone(formatUzbekPhoneInput(event.target.value))}
              />
              {phone && !isValidUzbekMobilePhone(phone) && (
                <small className="business-form-error" role="alert">{UZBEK_MOBILE_PHONE_ERROR}</small>
              )}
            </label>
            {needsBasePrice && (
              <label className="business-form-field">
                <span>{t(categoryProfile.priceLabelKey)}</span>
                <input required type="number" min="0" step="1" value={priceUzs} onChange={(event) => setPriceUzs(event.target.value)} />
              </label>
            )}
            <label className="business-form-field">
              <span>{t('business.openTime')}</span>
              <input required type="time" value={openTime} onChange={(event) => setOpenTime(event.target.value)} />
            </label>
            <label className="business-form-field">
              <span>{t('business.closeTime')}</span>
              <input required type="time" value={closeTime} onChange={(event) => setCloseTime(event.target.value)} />
            </label>
            <div className="business-form-field business-form-field-wide">
              <span>{t('business.address')}</span>
              <small className="business-map-status">{t('business.locationOptionalHint')}</small>
              <GoogleMapsLocationPicker value={location} onSelect={setLocation} />
            </div>
            <label className="business-form-field business-form-field-wide">
              <span>{t('business.about')}</span>
              <textarea rows={3} maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} />
            </label>
          </div>
        </section>

        {(needsBasePrice || hasPricingGroups) && (
          <section className="business-form-section" id="offer-prices">
            <h2>{t('business.pricing.title')}</h2>
            <p>{t('business.pricing.hint')}</p>
            {needsBasePrice && (
              <p className="business-pricing-note">{t(categoryProfile.priceLabelKey)}</p>
            )}
            <BusinessPricingEditor
              category={category}
              value={pricing}
              onChange={setPricing}
              onPendingChange={updatePendingImage}
            />
          </section>
        )}

        {categoryProfile.primaryOffers && (
          <section className="business-form-section" id="menu-offers">
            <div className="business-service-heading">
              <div>
                <h2>{t('business.mainMenu')}</h2>
                <p>{t('business.mainMenuHint')}</p>
                <small>{t('business.optionalOffersHint')}</small>
              </div>
              <button
                className="business-secondary-button"
                type="button"
                onClick={() => setPrimaryOffers((current) => [...current, {
                  id: `menu-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                  name: '',
                  priceUzs: '',
                  image: '',
                }])}
              >
                <Icon name="plus" size={16} /> {t('business.addMenuItem')}
              </button>
            </div>
            <div className="business-service-editor-list">
              {primaryOffers.map((offer) => (
                <div className="business-service-editor" key={offer.id}>
                  <label className="business-form-field">
                    <span>{t('business.menuItemName')}</span>
                    <input required={Boolean(offer.name.trim() || offer.priceUzs !== '')} value={offer.name} onChange={(event) => updatePrimaryOffer(offer.id, { name: event.target.value })} />
                  </label>
                  <label className="business-form-field">
                    <span>{t('business.menuItemPrice')}</span>
                    <input required={Boolean(offer.name.trim() || offer.priceUzs !== '')} type="number" min="0" step="1" value={offer.priceUzs} onChange={(event) => updatePrimaryOffer(offer.id, { priceUzs: event.target.value })} />
                  </label>
                  <BusinessImageField
                    id={`menu:${offer.id}`}
                    image={offer.image}
                    onChange={(image) => updatePrimaryOffer(offer.id, { image })}
                    onPendingChange={updatePendingImage}
                  />
                  <button
                    className="business-remove-service"
                    type="button"
                    aria-label={t('business.removeMenuItem')}
                    disabled={pendingImages.has(`menu:${offer.id}`)}
                    onClick={() => setPrimaryOffers((current) => current.filter((item) => item.id !== offer.id))}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="business-form-section" id="category-details">
          <div className="business-service-heading">
            <div>
              <h2>{t('business.categoryDetails')}</h2>
              <p>{t('business.categoryDetailsHint')}</p>
            </div>
          </div>
          <div className="business-category-config-grid">
            {categoryProfile.fields.map(renderCategoryField)}
          </div>
        </section>

        <section className="business-form-section" id="business-extras">
          <div className="business-service-heading">
            <div>
              <h2>{t('business.additionalServices')}</h2>
              <p>{t('business.additionalServicesHint')}</p>
            </div>
            <button className="business-secondary-button" type="button" onClick={() => addAddOn()}>
              <Icon name="plus" size={16} /> {t('business.addAdditionalService')}
            </button>
          </div>
          <div className="business-add-on-suggestions">
            <span>{t('business.suggestions')}</span>
            {categoryProfile.addOnSuggestions.map((suggestion) => (
              <button
                type="button"
                key={suggestion}
                onClick={() => addAddOn(suggestion)}
              >
                <Icon name="plus" size={13} /> {suggestion}
              </button>
            ))}
          </div>
          {additionalServices.length > 0 && (
            <div className="business-service-editor-list">
              {additionalServices.map((service) => (
                <div className="business-service-editor" key={service.id}>
                  <label className="business-form-field">
                    <span>{t('business.additionalServiceName')}</span>
                    <input maxLength={80} value={service.name} onChange={(event) => updateAddOn(service.id, { name: event.target.value })} />
                  </label>
                  <label className="business-form-field">
                    <span>{t('business.additionalServicePrice')}</span>
                    <input type="number" min="0" step="1" value={service.priceUzs} onChange={(event) => updateAddOn(service.id, { priceUzs: event.target.value })} />
                  </label>
                  <BusinessImageField
                    id={`extra:${service.id}`}
                    image={service.image}
                    onChange={(image) => updateAddOn(service.id, { image })}
                    onPendingChange={updatePendingImage}
                  />
                  <button
                    className="business-remove-service"
                    type="button"
                    aria-label={t('business.removeAdditionalService')}
                    disabled={pendingImages.has(`extra:${service.id}`)}
                    onClick={() => setAdditionalServices((current) => current.filter((item) => item.id !== service.id))}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {error && <p className="business-form-error" role="alert">{error}</p>}
        <div className="business-form-actions">
          <button className="business-secondary-button" type="button" disabled={isSubmitting} onClick={onBack}>{t('business.cancel')}</button>
          <button className="business-apply-button" type="submit" disabled={isSubmitting}>
            <Icon name="check" size={17} /> {t(isSubmitting ? 'business.saving' : 'business.create')}
          </button>
        </div>
      </form>
    </section>
  )
}

export default BusinessSetupForm
