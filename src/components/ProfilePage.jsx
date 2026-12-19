import { useState } from 'react'
import Icon from './Icon.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { useProfile } from '../context/ProfileContext.js'
import ImageWithFallback from './ImageWithFallback.jsx'
import EditProfileModal from './EditProfileModal.jsx'
import { useBusinesses } from '../context/BusinessContext.js'

const profileLinks = [
  { label: 'profile.bookings', value: 'profile.bookingsCount', icon: 'calendar', target: 'My bookings' },
  { label: 'profile.saved', value: 'profile.savedCount', icon: 'heart', target: 'Saved' },
  { label: 'profile.payments', value: 'profile.paymentsCount', icon: 'creditCard', target: 'Payment methods' },
  { label: 'profile.notifications', value: 'profile.notificationsCount', icon: 'bell', target: 'Notifications' },
  { label: 'profile.settings', icon: 'settings', target: 'Settings' },
  { label: 'tutorial.open', icon: 'sparkle', tutorial: true },
  { label: 'profile.businessAdmin', icon: 'briefcase', target: 'Business Admin', hideWhenBusinessExists: true },
  { label: 'profile.help', icon: 'help', support: true },
]

function ProfilePage({ onNavigate, onLogout, onOpenSupport, onOpenTutorial }) {
  const { t } = useAppSettings()
  const { profile, loadError, isRegistered, role } = useProfile()
  const { ownedBusinesses, customerBookings, isLoading: businessesLoading } = useBusinesses()
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const upcomingBookingCount = customerBookings.filter((booking) => (
    !['rejected', 'cancelled'].includes(booking.status) && booking.date >= today
  )).length

  return (
    <section className="profile-page" aria-labelledby="profile-title">
      <h1 id="profile-title">{t('profile.title')}</h1>

      {isRegistered ? (
        <>
          <div className="profile-identity">
            {profile.avatar ? (
              <ImageWithFallback
                className="profile-photo"
                src={profile.avatar}
                alt={`${profile.firstName} ${profile.lastName}`}
              />
            ) : (
              <span className="profile-photo profile-initials" aria-label={`${profile.firstName} ${profile.lastName}`}>
                {`${profile.firstName[0] || ''}${profile.lastName[0] || ''}`.toUpperCase()}
              </span>
            )}
            <div className="profile-identity-copy">
              <h2>{profile.firstName} {profile.lastName}</h2>
              {role === 'venue_owner' && <p>{t('account.role.owner')}</p>}
              {profile.email && <p>{profile.email}</p>}
              {profile.phone && <p>{profile.phone}</p>}
              <button className="profile-edit" onClick={() => setIsEditOpen(true)}>
                {t('profile.edit')}
              </button>
            </div>
          </div>
          <section className="membership-card" aria-label="BOOKNOW Select membership">
            <span>{t('profile.membership')}</span>
            <h2>{t('profile.membershipTitle')}</h2>
            <p>{t('profile.membershipCopy')}</p>
          </section>
        </>
      ) : (
        <section className="profile-guest-state" role="status">
          <Icon name="profile" size={20} />
          <div>
            <h2>{t('account.unregisteredTitle')}</h2>
            <p>{t('account.unregisteredCopy')}</p>
          </div>
        </section>
      )}
      {loadError && <p className="profile-load-error" role="status">{t('profile.loadError')}</p>}

      <div className="profile-links" aria-label={t('profile.options')}>
        {profileLinks
          .filter((item) => (
            !item.hideWhenBusinessExists
            || (!businessesLoading && ownedBusinesses.length === 0)
          ))
          .map((item) => {
          const contents = (
            <>
              <Icon name={item.icon} size={17} />
              <span className="profile-row-label">
                {item.tutorial ? "Ilova qo'llanmasi (Tutorial)" : t(item.label)}
              </span>
              {item.label === 'profile.bookings'
                ? <span className="profile-row-value">{upcomingBookingCount} {t('bookings.upcoming').toLowerCase()}</span>
                : item.value && <span className="profile-row-value">{t(item.value)}</span>}
              <Icon name="chevronRight" size={15} className="profile-row-chevron" />
            </>
          )

          return item.tutorial ? (
            <button
              className="profile-row profile-row-button"
              key={item.label}
              onClick={onOpenTutorial}
            >
              {contents}
            </button>
          ) : item.support ? (
            <button
              className="profile-row profile-row-button"
              key={item.label}
              onClick={onOpenSupport}
            >
              {contents}
            </button>
          ) : item.target ? (
            <button
              className="profile-row profile-row-button"
              key={item.label}
              onClick={() => onNavigate(item.target)}
            >
              {contents}
            </button>
          ) : (
            <div className="profile-row" key={item.label}>{contents}</div>
          )
        })}
      </div>
      {isRegistered && (
        <button className="account-logout" type="button" onClick={onLogout}>
          {t('account.logout')}
        </button>
      )}
      {isEditOpen && <EditProfileModal onClose={() => setIsEditOpen(false)} />}
    </section>
  )
}

export default ProfilePage
