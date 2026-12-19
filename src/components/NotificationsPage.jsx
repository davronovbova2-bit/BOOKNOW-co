import Icon from './Icon.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'

function NotificationsPage({ onBack }) {
  const { t } = useAppSettings()
  return (
    <section className="notifications-page" aria-labelledby="notifications-title">
      <header className="explore-page-header">
        <button className="explore-back" onClick={onBack} aria-label={t('explore.back')}>
          <Icon name="arrowLeft" size={18} />
        </button>
        <span>{t('notifications.kicker')}</span>
      </header>

      <div className="notifications-empty-state">
        <div className="notifications-empty-icon">
          <Icon name="bell" size={23} />
        </div>
        <p className="eyebrow">{t('notifications.eyebrow')}</p>
        <h1 id="notifications-title">{t('notifications.title')}</h1>
        <p className="notifications-empty-copy">
          {t('notifications.copy')}
        </p>
      </div>
    </section>
  )
}

export default NotificationsPage
