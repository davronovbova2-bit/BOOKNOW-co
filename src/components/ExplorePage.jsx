import { useState } from 'react'
import Icon from './Icon.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'

const filters = ['all', 'today', 'outdoor', 'topRated']

function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ʻʼ‘’`]/g, "'")
    .toLocaleLowerCase()
}

function getGoogleMapsUrl(place, location, layer) {
  const hasCoordinates = Number.isFinite(place.latitude)
    && Number.isFinite(place.longitude)
    && (place.latitude !== 0 || place.longitude !== 0)
  const query = new URLSearchParams({
    q: hasCoordinates
      ? `${place.latitude},${place.longitude}`
      : place.address || location,
    output: 'embed',
    t: layer === 'satellite' ? 'k' : 'm',
  })

  return `https://www.google.com/maps?${query.toString()}`
}

function getGoogleMapsDirectionsUrl(origin, destination, travelMode) {
  const query = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode: travelMode,
  })

  return `https://www.google.com/maps/dir/?${query.toString()}`
}

function getGoogleMapsDirectionsEmbedUrl(apiKey, origin, destination, travelMode) {
  const query = new URLSearchParams({
    key: apiKey,
    origin,
    destination,
    mode: travelMode,
  })

  return `https://www.google.com/maps/embed/v1/directions?${query.toString()}`
}

