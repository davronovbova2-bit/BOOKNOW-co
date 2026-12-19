function BookNowLogo({ variant = 'sidebar' }) {
  return (
    <span className={`booknow-logo booknow-logo-${variant}`}>
      <span className="booknow-logo-symbol" aria-hidden="true">
        <i />
        <b />
        <span />
      </span>
      <span className="booknow-logo-wordmark">book<span>now</span></span>
    </span>
  )
}

export default BookNowLogo
