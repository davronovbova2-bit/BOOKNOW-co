import { useEffect, useRef, useState } from 'react'
import { useAppSettings } from '../context/AppSettingsContext.jsx'

const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || ''
let mapsApiPromise
let mapsCallbackId = 0

function loadGoogleMaps() {
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps)
  if (mapsApiPromise) return mapsApiPromise

  mapsApiPromise = new Promise((resolve, reject) => {
    const callbackName = `booknowMapsReady${mapsCallbackId++}`
    const script = document.createElement('script')
    const params = new URLSearchParams({
      key: mapsApiKey,
      callback: callbackName,
      v: 'weekly',
      loading: 'async',
      language: 'uz',
      region: 'UZ',
    })
    window[callbackName] = () => {
      delete window[callbackName]
      resolve(window.google.maps)
    }
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`
    script.async = true
    script.onerror = () => {
      delete window[callbackName]
      mapsApiPromise = null
      reject(new Error('Google Maps JavaScript API could not be loaded.'))
    }
    document.head.appendChild(script)
  })

  return mapsApiPromise
}

function GoogleMapsLocationPicker({ value, onSelect }) {
  const { t } = useAppSettings()
  const mapElementRef = useRef(null)
  const autocompleteElementRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const valueRef = useRef(value)
  const onSelectRef = useRef(onSelect)
  const translateRef = useRef(t)
  const [status, setStatus] = useState(mapsApiKey ? 'loading' : 'missingKey')
  const [manualAddress, setManualAddress] = useState(value?.address || '')
  const [manualLatitude, setManualLatitude] = useState(value?.latitude?.toString() || '')
  const [manualLongitude, setManualLongitude] = useState(value?.longitude?.toString() || '')
  const [manualError, setManualError] = useState('')

  useEffect(() => {
    valueRef.current = value
    onSelectRef.current = onSelect
    translateRef.current = t
  }, [value, onSelect, t])

  useEffect(() => {
    if (!mapsApiKey) return undefined

    let disposed = false
    let autocomplete
    let selectionHandler
    let inputHandler
    const mapElement = mapElementRef.current
    const autocompleteContainer = autocompleteElementRef.current

    async function initialize() {
      try {
        const maps = await loadGoogleMaps()
        const places = await maps.importLibrary('places')
        if (disposed || !mapElement || !autocompleteContainer) return

        const map = new maps.Map(mapElement, {
          center: { lat: 41.2995, lng: 69.2401 },
          zoom: 11,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        })
        mapRef.current = map
        const selectedValue = valueRef.current
        if (selectedValue?.latitude != null && selectedValue?.longitude != null) {
          const position = { lat: selectedValue.latitude, lng: selectedValue.longitude }
          map.setCenter(position)
          map.setZoom(16)
          markerRef.current = new maps.Marker({ map, position })
        }

        autocomplete = new places.PlaceAutocompleteElement({ includedRegionCodes: ['uz'] })
        autocomplete.setAttribute('placeholder', translateRef.current('business.mapsSearchPlaceholder'))
        inputHandler = () => onSelectRef.current(null)
        selectionHandler = async (event) => {
          try {
            const place = event.placePrediction.toPlace()
            await place.fetchFields({
              fields: ['displayName', 'formattedAddress', 'location', 'id'],
            })
            if (!place.location) throw new Error('Google Maps did not return this place’s coordinates.')

            const coordinates = place.location.toJSON()
            const position = { lat: coordinates.lat, lng: coordinates.lng }
            if (markerRef.current) markerRef.current.setMap(null)
            markerRef.current = new maps.Marker({ map, position })
            map.setCenter(position)
            map.setZoom(16)
            onSelectRef.current({
              name: place.displayName || '',
              address: place.formattedAddress || place.displayName || '',
              latitude: coordinates.lat,
              longitude: coordinates.lng,
              placeId: place.id || '',
            })
            setStatus('')
          } catch {
            setStatus('selectionError')
          }
        }
        autocomplete.addEventListener('input', inputHandler)
        autocomplete.addEventListener('gmp-select', selectionHandler)
        autocompleteContainer.replaceChildren(autocomplete)
        setStatus('')
      } catch {
        if (!disposed) setStatus('loadError')
      }
    }

    void initialize()
    return () => {
      disposed = true
      if (autocomplete && inputHandler) autocomplete.removeEventListener('input', inputHandler)
      if (autocomplete && selectionHandler) autocomplete.removeEventListener('gmp-select', selectionHandler)
      if (markerRef.current) markerRef.current.setMap(null)
      markerRef.current = null
      mapRef.current = null
      autocompleteContainer?.replaceChildren()
    }
  }, [])

  useEffect(() => {
    const autocomplete = autocompleteElementRef.current?.firstElementChild
    if (autocomplete) autocomplete.setAttribute('placeholder', t('business.mapsSearchPlaceholder'))
  }, [t])

  useEffect(() => {
    if (!mapRef.current) return
    if (value?.latitude == null || value?.longitude == null) {
      if (markerRef.current) markerRef.current.setMap(null)
      markerRef.current = null
      return
    }
    const position = { lat: value.latitude, lng: value.longitude }
    if (markerRef.current) markerRef.current.setMap(null)
    if (!window.google?.maps) return
    markerRef.current = new window.google.maps.Marker({ map: mapRef.current, position })
    mapRef.current.setCenter(position)
    mapRef.current.setZoom(16)
  }, [value?.latitude, value?.longitude])

  function useCurrentLocation() {
    setManualError('')
    if (!navigator.geolocation) {
      setManualError(t('business.manualLocationUnavailable'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setManualLatitude(String(coords.latitude))
        setManualLongitude(String(coords.longitude))
        onSelectRef.current(null)
      },
      () => setManualError(t('business.manualLocationUnavailable')),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  function saveManualLocation() {
    const address = manualAddress.trim()
    const latitude = Number(manualLatitude)
    const longitude = Number(manualLongitude)
    if (
      !address
      || !manualLatitude.trim()
      || !Number.isFinite(latitude)
      || latitude < -90
      || latitude > 90
      || !manualLongitude.trim()
      || !Number.isFinite(longitude)
      || longitude < -180
      || longitude > 180
    ) {
      setManualError(t('business.manualLocationInvalid'))
      return
    }

    setManualError('')
    onSelectRef.current({
      name: address,
      address,
      latitude,
      longitude,
      placeId: '',
    })
  }

  if (!mapsApiKey) {
    return (
      <div className="business-map-picker">
        <a href="https://console.cloud.google.com/google/maps-apis/credentials" target="_blank" rel="noreferrer">
          {t('business.mapsKeyInstructions')}
        </a>
        <p>{t('business.manualLocationHint')}</p>
        <label className="business-form-field">
          <span>{t('business.manualLocationAddress')}</span>
          <input
            value={manualAddress}
            onChange={(event) => {
              setManualAddress(event.target.value)
              onSelectRef.current(null)
            }}
          />
        </label>
        <div className="business-form-grid">
          <label className="business-form-field">
            <span>{t('business.manualLocationLatitude')}</span>
            <input
              type="number"
              min="-90"
              max="90"
              step="any"
              value={manualLatitude}
              onChange={(event) => {
                setManualLatitude(event.target.value)
                onSelectRef.current(null)
              }}
            />
          </label>
          <label className="business-form-field">
            <span>{t('business.manualLocationLongitude')}</span>
            <input
              type="number"
              min="-180"
              max="180"
              step="any"
              value={manualLongitude}
              onChange={(event) => {
                setManualLongitude(event.target.value)
                onSelectRef.current(null)
              }}
            />
          </label>
        </div>
        <button className="business-secondary-button" type="button" onClick={useCurrentLocation}>
          {t('business.manualLocationUseCurrent')}
        </button>
        <button className="business-secondary-button" type="button" onClick={saveManualLocation}>
          {t('business.manualLocationSave')}
        </button>
        {manualError && <p className="business-form-error" role="alert">{manualError}</p>}
        {value && (
          <div className="business-location-selected" role="status">
            <strong>{value.name}</strong>
            <span>{value.address}</span>
            <small>{value.latitude.toFixed(5)}, {value.longitude.toFixed(5)}</small>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="business-map-picker">
      <div className="business-map-search" ref={autocompleteElementRef} />
      {status && <p className={status.includes('Error') || status === 'missingKey' ? 'business-form-error' : 'business-map-status'} role={status.includes('Error') ? 'alert' : 'status'}>{t(`business.maps.${status}`)}</p>}
      <div className="business-map-preview" ref={mapElementRef} role="img" aria-label={t('business.mapsPreview')} />
      {value && (
        <div className="business-location-selected" role="status">
          <strong>{value.name}</strong>
          <span>{value.address}</span>
          <small>{value.latitude.toFixed(5)}, {value.longitude.toFixed(5)}</small>
        </div>
      )}
    </div>
  )
}

export default GoogleMapsLocationPicker
