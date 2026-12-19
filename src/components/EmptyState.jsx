import Icon from './Icon.jsx'

function EmptyState({ icon, eyebrow, title, description, actionLabel, onAction }) {
  return (
    <div className="section-empty-state">
      <span className="section-empty-icon"><Icon name={icon} size={22} /></span>
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p className="section-empty-copy">{description}</p>
      {actionLabel && (
        <button className="section-primary-button" onClick={onAction}>
          {actionLabel}<Icon name="arrowRight" size={15} />
        </button>
      )}
    </div>
  )
}

export default EmptyState
