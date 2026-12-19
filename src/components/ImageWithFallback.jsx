function ImageWithFallback({
  src,
  fallback = '/images/image-placeholder.svg',
  onError,
  ...props
}) {
  function handleError(event) {
    onError?.(event)
    if (event.currentTarget.getAttribute('src') !== fallback) {
      event.currentTarget.src = fallback
    }
  }

  return <img {...props} src={src || fallback} onError={handleError} />
}

export default ImageWithFallback
