function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('imageReadError'))
    }
    reader.onerror = () => reject(new Error('imageReadError'))
    reader.readAsDataURL(file)
  })
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('imageReadError'))
    image.src = source
  })
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('imageReadError'))
    }, 'image/jpeg', quality)
  })
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('imageReadError'))
    }
    reader.onerror = () => reject(new Error('imageReadError'))
    reader.readAsDataURL(blob)
  })
}

export async function optimizeImage(file, { maxDimension, maxBytes }) {
  if (!file.type.startsWith('image/')) throw new Error('imageTypeError')
  if (file.size > 20 * 1024 * 1024) throw new Error('imageInputSizeError')

  const image = await loadImage(await readAsDataUrl(file))
  if (!image.naturalWidth || !image.naturalHeight) throw new Error('imageReadError')
  const initialScale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
  let scale = initialScale
  let quality = 0.84
  const canvas = document.createElement('canvas')

  try {
    for (let attempt = 0; attempt < 16; attempt += 1) {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('imageReadError')

      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      const blob = await canvasToBlob(canvas, quality)
      if (blob.size <= maxBytes) return await blobToDataUrl(blob)

      if (quality > 0.58) quality = Math.max(0.58, quality - 0.08)
      else {
        scale *= 0.82
        quality = 0.82
      }

      if (Math.min(canvas.width, canvas.height) < 240) break
    }
  } finally {
    canvas.width = 0
    canvas.height = 0
  }

  throw new Error('imageSizeError')
}
