import { useState } from 'react'
import { exploreCategories } from '../data/discover.js'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { useBusinesses } from '../context/BusinessContext.js'
import { useProfile } from '../context/ProfileContext.js'
import { useAuth } from '../context/AuthContext.js'
import Icon from './Icon.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'
import BusinessDashboardPage from './BusinessDashboardPage.jsx'
import BusinessSectionRequestPage from './BusinessSectionRequestPage.jsx'
import BusinessSetupForm from './BusinessSetupForm.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'

function BusinessAdminPage({ businessId, categories = exploreCategories, authLoading = false, onBack, onOpenBusiness, onCloseBusiness, onChat, onBuyAds }) {
  const { t } = useAppSettings()
  const { ownedBusinesses, createBusiness, isLoading, loadError, loadErrorMessage } = useBusinesses()
  const { profile } = useProfile()
  const { user, isAuthenticated } = useAuth()
  const safeCategories = (Array.isArray(categories) ? categories : exploreCategories)
    .filter((category) => category && typeof category.name === 'string')
  const safeBusinesses = (Array.isArray(ownedBusinesses) ? ownedBusinesses : [])
    .filter((business) => business && typeof business.id === 'string')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [creating, setCreating] = useState(false)
  const [requestingSection, setRequestingSection] = useState(false)
  const [deleteNotice, setDeleteNotice] = useState(null)
  const currentBusiness = safeBusinesses.find((business) => business?.id === businessId)

  function requestNewSection() {
    setRequestingSection(true)
  }

  if (authLoading) {
    return <div className="business-loading" role="status">{t('business.loading')}</div>
  }

  if (!isAuthenticated || !user?.id) {
    return (
      <section className="section-page business-admin-page" aria-label="Biznes yaratish">
        <SectionPageHeader
          eyebrow="BOOKNOW"
          title="Biznes yaratish uchun tizimga kiring"
          description="Biznesingizni qo‘shish va boshqarish uchun avval akkauntingizga kiring."
          onBack={onBack}
          backLabel="Orqaga"
        />
        <a className="business-apply-button" href="/login?next=%2Fbusiness-create">
          Kirish va davom etish
        </a>
      </section>
    )
  }

  async function submitBusiness(input) {
    const business = await createBusiness(input)
    setCreating(false)
    setDeleteNotice(null)
    onOpenBusiness(business)
  }

  if (requestingSection) {
    return <BusinessSectionRequestPage onBack={() => setRequestingSection(false)} />
  }

  if (currentBusiness) {
    return (
      <BusinessDashboardPage
        key={currentBusiness.id}
        business={currentBusiness}
        onBack={onCloseBusiness}
        onChat={onChat}
        onBuyAds={onBuyAds}
        onDeleted={(imageCleanupError) => {
          setDeleteNotice(imageCleanupError
            ? {
                type: 'warning',
                message: t('business.deleteCleanupWarning', { error: imageCleanupError }),
              }
            : { type: 'success', message: t('business.deleteSuccess') })
          onCloseBusiness()
        }}
      />
    )
  }

  if (creating && selectedCategory) {
    return (
      <BusinessSetupForm
        category={selectedCategory}
        initialPhone={profile?.phone || user?.phone || ''}
        onBack={() => {
          setCreating(false)
        }}
        onCreate={submitBusiness}
      />
    )
  }

  if (isLoading) {
    return <div className="business-loading" role="status">{t('business.loading')}</div>
  }

  return (
    <section className="section-page business-admin-page" aria-label={t('business.title')}>
      <SectionPageHeader
        eyebrow={t('business.eyebrow')}
        title={t('business.title')}
        description={t('business.description')}
        onBack={onBack}
        backLabel={t('business.back')}
      />

      {loadError && (
        <p className="business-form-error" role="alert">{loadErrorMessage || t('business.loadError')}</p>
      )}
      {deleteNotice && (
        <p className={`business-delete-notice ${deleteNotice.type}`} role="status">
          {deleteNotice.message}
        </p>
      )}

      <section className="business-owned-section">
        <div className="business-category-heading">
          <div>
            <h2>{t('business.myBusinesses')}</h2>
            <p>{t('business.myBusinessesHint')}</p>
          </div>
          <span>{t('business.businessCount', { count: ownedBusinesses.length })}</span>
        </div>
        {safeBusinesses.length ? (
          <div className="business-owned-list">
            {safeBusinesses.map((business) => (
              <button
                className="business-owned-card"
                key={business.id}
                type="button"
                onClick={() => onOpenBusiness(business)}
              >
                <ImageWithFallback src={business.image} alt="" />
                <span>
                  <strong>{business.name}</strong>
                  <small>{[t(`categoryName.${business.category}`), business.address].filter(Boolean).join(' · ')}</small>
                </span>
                <Icon name="arrowRight" size={17} />
              </button>
            ))}
          </div>
        ) : (
          <p className="business-owned-empty">{t('business.noBusinesses')}</p>
        )}
      </section>

      <div className="business-category-heading">
        <div>
          <h2>{t('business.categories')}</h2>
          <p>{t('business.categoryHint')}</p>
        </div>
        <span>{t('business.categoryCount', { count: safeCategories.length })}</span>
      </div>

      <div className="business-category-grid" aria-label={t('business.categories')}>
        {safeCategories.map((category, index) => {
          const isSelected = selectedCategory === category.name
          return (
            <button
              className={`business-category-card${isSelected ? ' selected' : ''}`}
              key={category.name}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setSelectedCategory(category.name)
              }}
            >
              <ImageWithFallback src={category.image} alt="" loading="lazy" />
              <span className="business-category-shade" />
              <span className="business-category-number">{String(index + 1).padStart(2, '0')}</span>
              <span className="business-category-name">{t(`categoryName.${category.name}`)}</span>
              {isSelected && (
                <span className="business-category-check">
                  <Icon name="check" size={15} />
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="business-apply-panel">
        <div className="business-apply-copy">
          <p className="eyebrow">{t('business.applicationEyebrow')}</p>
          <p>
            {selectedCategory
              ? t('business.selectedCategory', {
                category: t(`categoryName.${selectedCategory}`),
              })
              : t('business.selectCategory')}
          </p>
        </div>
        <button className="business-apply-button" type="button" onClick={requestNewSection}>
          <Icon name="plus" size={18} />
          {t('business.apply')}
        </button>
      </div>

      <div className="business-form-actions">
        <button
          className="business-apply-button"
          type="button"
          disabled={!selectedCategory}
          onClick={() => {
            setCreating(true)
          }}
        >
          <Icon name="arrowRight" size={17} />
          {t('business.continueToSetup')}
        </button>
      </div>
    </section>
  )
}

export default BusinessAdminPage
