import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon.jsx'

const slides = [
  {
    title: "O'zingizga qulay joyni toping",
    description: "Stadion, choyxona, restoran, kompyuter klubi va boshqa maskanlarni bir joyda ko'ring va taqqoslang.",
    icon: 'pin',
    accentIcon: 'search',
  },
  {
    title: 'Navbat kutmasdan oldindan band qiling',
    description: "Bo'sh vaqtlarni real vaqtda ko'ring, o'zingizga mos soatni tanlang va bir necha soniyada joyni band qiling.",
    icon: 'calendar',
    accentIcon: 'check',
  },
  {
    title: 'Jonli muloqot va Biznes boshqaruvi',
    description: "Joy egasi bilan chatda bog'laning yoki o'z joyingizni ilovaga qo'shib mijozlarni onlayn qabul qiling.",
    icon: 'messages',
    accentIcon: 'briefcase',
  },
]

function OnboardingTutorial({ onComplete }) {
  const [activeSlide, setActiveSlide] = useState(0)
  const skipButtonRef = useRef(null)
  const currentSlide = slides[activeSlide]
  const isLastSlide = activeSlide === slides.length - 1

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    skipButtonRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') onComplete()
      if (event.key === 'ArrowRight') {
        setActiveSlide((current) => Math.min(current + 1, slides.length - 1))
      }
      if (event.key === 'ArrowLeft') {
        setActiveSlide((current) => Math.max(current - 1, 0))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onComplete])

  return createPortal(
    <div className="tutorial-overlay">
      <section
        className="tutorial-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-title"
        aria-describedby="tutorial-description"
      >
        <div className="tutorial-topbar">
          <span className="tutorial-brand">BOOKNOW <i /> {activeSlide + 1} / {slides.length}</span>
          <button ref={skipButtonRef} className="tutorial-skip" type="button" onClick={onComplete}>
            O'tkazib yuborish
            <Icon name="close" size={15} />
          </button>
        </div>

        <div className={`tutorial-art tutorial-art-${activeSlide + 1}`} aria-hidden="true">
          <span className="tutorial-art-orbit tutorial-art-orbit-one" />
          <span className="tutorial-art-orbit tutorial-art-orbit-two" />
          <span className="tutorial-art-line tutorial-art-line-one" />
          <span className="tutorial-art-line tutorial-art-line-two" />
          <span className="tutorial-art-icon">
            <Icon name={currentSlide.icon} size={46} />
          </span>
          <span className="tutorial-art-accent tutorial-art-accent-one">
            <Icon name={currentSlide.accentIcon} size={19} />
          </span>
          <span className="tutorial-art-accent tutorial-art-accent-two">
            <Icon name={activeSlide === 2 ? 'sparkle' : activeSlide === 1 ? 'clock' : 'star'} size={15} />
          </span>
        </div>

        <div className="tutorial-copy" key={activeSlide}>
          <p className="tutorial-eyebrow">BOOKNOW QO'LLANMASI</p>
          <h1 id="tutorial-title">{currentSlide.title}</h1>
          <p id="tutorial-description">{currentSlide.description}</p>
        </div>

        <div className="tutorial-dots" aria-label="Qo'llanma sahifalari">
          {slides.map((slide, index) => (
            <button
              key={slide.title}
              className={index === activeSlide ? 'tutorial-dot active' : 'tutorial-dot'}
              type="button"
              aria-label={`${index + 1}-sahifa`}
              aria-current={index === activeSlide ? 'step' : undefined}
              onClick={() => setActiveSlide(index)}
            />
          ))}
        </div>

        <div className="tutorial-actions">
          {activeSlide > 0 ? (
            <button className="tutorial-back" type="button" onClick={() => setActiveSlide((current) => current - 1)}>
              <Icon name="arrowLeft" size={17} />
              Orqaga
            </button>
          ) : <span />}
          <button
            className="tutorial-next"
            type="button"
            onClick={() => (isLastSlide ? onComplete() : setActiveSlide((current) => current + 1))}
          >
            {isLastSlide ? 'Boshlash' : 'Keyingisi'}
            {!isLastSlide && <Icon name="arrowRight" size={17} />}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  )
}

export default OnboardingTutorial
