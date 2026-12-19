import { useRef, useState } from 'react'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { optimizeImage } from '../utils/optimize-image.js'
import Icon from './Icon.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'

const imagePresets = {
  venue: { maxDimension: 1440, maxBytes: 400 * 1024 },
  offer: { maxDimension: 720, maxBytes: 100 * 1024 },
}

function BusinessImageField({
  id,
  image = '',
  kind = 'offer',
  required = false,
  allowRemove = !required,
  onChange,
  onPendingChange,
}) {
  const { t } = useAppSettings()
  const inputRef = useRef(null)
  const [error, setError] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const isVenueImage = kind === 'venue'
  const label = t(isVenueImage ? 'business.venueImage' : 'business.offerImage')

  async function handleFileChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setError('')
    setIsProcessing(true)
    onPendingChange?.(id, true)
    try {
      const optimizedImage = await optimizeImage(file, imagePresets[kind] || imagePresets.offer)
      onChange(optimizedImage)
    } catch (imageError) {
      setError(imageError instanceof Error ? imageError.message : 'imageReadError')
    } finally {
      setIsProcessing(false)
      onPendingChange?.(id, false)
    }
  }

  return (
    <div className={`business-image-field${isVenueImage ? ' business-image-field-venue' : ' business-image-field-offer'}`}>
      {isVenueImage && (
        <div className="business-image-field-heading">
          <span>{label}{required ? ' *' : ''}</span>
          <small>{t('business.venueImageHint')}</small>
        </div>
      )}
      <div className="business-image-control">
        {image && (
          <ImageWithFallback
            className="business-image-preview"
            src={image}
            alt={t('business.imagePreview')}
          />
        )}
        <div className="business-image-actions">
          {!isVenueImage && <span className="business-image-offer-label">{label}</span>}
          <input
            ref={inputRef}
            className="business-image-input"
            type="file"
            accept="image/*"
            aria-label={label}
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="business-image-button"
            aria-label={t(image ? 'business.changeImage' : 'business.chooseImage')}
            disabled={isProcessing}
            onClick={() => inputRef.current?.click()}
          >
            <Icon name="plus" size={14} />
            {isProcessing
              ? t('business.imageProcessing')
              : t(image ? 'business.changeImage' : 'business.chooseImage')}
          </button>
          {image && allowRemove && (
            <button
              type="button"
              className="business-image-remove"
              aria-label={t('business.removeImage')}
              onClick={() => {
                onChange('')
                setError('')
              }}
            >
              {t('business.removeImage')}
            </button>
          )}
          {isVenueImage && !image && !error && (
            <small className="business-image-required-note">{t('business.venueImageRequired')}</small>
          )}
          {error && <small className="business-image-error" role="alert">{t(`business.${error}`)}</small>}
        </div>
      </div>
    </div>
  )
}

export default BusinessImageField
