import Icon from './Icon.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'

function CategorySection({ categories, activeCategory, isLoading, onSelect, onOpenExplore }) {
  const { t } = useAppSettings()
  return (
    <section className="category-section" id="explore">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{t('category.eyebrow')}</p>
          <h2>{t('category.heading')}</h2>
        </div>
        <button className="text-button" onClick={onOpenExplore}>
          {t('category.all')} <Icon name="arrowRight" size={16} />
        </button>
      </div>
      <div className="category-grid">
        {categories.map((category) => (
          <button
            className={`category-card${activeCategory === category.name ? ' selected' : ''}`}
            key={category.name}
            onClick={() => onSelect(activeCategory === category.name ? 'All' : category.name)}
            aria-pressed={activeCategory === category.name}
          >
            <ImageWithFallback src={category.image} alt="" />
            <span className="category-overlay" />
            <span className="category-icon"><Icon name={category.icon} size={17} /></span>
            <span className="category-name">{t(`categoryName.${category.name}`)}</span>
            <span className="category-count">
              {isLoading
                ? t('category.loading')
                : category.count > 0
                  ? t('category.places', { count: category.count })
                  : t('category.comingSoon')}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

export default CategorySection
