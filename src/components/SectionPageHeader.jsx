import Icon from './Icon.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'

function SectionPageHeader({ eyebrow, title, description, onBack, action, backLabel }) {
  const { t } = useAppSettings()
  return (
    <header className="section-page-header">
      <button className="section-back" onClick={onBack} aria-label={backLabel || t('settings.back')}>
        <Icon name="arrowLeft" size={17} />
      </button>
      <div className="section-page-heading">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="section-page-description">{description}</p>}
      </div>
      {action && <div className="section-page-action">{action}</div>}
    </header>
  )
}

export default SectionPageHeader
