import Icon from './Icon.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'

function HotelCard({ place, isSaved, onToggleSaved }) {
  return (
    <article className="place-card">
      <div className="place-image-wrap">
        <ImageWithFallback src={place.image} alt={place.name} className="place-image" />
        <span className="place-category">{place.category}</span>
        <button
          className={isSaved ? 'save-button saved' : 'save-button'}
          onClick={onToggleSaved}
          aria-label={isSaved ? `Remove ${place.name} from saved places` : `Save ${place.name}`}
          aria-pressed={isSaved}
        >
          <Icon name="heart" size={18} />
        </button>
      </div>
      <div className="place-details">
        <div className="place-title-row">
          <h3>{place.name}</h3>
          <span className="place-rating"><Icon name="star" size={13} /> {place.rating}</span>
        </div>
        <p className="place-location"><Icon name="pin" size={14} /> {place.location}</p>
        <div className="place-footer">
          <span>{place.description}</span>
          <span className="place-price">{place.price}</span>
        </div>
      </div>
    </article>
  )
}

export default HotelCard
