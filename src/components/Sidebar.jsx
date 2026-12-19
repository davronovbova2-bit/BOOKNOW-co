import Icon from './Icon.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { useProfile } from '../context/ProfileContext.js'
import { useBusinesses } from '../context/BusinessContext.js'
import { useAuth } from '../context/AuthContext.js'
import ImageWithFallback from './ImageWithFallback.jsx'
import BookNowLogo from './BookNowLogo.jsx'

const navigation = [
  { label: 'Home', translation: 'nav.home', icon: 'home' },
  { label: 'Explore', translation: 'nav.explore', icon: 'explore' },
  { label: 'Chat', translation: 'nav.chat', icon: 'messages' },
  { label: 'Business Admin', translation: 'nav.businessAdmin', icon: 'briefcase' },
  { label: 'Super Admin', icon: 'shield' },
  { label: 'My bookings', translation: 'nav.bookings', icon: 'calendar' },
  { label: 'Profile', translation: 'nav.profile', icon: 'profile' },
]

function Sidebar({ activeNav, onNavigate, onOpenSupport }) {
  const { t } = useAppSettings()
  const { profile, isRegistered, role } = useProfile()
  const { user } = useAuth()
  const { ownedBusinesses, isLoading: businessesLoading } = useBusinesses()
  const hasBusiness = ownedBusinesses.length > 0
  const accountName = isRegistered
    ? `${profile.firstName} ${profile.lastName}`.trim()
    : t('account.guest')
  const profileSections = [
    'Profile',
    'My bookings',
    'Payment methods',
    'Settings',
    ...(!hasBusiness && !businessesLoading ? ['Business Admin'] : []),
  ]
  const selectedNav = activeNav === 'My bookings'
    ? 'My bookings'
    : profileSections.includes(activeNav)
      ? 'Profile'
      : activeNav

  return (
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={() => onNavigate('Home')}>
        <BookNowLogo variant="sidebar" />
      </a>

      <div className="sidebar-label">{t('nav.menu')}</div>
      <nav className="sidebar-nav" aria-label={t('nav.menu')}>
        {navigation
          .filter((item) => (
            (item.label !== 'Business Admin' || hasBusiness)
            && (item.label !== 'Super Admin'
              || (import.meta.env.VITE_SUPER_ADMIN_EMAIL
                && user?.email === import.meta.env.VITE_SUPER_ADMIN_EMAIL))
          ))
          .map((item) => (
          <button
            className={selectedNav === item.label ? 'nav-item active' : 'nav-item'}
            key={item.label}
            onClick={() => onNavigate(item.label)}
          >
            <Icon name={item.icon} size={19} />
            <span>{item.translation ? t(item.translation) : item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-promo">
          <div className="promo-mark"><Icon name="sparkle" size={18} /></div>
          <strong>{t('sidebar.makeMoment')}</strong>
          <p>{t('sidebar.copy')}</p>
          <button onClick={() => onNavigate('Explore')}>{t('sidebar.explore')} <Icon name="arrowRight" size={14} /></button>
        </div>
        <button className="sidebar-support-link" type="button" onClick={onOpenSupport}>
          <Icon name="help" size={16} />
          <span>{t('profile.help')}</span>
          <Icon name="arrowRight" size={14} />
        </button>
        <button
          className={profileSections.includes(activeNav) ? 'profile-link active' : 'profile-link'}
          onClick={() => onNavigate('Profile')}
        >
          {isRegistered && profile.avatar ? (
            <ImageWithFallback className="avatar avatar-image" src={profile.avatar} alt="" />
          ) : isRegistered ? (
            <span className="avatar">{`${profile.firstName[0] || ''}${profile.lastName[0] || ''}`.toUpperCase()}</span>
          ) : (
            <span className="avatar"><Icon name="profile" size={17} /></span>
          )}
          <span className="profile-copy">
            <strong>{accountName}</strong>
            <small>
              {isRegistered
                ? role === 'venue_owner' ? t('account.role.owner') : t('sidebar.personal')
                : t('account.unregistered')}
            </small>
          </span>
          <Icon name="chevronDown" size={16} />
        </button>
      </div>
    </aside>
  )
}

export default Sidebar
