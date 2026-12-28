import { useState } from 'react'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { useBusinesses } from '../context/BusinessContext.js'
import {
  getBusinessCategoryProfile,
  getBusinessConfigurationSummary,
} from '../data/business-categories.js'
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
import BusinessPricingEditor from './BusinessPricingEditor.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'
import PublicProfileCard from './PublicProfileCard.jsx'

const bookingTabs = ['pending', 'confirmed', 'rejected', 'cancelled']

function createDraftId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function BusinessDashboardPage({ business, onBack, onChat, onBuyAds, onDeleted }) {
  const { t } = useAppSettings()
  const { ownedBookings, updateBookingStatus, updateBusiness, deleteBusiness } = useBusinesses()
  const [activeTab, setActiveTab] = useState('pending')
  const [additionalServices, setAdditionalServices] = useState(() => (
    (business.additionalServices || []).map((service) => ({ ...service }))
  ))
  const [serviceMessage, setServiceMessage] = useState('')
  const [serviceError, setServiceError] = useState('')
  const [isSavingServices, setIsSavingServices] = useState(false)
  const [savingBookingId, setSavingBookingId] = useState('')
  const [bookingActionError, setBookingActionError] = useState('')
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [newService, setNewService] = useState({ name: '', priceUzs: '', image: '' })
  const [coverImage, setCoverImage] = useState(business.image || '')
  const [pendingImages, setPendingImages] = useState(() => new Set())
  const [pricing, setPricing] = useState(() => createBusinessPricingState(business.category, {
    pricing: business.pricing,
    basePrice: business.price,
  }))
  const [basePrice, setBasePrice] = useState(String(business.price ?? ''))
  const [primaryOffers, setPrimaryOffers] = useState(() => (
    (business.primaryOffers || []).map((offer) => ({ ...offer }))
  ))
  const needsBasePrice = requiresBusinessBasePrice(business.category)
  const hasPricingGroups = getBusinessPricingGroups(business.category).length > 0
  const categoryProfile = getBusinessCategoryProfile(business.category)
  const hasPrimaryOffers = Boolean(categoryProfile.primaryOffers)
  const businessBookings = ownedBookings.filter((booking) => booking.businessId === business.id)
  const visibleBookings = businessBookings.filter((booking) => booking.status === activeTab)
  const pendingCount = businessBookings.filter((booking) => booking.status === 'pending').length
  const confirmedCount = businessBookings.filter((booking) => booking.status === 'confirmed').length
  const rejectedCount = businessBookings.filter((booking) => booking.status === 'rejected').length
  const configurationSummary = getBusinessConfigurationSummary(business.category, business.configuration, t)

  function updatePendingImage(id, pending) {
    setPendingImages((current) => {
      const next = new Set(current)
      if (pending) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function saveServices(event) {
    event.preventDefault()
    setServiceError('')
    setServiceMessage('')
    if (pendingImages.size) return
    if (!coverImage) {
      setServiceError(t('business.venueImageRequired'))
      return
    }
    const pricingErrorKey = getBusinessPricingErrorKey(business.category, pricing)
    if (pricingErrorKey) {
      setServiceError(t(pricingErrorKey))
      return
    }
    if (needsBasePrice && (
      basePrice === ''
      || !Number.isFinite(Number(basePrice))
      || Number(basePrice) < 0
    )) {
      setServiceError(t('business.basePriceRequired'))
      return
    }
    if (hasPrimaryOffers && primaryOffers.some((offer) => (
        !offer.name.trim()
        || offer.priceUzs === ''
        || !Number.isFinite(Number(offer.priceUzs))
        || Number(offer.priceUzs) < 0
      ))) {
      setServiceError(t('business.mainOfferRequired'))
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
      setServiceError(t('business.addOnPriceRequired'))
      return
    }
    try {
      setIsSavingServices(true)
      const savedBusiness = await updateBusiness(business.id, {
        image: coverImage,
        additionalServices,
        pricing: serializeBusinessPricing(business.category, pricing),
        primaryOffers: hasPrimaryOffers
          ? primaryOffers.map((offer) => ({ ...offer, priceUzs: Number(offer.priceUzs) }))
          : business.primaryOffers,
        price: needsBasePrice
          ? Number(basePrice)
          : getBusinessStartingPrice(business.category, pricing, primaryOffers),
      })
      setAdditionalServices(savedBusiness.additionalServices)
      setCoverImage(savedBusiness.image)
      setPricing(createBusinessPricingState(business.category, {
        pricing: savedBusiness.pricing,
        basePrice: savedBusiness.price,
      }))
      setBasePrice(String(savedBusiness.price))
      if (hasPrimaryOffers) setPrimaryOffers(savedBusiness.primaryOffers)
      setServiceMessage(t('business.servicesSaved'))
    } catch (error) {
      setServiceError(error instanceof Error ? error.message : t('business.saveError'))
    } finally {
      setIsSavingServices(false)
    }
  }

  function addService() {
    if (
      !newService.name.trim()
      || newService.priceUzs === ''
      || !Number.isFinite(Number(newService.priceUzs))
      || Number(newService.priceUzs) < 0
    ) {
      setServiceError(t('business.serviceRequired'))
      return
    }
    setAdditionalServices((current) => [...current, { ...newService, id: createDraftId('extra') }])
    setNewService({ id: createDraftId('new-extra'), name: '', priceUzs: '', image: '' })
    setServiceError('')
  }

  async function changeBookingStatus(bookingId, status) {
    try {
      setBookingActionError('')
      setSavingBookingId(bookingId)
      await updateBookingStatus(bookingId, status)
    } catch (error) {
      setBookingActionError(error instanceof Error ? error.message : t('business.saveError'))
    } finally {
      setSavingBookingId('')
    }
  }

  async function confirmDeleteBusiness() {
    setDeleteError('')
    setIsDeleting(true)
    let result
    try {
      result = await deleteBusiness(business.id)
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : t('business.deleteError'))
      setIsDeleting(false)
      return
    }
    setIsDeleting(false)
    onDeleted(result.imageCleanupError)
  }

  const money = (amount) => `${Number(amount).toLocaleString('ru-RU')} UZS`

  return (
    <section className="section-page business-admin-page business-dashboard-page">
      <SectionPageHeader
        eyebrow={t('business.dashboardEyebrow')}
        title={business.name}
        description={[
          t(`categoryName.${business.category}`),
          business.address,
          `${business.openTime}–${business.closeTime}`,
        ].filter(Boolean).join(' · ')}
        onBack={onBack}
        backLabel={t('business.backToBusinesses')}
        action={(
          <div className="business-dashboard-header-actions">
            <button type="button" className="super-admin-secondary" onClick={onBuyAds}>
              <Icon name="sparkle" size={15} /> Reklama joylashtirish / ariza berish
            </button>
            <button
              type="button"
              className="business-delete-trigger"
              onClick={() => {
                setDeleteError('')
                setIsDeleteConfirmOpen(true)
              }}
            >
              <Icon name="trash" size={15} />
              {t('business.delete')}
            </button>
          </div>
        )}
      />

      {isDeleteConfirmOpen && (
        <div className="business-delete-overlay">
          <section
            className="business-delete-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="business-delete-title"
            aria-describedby="business-delete-copy"
          >
            <span className="business-delete-icon"><Icon name="trash" size={20} /></span>
            <h2 id="business-delete-title">{t('business.deleteConfirmTitle', { name: business.name })}</h2>
            <p id="business-delete-copy">{t('business.deleteConfirmCopy')}</p>
            {deleteError && <p className="business-form-error" role="alert">{deleteError}</p>}
            <div className="business-delete-actions">
              <button
                type="button"
                className="business-secondary-button"
                disabled={isDeleting}
                onClick={() => setIsDeleteConfirmOpen(false)}
              >
                {t('business.deleteCancel')}
              </button>
              <button
                type="button"
                className="business-delete-confirm"
                disabled={isDeleting}
                onClick={confirmDeleteBusiness}
              >
                {isDeleting ? t('business.saving') : t('business.deleteConfirmAction')}
              </button>
            </div>
          </section>
        </div>
      )}

      {business.mapUrl && (
        <a className="business-open-maps" href={business.mapUrl} target="_blank" rel="noreferrer">
          <Icon name="pin" size={15} /> {t('business.openInMaps')}
        </a>
      )}

      {configurationSummary.length > 0 && (
        <div className="business-profile-facts">
          {configurationSummary.map((fact) => <span key={fact}>{fact}</span>)}
        </div>
      )}

      <nav className="business-dashboard-nav" aria-label={t('business.dashboardEyebrow')}>
        <a href="#business-bookings">{t('business.incomingBookings')}</a>
        <a href="#business-photo">{t('business.venueImage')}</a>
        {(needsBasePrice || hasPricingGroups) && <a href="#business-pricing">{t('business.pricing.title')}</a>}
        {hasPrimaryOffers && <a href="#business-menu">{t('business.mainMenu')}</a>}
        <a href="#business-extras">{t('business.manageAdditionalServices')}</a>
      </nav>

      <div className="business-dashboard-summary">
        {[
          { key: 'pending', count: pendingCount, icon: 'clock' },
          { key: 'confirmed', count: confirmedCount, icon: 'check' },
          { key: 'rejected', count: rejectedCount, icon: 'close' },
          { key: 'cancelled', count: businessBookings.filter((booking) => booking.status === 'cancelled').length, icon: 'close' },
        ].map((item) => (
          <div className="business-dashboard-stat" key={item.key}>
            <div className="business-dashboard-stat-top">
              <span className={`business-dashboard-stat-icon ${item.key}`}>
                <Icon name={item.icon} size={16} />
              </span>
              <span className={`business-dashboard-stat-status ${item.key}`}>
                {t(`business.bookingStatus.${item.key}`)}
              </span>
            </div>
            <strong>{item.count.toLocaleString('ru-RU')}</strong>
            <span className="business-dashboard-stat-label">{t('business.incomingBookings')}</span>
            <button type="button" className="business-dashboard-stat-link" onClick={() => setActiveTab(item.key)}>
              Batafsil ko‘rish <Icon name="arrowRight" size={14} />
            </button>
          </div>
        ))}
      </div>

      <section className="business-bookings-section" id="business-bookings">
        <div className="business-service-heading">
          <div>
            <h2>{t('business.incomingBookings')}</h2>
            <p>{t('business.bookingRequestsHint')}</p>
          </div>
        </div>
        <div className="business-booking-tabs no-scrollbar" role="tablist" aria-label={t('business.incomingBookings')}>
          {bookingTabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={activeTab === tab ? 'active' : ''}
              onClick={() => setActiveTab(tab)}
            >
              {t(`business.bookingStatus.${tab}`)}
              {tab === 'pending' && pendingCount > 0 && <span>{pendingCount}</span>}
            </button>
          ))}
        </div>
        {bookingActionError && <p className="business-form-error" role="alert">{bookingActionError}</p>}

        {visibleBookings.length ? (
          <div className="business-booking-list">
            {visibleBookings.map((booking) => (
              <article className="business-booking-card" key={booking.id}>
                <div className="business-booking-card-top">
                  <div>
                    <h3>Bron so‘rovi</h3>
                  </div>
                  <span className={`business-booking-status ${booking.status}`}>
                    {t(`business.bookingStatus.${booking.status}`)}
                  </span>
                </div>
                <PublicProfileCard
                  userId={booking.customerId}
                  onChat={onChat}
                  fallbackName={booking.customerName}
                  phoneFallback={booking.customerPhone}
                  label="Mijoz profili"
                />
                <div className="business-booking-details">
                  <span><Icon name="calendar" size={14} /> {booking.date} · {booking.time}</span>
                  <span>{booking.summary}</span>
                  <strong>{money(booking.amountUzs)}</strong>
                </div>
                {booking.notes && <p className="business-booking-note">{booking.notes}</p>}
                {booking.paymentReceiptUrl && (
                  <a href={booking.paymentReceiptUrl} target="_blank" rel="noreferrer" className="business-booking-receipt">
                    To‘lov chekini ko‘rish
                  </a>
                )}
                {booking.status === 'pending' && (
                  <div className="business-booking-actions">
                    <button type="button" className="business-reject-button" disabled={savingBookingId === booking.id} onClick={() => changeBookingStatus(booking.id, 'rejected')}>
                      {t('business.rejectBooking')}
                    </button>
                    <button type="button" className="business-accept-button" disabled={savingBookingId === booking.id} onClick={() => changeBookingStatus(booking.id, 'confirmed')}>
                      <Icon name="check" size={15} /> {t('business.acceptBooking')}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="business-empty-bookings">
            <Icon name="calendar" size={22} />
            <p>{t(`business.noBookings.${activeTab}`)}</p>
          </div>
        )}
      </section>

      <form className="business-manage-services" onSubmit={saveServices}>
        <section className="business-form-section" id="business-photo">
          <BusinessImageField
            id="venue-cover"
            kind="venue"
            required
            image={coverImage}
            onChange={setCoverImage}
            onPendingChange={updatePendingImage}
          />
        </section>
        {(needsBasePrice || hasPricingGroups) && (
          <section className="business-form-section" id="business-pricing">
            <div className="business-service-heading">
              <div>
                <h2>{t('business.pricing.title')}</h2>
                <p>{t('business.pricing.hint')}</p>
              </div>
            </div>
            {needsBasePrice && (
              <label className="business-form-field business-base-price-field">
                <span>{t(categoryProfile.priceLabelKey)}</span>
                <input type="number" min="0" step="1" required value={basePrice} onChange={(event) => setBasePrice(event.target.value)} />
              </label>
            )}
            <BusinessPricingEditor
              category={business.category}
              value={pricing}
              onChange={setPricing}
              onPendingChange={updatePendingImage}
            />
          </section>
        )}

        {hasPrimaryOffers && (
          <section className="business-form-section" id="business-menu">
            <div className="business-service-heading">
              <div>
                <h2>{t('business.mainMenu')}</h2>
                <p>{t('business.mainMenuHint')}</p>
              </div>
              <button
                className="business-secondary-button"
                type="button"
                onClick={() => setPrimaryOffers((current) => [...current, {
                  id: createDraftId('menu'),
                  name: '',
                  priceUzs: '',
                  image: '',
                }])}
              >
                <Icon name="plus" size={16} /> {t('business.addMenuItem')}
              </button>
            </div>
            <div className="business-service-editor-list">
              {primaryOffers.map((offer, index) => (
                <div className="business-service-editor" key={offer.id || `menu-${index}`}>
                  <label className="business-form-field">
                    <span>{t('business.menuItemName')}</span>
                    <input required value={offer.name} onChange={(event) => setPrimaryOffers((current) => current.map((item) => item.id === offer.id ? { ...item, name: event.target.value } : item))} />
                  </label>
                  <label className="business-form-field">
                    <span>{t('business.menuItemPrice')}</span>
                    <input required type="number" min="0" step="1" value={offer.priceUzs} onChange={(event) => setPrimaryOffers((current) => current.map((item) => item.id === offer.id ? { ...item, priceUzs: event.target.value } : item))} />
                  </label>
                  <BusinessImageField
                    id={`menu:${offer.id || index}`}
                    image={offer.image}
                    onChange={(image) => setPrimaryOffers((current) => current.map((item) => item.id === offer.id ? { ...item, image } : item))}
                    onPendingChange={updatePendingImage}
                  />
                  <button
                    className="business-remove-service"
                    type="button"
                    aria-label={t('business.removeMenuItem')}
                    disabled={pendingImages.has(`menu:${offer.id || index}`)}
                    onClick={() => setPrimaryOffers((current) => current.filter((item) => item.id !== offer.id))}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="business-form-section business-extras-section" id="business-extras">
          <div className="business-service-heading">
            <div>
              <h2>{t('business.manageAdditionalServices')}</h2>
              <p>{t('business.additionalServicesHint')}</p>
            </div>
          </div>
          {additionalServices.length > 0 && (
            <div className="business-service-editor-list">
              {additionalServices.map((service, index) => (
                <div className="business-service-editor" key={service.id || `service-${index}`}>
                  <label className="business-form-field">
                    <span>{t('business.additionalServiceName')}</span>
                    <input value={service.name} onChange={(event) => setAdditionalServices((current) => current.map((item) => item.id === service.id ? { ...item, name: event.target.value } : item))} />
                  </label>
                  <label className="business-form-field">
                    <span>{t('business.additionalServicePrice')}</span>
                    <input type="number" min="0" step="1" value={service.priceUzs} onChange={(event) => setAdditionalServices((current) => current.map((item) => item.id === service.id ? { ...item, priceUzs: event.target.value } : item))} />
                  </label>
                  <BusinessImageField
                    id={`extra:${service.id || index}`}
                    image={service.image}
                    onChange={(image) => setAdditionalServices((current) => current.map((item) => item.id === service.id ? { ...item, image } : item))}
                    onPendingChange={updatePendingImage}
                  />
                  <button
                    type="button"
                    className="business-remove-service"
                    aria-label={t('business.removeAdditionalService')}
                    disabled={pendingImages.has(`extra:${service.id || index}`)}
                    onClick={() => setAdditionalServices((current) => current.filter((item) => item.id !== service.id))}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="business-add-service-row">
            <label className="business-form-field">
              <span>{t('business.additionalServiceName')}</span>
              <input value={newService.name} onChange={(event) => setNewService((current) => ({ ...current, name: event.target.value }))} />
            </label>
            <label className="business-form-field">
              <span>{t('business.additionalServicePrice')}</span>
              <input type="number" min="0" step="1" value={newService.priceUzs} onChange={(event) => setNewService((current) => ({ ...current, priceUzs: event.target.value }))} />
            </label>
            <BusinessImageField
              id={newService.id || 'new-extra'}
              image={newService.image}
              onChange={(image) => setNewService((current) => ({ ...current, image }))}
              onPendingChange={updatePendingImage}
            />
            <button
              type="button"
              className="business-secondary-button"
              disabled={pendingImages.has(newService.id || 'new-extra')}
              onClick={addService}
            >
              <Icon name="plus" size={16} /> {t('business.addAdditionalService')}
            </button>
          </div>
        </section>
        {(serviceError || serviceMessage) && (
          <p className={serviceError ? 'business-form-error' : 'business-form-message'} role={serviceError ? 'alert' : 'status'}>
            {serviceError || serviceMessage}
          </p>
        )}
        <div className="business-form-actions">
          <button className="business-apply-button" type="submit" disabled={!coverImage || pendingImages.size > 0 || isSavingServices}>
            <Icon name="check" size={16} /> {t(isSavingServices ? 'business.saving' : 'business.saveSettings')}
          </button>
        </div>
      </form>
    </section>
  )
}

export default BusinessDashboardPage
