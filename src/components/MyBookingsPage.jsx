import { useState } from 'react'
import Icon from './Icon.jsx'
import EmptyState from './EmptyState.jsx'
import SectionPageHeader from './SectionPageHeader.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { useBusinesses } from '../context/BusinessContext.js'

function toTelHref(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  return `tel:+${digits.startsWith('998') ? digits : `998${digits}`}`
}

function MyBookingsPage({ onBack, onExplore }) {
  const { t } = useAppSettings()
  const { customerBookings, updateBookingStatus, isLoading, loadErrorMessage } = useBusinesses()
  const [activeTab, setActiveTab] = useState('upcoming')
  const [savingBookingId, setSavingBookingId] = useState('')
  const [actionError, setActionError] = useState('')
  const [today] = useState(() => {
    const date = new Date()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${date.getFullYear()}-${month}-${day}`
  })
  async function cancelBooking(bookingId) {
    setActionError('')
    setSavingBookingId(bookingId)
    try {
      await updateBookingStatus(bookingId, 'cancelled')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('bookings.cancelError'))
    } finally {
      setSavingBookingId('')
    }
  }

  const bookingsByTab = {
    upcoming: customerBookings.filter((booking) => !['rejected', 'cancelled'].includes(booking.status) && booking.date >= today),
    past: customerBookings.filter((booking) => !['rejected', 'cancelled'].includes(booking.status) && booking.date < today),
    cancelled: customerBookings.filter((booking) => ['rejected', 'cancelled'].includes(booking.status)),
  }
  const bookingTabs = [
    { key: 'upcoming', label: t('bookings.upcoming') },
    { key: 'past', label: t('bookings.past') },
    { key: 'cancelled', label: t('bookings.cancelled') },
  ]
  const emptyTitleKeys = {
    upcoming: 'bookings.noUpcoming',
    past: 'bookings.noPast',
    cancelled: 'bookings.noCancelled',
  }

  return (
    <section className="section-page bookings-page" aria-label={t('bookings.title')}>
      <SectionPageHeader
        eyebrow={t('bookings.eyebrow')}
        title={t('bookings.title')}
        description={t('bookings.description')}
        onBack={onBack}
      />

      <div className="booking-summary" aria-label={t('bookings.total')}>
        {bookingTabs.map((tab) => (
          <div className="booking-summary-item" key={tab.key}>
            <strong>{bookingsByTab[tab.key].length}</strong>
            <span>{tab.label}</span>
          </div>
        ))}
      </div>

      <div className="booking-tabs" role="tablist" aria-label={t('bookings.total')}>
        {bookingTabs.map((tab) => (
          <button
            aria-selected={activeTab === tab.key}
            className={activeTab === tab.key ? 'booking-tab active' : 'booking-tab'}
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            role="tab"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="customer-booking-loading" role="status">{t('business.loading')}</div>
      ) : loadErrorMessage ? (
        <p className="customer-booking-error" role="alert">{loadErrorMessage}</p>
      ) : bookingsByTab[activeTab].length ? (
        <div className="customer-booking-list">
          {actionError && <p className="customer-booking-error" role="alert">{actionError}</p>}
          {bookingsByTab[activeTab].map((booking) => (
            <article className="customer-booking-card" key={booking.id}>
              <div className="customer-booking-card-heading">
                <div>
                  <h2>{booking.businessName}</h2>
                  <span>{t(`categoryName.${booking.category}`)}</span>
                </div>
                <span className={`business-booking-status ${booking.status}`}>
                  {t(`business.bookingStatus.${booking.status}`)}
                </span>
              </div>
              <div className="customer-booking-details">
                <p><Icon name="calendar" size={14} /><span>{booking.date} · {booking.time}</span></p>
                {booking.businessAddress && (
                  <p><Icon name="pin" size={14} /><span>{booking.businessAddress}</span></p>
                )}
                {booking.summary && (
                  <p><Icon name="briefcase" size={14} /><span>{booking.summary}</span></p>
                )}
                {booking.notes && (
                  <p><Icon name="messages" size={14} /><span>{booking.notes}</span></p>
                )}
              </div>
              <div className="customer-booking-card-footer">
                <strong>{Number(booking.amountUzs).toLocaleString('ru-RU')} UZS</strong>
                <div className="customer-booking-actions">
                  {booking.businessPhone && (
                    <a
                      className="customer-booking-action"
                      href={toTelHref(booking.businessPhone)}
                    >
                      <Icon name="phone" size={14} />
                      {t('profile.call')}
                    </a>
                  )}
                  {booking.status === 'pending' && (
                    <button
                      type="button"
                      className="business-reject-button"
                      disabled={savingBookingId === booking.id}
                      onClick={() => cancelBooking(booking.id)}
                    >
                      {t(savingBookingId === booking.id ? 'business.saving' : 'bookings.cancelBooking')}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon="calendar"
          eyebrow={t(`bookings.${activeTab}`).toUpperCase()}
          title={t(emptyTitleKeys[activeTab])}
          description={t('bookings.emptyCopy')}
          actionLabel={t('bookings.explore')}
          onAction={onExplore}
        />
      )}
    </section>
  )
}

export default MyBookingsPage