function ExplorePage({
  categories,
  selectedCategory,
  location,
  businesses = [],
  isLoading = false,
  loadError = false,
  loadErrorMessage = '',
  vipBusinessIds = [],
  onSelectCategory,
  onBook,
  onCreateBusiness,
  onBack,
}) {
  const { t } = useAppSettings()
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('q') || '')
  const [activeFilter, setActiveFilter] = useState('all')
  const [view, setView] = useState('list')
  const [mapLayer, setMapLayer] = useState('streets')
  const [routeMode, setRouteMode] = useState(false)
  const [routeDestination, setRouteDestination] = useState('')
  const [travelMode, setTravelMode] = useState('driving')
  const [savedPlaceIds, setSavedPlaceIds] = useState([])
  const activeCategory = categories.find((category) => category.name === selectedCategory)
  const isAllCategories = selectedCategory === 'All'
  const activeResultsLabel = isAllCategories
    ? t('explore.allPlacesLabel')
    : t(`categoryName.${selectedCategory}`)
  const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  const directionsUrl = routeDestination.trim()
    ? getGoogleMapsDirectionsUrl(location, routeDestination.trim(), travelMode)
    : ''
  const directionsEmbedUrl = googleMapsApiKey && routeDestination.trim()
    ? getGoogleMapsDirectionsEmbedUrl(googleMapsApiKey, location, routeDestination.trim(), travelMode)
    : ''

  const listedBusinesses = businesses.filter((business) => (
    business.isActive !== false && business.businessListing !== false
  ))
  const activeCategoryBusinessCount = activeCategory
    ? listedBusinesses.filter((business) => business.category === activeCategory.name).length
    : 0
  const categoriesToSearch = isAllCategories
    ? categories
    : activeCategory
      ? [activeCategory]
      : []
  const places = listedBusinesses.filter((business) => (
    categoriesToSearch.some((category) => category.name === business.category)
  ))
  const searchTerms = normalizeSearchText(search).trim().split(/\s+/).filter(Boolean)
  const visiblePlaces = places.filter((place) => {
    const searchableText = normalizeSearchText([
      place.name,
      place.category,
      place.address,
      place.description,
      place.phone,
    ].filter(Boolean).join(' '))
    const matchesSearch = searchTerms.every((term) => searchableText.includes(term))
    const matchesFilter = activeFilter === 'today'
      ? place.today
      : activeFilter === 'outdoor'
        ? place.outdoor
        : activeFilter === 'topRated'
          ? place.rating >= 4.8
          : true

    return matchesSearch && matchesFilter
  }).sort((first, second) => (
    Number(Boolean(second.is_featured || vipBusinessIds.includes(second.id)))
    - Number(Boolean(first.is_featured || vipBusinessIds.includes(first.id)))
  ))

  function backToCategories() {
    setSearch('')
    const params = new URLSearchParams(window.location.search)
    params.delete('q')
    params.set('category', 'All')
    window.history.replaceState({}, '', `/explore?${params.toString()}`)
    if (!isAllCategories) onSelectCategory('All')
  }

  function toggleSaved(placeId) {
    setSavedPlaceIds((current) => current.includes(placeId)
      ? current.filter((savedId) => savedId !== placeId)
      : [...current, placeId])
  }

  function renderPlaceCard(place) {
    const isSaved = savedPlaceIds.includes(place.id)

    return (
      <article className="search-place-card" key={place.id}>
        <a
          className="search-place-link"
          href={`/booking/${encodeURIComponent(place.id)}`}
          onClick={(event) => {
            event.preventDefault()
            onBook(place.id)
          }}
        >
          <div className="search-place-image-wrap">
            <ImageWithFallback src={place.image} alt="" className="search-place-image" />
            <span className="search-place-image-rating"><Icon name="star" size={12} /> {place.rating.toFixed(1)}</span>
            <span className="search-place-price search-place-price-badge">
              {place.price.toLocaleString('ru-RU')} {t('explore.currency')} / {t(`explore.unit.${place.unit}`)}
            </span>
            {place.isVerified && (
              <span className="search-place-verified-badge" aria-label="Tasdiqlangan biznes">
                <Icon name="check" size={14} />
              </span>
            )}
          </div>
          <div className="search-place-details">
            <div className="search-place-title-row">
              <h2>{place.name}</h2>
            </div>
            <p className="search-place-meta">
              <span>{t(`categoryName.${place.category}`)}</span>
              <span>{t('explore.distance', { distance: place.distance.toFixed(1) })}</span>
              {place.address && <span>{place.address}</span>}
              {(place.is_featured || vipBusinessIds.includes(place.id)) && <span className="search-place-vip">VIP</span>}
              {place.outdoor && <span>{t('explore.filter.outdoor')}</span>}
            </p>
          </div>
        </a>
        <button
          className={isSaved ? 'search-place-save saved' : 'search-place-save'}
          onClick={() => toggleSaved(place.id)}
          aria-label={isSaved ? t('explore.removeSaved', { name: place.name }) : t('explore.save', { name: place.name })}
          aria-pressed={isSaved}
        >
          <Icon name="heart" size={18} />
        </button>
      </article>
    )
  }

  if (!activeCategory && !(isAllCategories && search.trim())) {
    return (
      <section className="explore-page" aria-labelledby="explore-title">
        <header className="explore-page-header">
          <button className="explore-back" onClick={onBack} aria-label={t('explore.back')}>
            <Icon name="arrowLeft" size={18} />
          </button>
          <span>{t('explore.kicker')}</span>
        </header>
        <div className="explore-intro">
          <h1 id="explore-title">{t('explore.title')}</h1>
          <p>{t('explore.count', { count: categories.length })}</p>
        </div>
        {loadError && listedBusinesses.length === 0 && (
          <p className="business-form-error" role="alert">
            {loadErrorMessage || t('business.loadError')}
          </p>
        )}
        <div className="explore-category-grid">
          {categories.map((category) => (
            <button
              className="explore-category-card"
              key={category.name}
              onClick={() => onSelectCategory(category.name)}
              aria-label={t('explore.openCategory', {
                category: t(`categoryName.${category.name}`),
              })}
            >
              <ImageWithFallback src={category.image} alt="" />
              <span className="explore-category-shade" />
              <span className="explore-category-icon"><Icon name={category.icon} size={17} /></span>
              <span className="explore-category-name">{t(`categoryName.${category.name}`)}</span>
              <span className="explore-category-count">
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

  if (isLoading) {
    return (
      <div className="business-skeleton" role="status" aria-label="Joylar yuklanmoqda">
        <span className="business-skeleton-heading" />
        <div className="business-skeleton-cards">
          <span />
          <span />
          <span />
        </div>
      </div>
    )
  }

  if (loadError && listedBusinesses.length === 0) {
    return <p className="business-form-error" role="alert">
      {loadErrorMessage || t('business.loadError')}
    </p>
  }

  if (!isAllCategories && activeCategory && activeCategoryBusinessCount === 0) {
    return (
      <section className="explore-page" aria-labelledby="explore-title">
        <header className="explore-page-header">
          <button className="explore-back" onClick={backToCategories} aria-label={t('explore.backCategories')}>
            <Icon name="arrowLeft" size={18} />
          </button>
          <span>{t('explore.kicker')}</span>
        </header>
        <div className="explore-category-empty">
          <span className="explore-category-empty-icon"><Icon name={activeCategory.icon} size={25} /></span>
          <p className="eyebrow">{t('category.empty.eyebrow')}</p>
          <h1 id="explore-title">{t('category.empty.title')}</h1>
          <p className="explore-category-empty-copy">{t('category.empty.description')}</p>
          <div className="explore-category-empty-actions">
            <button className="section-primary-button" onClick={onCreateBusiness}>
              {t('category.empty.add')} <Icon name="arrowRight" size={15} />
            </button>
            <button className="explore-empty-secondary" onClick={() => onSelectCategory('All')}>
              {t('category.empty.explore')}
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="explore-page explore-results-page" aria-labelledby="explore-title">
      <header className="explore-page-header">
        <button
          className="explore-back"
          onClick={backToCategories}
          aria-label={t('explore.backCategories')}
        >
          <Icon name="arrowLeft" size={18} />
        </button>
        <span>{t('explore.searchResults')}</span>
      </header>

      <label className="explore-search">
        <Icon name="search" size={18} />
        <input
          type="search"
          value={search}
          onChange={(event) => {
            const value = event.target.value
            setSearch(value)
            const params = new URLSearchParams(window.location.search)
            if (value.trim()) params.set('q', value.trim())
            else params.delete('q')
            window.history.replaceState({}, '', `/explore?${params.toString()}`)
          }}
          placeholder={t('explore.searchPlaceholder', {
            category: isAllCategories ? t('explore.allPlacesLabel') : t(`categoryName.${selectedCategory}`),
            location,
          })}
          aria-label={t('explore.searchLabel')}
        />
      </label>

      <div className="explore-results-toolbar">
        <div className="explore-filters" role="group" aria-label={t('explore.filters')}>
          {filters.map((filter) => (
            <button
              className={activeFilter === filter ? 'explore-filter active' : 'explore-filter'}
              key={filter}
              onClick={() => setActiveFilter((current) => (
                current === filter ? 'all' : filter
              ))}
              aria-pressed={activeFilter === filter}
            >
              {t(`explore.filter.${filter}`)}
            </button>
          ))}
        </div>
        <div className="explore-view-toggle" role="group" aria-label={t('explore.view')}>
          <button
            className={view === 'list' ? 'active' : ''}
            onClick={() => setView('list')}
            aria-label={t('explore.listView')}
            aria-pressed={view === 'list'}
          >
            <Icon name="explore" size={16} />
          </button>
          <button
            className={view === 'map' ? 'active' : ''}
            onClick={() => setView('map')}
            aria-label={t('explore.mapView')}
            aria-pressed={view === 'map'}
          >
            <Icon name="pin" size={16} />
          </button>
        </div>
      </div>

      <div className="explore-results-heading">
        <div>
          <h1 id="explore-title">
            {isAllCategories
              ? visiblePlaces.length === 1
                ? t('explore.allResultCount.one')
                : t('explore.allResultCount', { count: visiblePlaces.length })
              : t('explore.resultCount', {
                  count: visiblePlaces.length,
                  category: t(`categoryName.${selectedCategory}`),
                })}
          </h1>
          <p>{t('explore.locationLine', { location })}</p>
        </div>
        <span>{t('explore.recommended')}</span>
      </div>

      {view === 'list' ? (
        <div className="search-place-list">
          {visiblePlaces.length ? visiblePlaces.map(renderPlaceCard) : (
            <div className="explore-no-results">{t('explore.noResults')}</div>
          )}
        </div>
      ) : visiblePlaces.length ? (
        <div className="explore-map-view">
          <div className={routeMode ? 'google-map-panel route-active' : 'google-map-panel'}>
            <div className="google-map-controls">
              <span><Icon name="pin" size={14} /> {visiblePlaces[0].address || visiblePlaces[0].name}</span>
              <div className="google-map-layer-switch" role="group" aria-label={t('explore.mapLayer')}>
                <button
                  className={routeMode ? 'active' : ''}
                  onClick={() => setRouteMode((current) => !current)}
                  aria-pressed={routeMode}
                >
                  {t('explore.mapRoute')}
                </button>
                <button
                  className={mapLayer === 'streets' ? 'active' : ''}
                  onClick={() => {
                    setMapLayer('streets')
                    setRouteMode(false)
                  }}
                  aria-pressed={mapLayer === 'streets'}
                >
                  {t('explore.mapStreets')}
                </button>
                <button
                  className={mapLayer === 'satellite' ? 'active' : ''}
                  onClick={() => {
                    setMapLayer('satellite')
                    setRouteMode(false)
                  }}
                  aria-pressed={mapLayer === 'satellite'}
                >
                  {t('explore.mapSatellite')}
                </button>
              </div>
            </div>
            {routeMode && (
              <form className="explore-route-form" onSubmit={(event) => event.preventDefault()}>
                <label>
                  <span>{t('explore.routeOrigin')}</span>
                  <input value={location} readOnly />
                </label>
                <label>
                  <span>{t('explore.routeDestination')}</span>
                  <input
                    value={routeDestination}
                    onChange={(event) => setRouteDestination(event.target.value)}
                    placeholder={t('explore.routeDestinationPlaceholder')}
                    required
                  />
                </label>
                <label>
                  <span>{t('explore.travelMode')}</span>
                  <select value={travelMode} onChange={(event) => setTravelMode(event.target.value)}>
                    <option value="driving">{t('explore.travelMode.driving')}</option>
                    <option value="walking">{t('explore.travelMode.walking')}</option>
                    <option value="transit">{t('explore.travelMode.transit')}</option>
                    <option value="bicycling">{t('explore.travelMode.bicycling')}</option>
                  </select>
                </label>
                {!googleMapsApiKey && (
                  <p className="explore-route-note">{t('explore.routeApiKeyNote')}</p>
                )}
                {directionsUrl && (
                  <a
                    className="explore-route-submit"
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t('explore.showRoute')} <Icon name="arrowRight" size={15} />
                  </a>
                )}
              </form>
            )}
            <iframe
              key={`${routeMode ? 'route' : visiblePlaces[0].id}-${mapLayer}-${routeDestination}-${travelMode}`}
              className={routeMode ? 'google-map-frame route-frame' : 'google-map-frame'}
              src={directionsEmbedUrl || getGoogleMapsUrl(visiblePlaces[0], location, mapLayer)}
              title={routeMode && directionsEmbedUrl
                ? t('explore.routeMapTitle', { destination: routeDestination })
                : t('explore.googleMapTitle', {
                  category: activeResultsLabel,
                  location: visiblePlaces[0].address || visiblePlaces[0].name,
                })}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
          <div className="explore-map-results">
            <div className="explore-map-results-heading">
              <div>
                <p className="eyebrow">{t('explore.mapResults')}</p>
                <h2>{activeResultsLabel}</h2>
              </div>
              <button onClick={() => setView('list')} aria-label={t('explore.listView')}>
                <Icon name="explore" size={16} />
              </button>
            </div>
            <div className="search-place-list">{visiblePlaces.map(renderPlaceCard)}</div>
          </div>
        </div>
      ) : (
        <div className="explore-no-results">{t('explore.noResults')}</div>
      )}
    </section>
  )
}

export default ExplorePage
