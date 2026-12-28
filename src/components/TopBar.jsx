import { Capacitor } from '@capacitor/core'
import { useState } from 'react'
import Icon from './Icon.jsx'
import { uzbekistanLocationGroups } from '../data/uzbekistan-location-groups.js'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { useProfile } from '../context/ProfileContext.js'
import ImageWithFallback from './ImageWithFallback.jsx'

function normalizeText(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’ʻʼ`]/g, '')
    .toLowerCase()
}

function TopBar({ activeNav, location, onLocationChange, onOpenNotifications, onOpenSaved, onOpenProfile }) {
  const { t } = useAppSettings()
  const { profile, isRegistered } = useProfile()
  const isNativeApp = Capacitor.isNativePlatform()
  const [isLocationOpen, setIsLocationOpen] = useState(false)
  const [locationQuery, setLocationQuery] = useState('')

  const normalizedQuery = normalizeText(locationQuery.trim())
  const activeSectionLabel = activeNav === 'Explore'
    ? t('nav.explore')
    : activeNav === 'Booking'
      ? t('nav.booking')
      : t('nav.home')
  const visibleGroups = uzbekistanLocationGroups
    .map((group) => ({
      ...group,
      options: group.options.filter((option) =>
        !normalizedQuery ||
        normalizeText(`${option.name} ${group.name} ${option.type}`).includes(normalizedQuery),
      ),
    }))
    .filter((group) => group.options.length > 0)

  return (
    <header className="topbar">
      <div className="breadcrumb">
        <span>{t('topbar.discover')}</span>
        <span className="breadcrumb-slash">/</span>
        <strong>{activeSectionLabel}</strong>
      </div>
      <div className="topbar-actions">
        <div className="topbar-control location-control">
          <button
            className="location-select"
            aria-label={t('location.current', { location })}
            aria-haspopup="dialog"
            aria-expanded={isLocationOpen}
            onClick={() => {
              setIsLocationOpen((current) => !current)
              setLocationQuery('')
            }}
          >
            <Icon name="pin" size={17} />
            <span>{location}</span>
            <Icon name="chevronDown" size={14} />
          </button>
          {isLocationOpen && (
            <section className="topbar-popover location-popover" role="dialog" aria-label={t('location.choose')}>
              <p className="popover-kicker">{t('location.your')}</p>
              <strong className="popover-title">{t('location.choose')}</strong>
              <label className="location-search">
                <Icon name="search" size={16} />
                <input
                  type="search"
                  value={locationQuery}
                  onChange={(event) => setLocationQuery(event.target.value)}
                  placeholder={t('location.search')}
                  aria-label={t('location.searchLabel')}
                />
              </label>
              <div className="location-options" role="listbox" aria-label={t('location.uzbekistan')}>
                {visibleGroups.length > 0 ? visibleGroups.map((group) => (
                  <section className="location-group" key={group.id} role="group" aria-label={group.name}>
                    <h3>{group.name}</h3>
                    {group.options.map((option) => (
                      <button
                        className={option.value === location ? 'location-option selected' : 'location-option'}
                        key={option.id}
                        role="option"
                        aria-selected={option.value === location}
                        onClick={() => {
                          onLocationChange(option.value)
                          setIsLocationOpen(false)
                          setLocationQuery('')
                        }}
                      >
                        <Icon name="pin" size={15} />
                        <span className="location-option-copy">
                          <strong>{option.name}</strong>
                          <small>{t(`location.type.${option.type}`)}{option.type === 'Region' ? '' : ` · ${group.name}`}</small>
                        </span>
                        {option.value === location && <span className="location-check">✓</span>}
                      </button>
                    ))}
                  </section>
                )) : (
                  <p className="location-no-results">{t('location.noResults')}</p>
                )}
              </div>
            </section>
          )}
        </div>

        {!isNativeApp && (
          <a
            className="topbar-download-link"
            href="/booknow.apk"
            download="BookNow.apk"
            aria-label={t('topbar.downloadApp')}
            title={t('topbar.downloadApp')}
          >
            <Icon name="download" size={16} />
            <span>{t('topbar.downloadApp')}</span>
          </a>
        )}

        <button
          className="icon-button saved-places-button"
          aria-label={t('nav.savedPlaces')}
          onClick={onOpenSaved}
        >
          <Icon name="heart" size={19} />
        </button>

        <div className="topbar-control notification-control">
          <button
            className="icon-button notification-button"
            aria-label={t('topbar.notifications')}
            onClick={onOpenNotifications}
          >
            <Icon name="bell" size={19} />
          </button>
        </div>

        <button
          className="topbar-avatar topbar-avatar-button"
          aria-label={isRegistered
            ? t('topbar.openProfile', { name: `${profile.firstName} ${profile.lastName}` })
            : t('account.openProfile')}
          onClick={onOpenProfile}
        >
          {isRegistered && profile.avatar ? (
            <ImageWithFallback className="avatar-image" src={profile.avatar} alt="" />
          ) : isRegistered ? (
            `${profile.firstName[0] || ''}${profile.lastName[0] || ''}`.toUpperCase()
          ) : (
            <Icon name="profile" size={18} />
          )}
        </button>
      </div>
    </header>
  )
}

export default TopBar
