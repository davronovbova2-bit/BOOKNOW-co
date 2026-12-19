import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import ImageWithFallback from './ImageWithFallback.jsx'

function getSafeTarget(value) {
  if (!value) return ''
  if (value.startsWith('/') && !value.startsWith('//')) return value
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

function PaidAdsCarousel({ ads, onBook, onRequestAd }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const safeIndex = activeIndex % Math.max(ads.length, 1)
  const ad = ads[safeIndex]

  useEffect(() => {
    if (ads.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timerId = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % ads.length)
    }, 6500)
    return () => window.clearInterval(timerId)
  }, [ads.length])

  if (!ad) {
    return (
      <article className="featured-story paid-ad-carousel paid-ad-promo">
        <div className="promo-art" aria-hidden="true">
          <span className="promo-orbit promo-orbit-one" />
          <span className="promo-orbit promo-orbit-two" />
          <span className="promo-art-icon"><Icon name="sparkle" size={40} /></span>
          <Icon className="promo-art-pin" name="star" size={17} />
        </div>
        <div className="story-content">
          <span className="story-kicker"><span /> BOOKNOW HAMKORLIGI</span>
          <h2>Biznesingizni ko'proq mijozlarga taniting</h2>
          <p>Bosh sahifa banneri yoki VIP joylashuv uchun ariza yuboring.</p>
          <button className="story-ad-cta" type="button" onClick={onRequestAd}>
            Reklama berish <Icon name="arrowRight" size={16} />
          </button>
        </div>
      </article>
    )
  }

  const targetUrl = getSafeTarget(ad.target_url) || (ad.business_id ? `/booking/${encodeURIComponent(ad.business_id)}` : '')
  function activateAd() {
    if (ad.business_id && (!getSafeTarget(ad.target_url) || targetUrl.startsWith('/booking/'))) {
      onBook(ad.business_id)
    } else if (targetUrl) {
      window.location.assign(targetUrl)
    }
  }

  return (
    <article className="featured-story paid-ad-carousel" aria-roledescription="carousel" aria-label="Reklama bannerlari">
      <ImageWithFallback key={ad.id} className="story-image" src={ad.image_url} alt={ad.title} />
      <div className="story-shade" />
      <div className="story-content" key={ad.id}>
        <span className="story-kicker"><span /> REKLAMA</span>
        <h2>{ad.title}</h2>
        <p>{ad.subtitle}</p>
        {(ad.business_id || targetUrl) && (
          <button className="story-link" type="button" onClick={activateAd}>
            Batafsil <Icon name="arrowRight" size={16} />
          </button>
        )}
        <button className="story-ad-cta" type="button" onClick={onRequestAd}>
          Reklama joylashtirish / ariza berish
          <Icon name="arrowRight" size={16} />
        </button>
      </div>
      {ads.length > 1 && (
        <>
          <span className="story-pagination">
            <span className="story-current">{String(safeIndex + 1).padStart(2, '0')}</span>
              <span className="story-progress"><i style={{ transform: `scaleX(${(safeIndex + 1) / ads.length})` }} /></span>
            <span className="story-total">{String(ads.length).padStart(2, '0')}</span>
          </span>
          <button className="story-control story-previous" type="button" onClick={() => setActiveIndex((activeIndex - 1 + ads.length) % ads.length)} aria-label="Oldingi reklama">
            <Icon name="arrowLeft" size={17} />
          </button>
          <button className="story-control story-next" type="button" onClick={() => setActiveIndex((activeIndex + 1) % ads.length)} aria-label="Keyingi reklama">
            <Icon name="arrowRight" size={17} />
          </button>
        </>
      )}
    </article>
  )
}

export default PaidAdsCarousel
