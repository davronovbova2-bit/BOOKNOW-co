import { supabase } from './supabase.js'

function decodeImageDataUrl(dataUrl) {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/)
  if (!match) throw new Error('Rasm formati yaroqsiz. JPEG, PNG yoki WebP tanlang.')

  const [, contentType, encoded] = match
  const binary = window.atob(encoded)
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  const extension = contentType.split('/')[1].replace('jpeg', 'jpg')
  return {
    blob: new Blob([bytes], { type: contentType }),
    contentType,
    extension,
  }
}

async function uploadImage(image, ownerId, businessId, uploadedPaths) {
  if (typeof image !== 'string' || !image.startsWith('data:')) return image || ''
  if (!supabase) throw new Error('Supabase sozlanmagan.')

  const { blob, contentType, extension } = decodeImageDataUrl(image)
  const imageId = window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  const path = `${ownerId}/${businessId}/${imageId}.${extension}`
  const { error } = await supabase.storage
    .from('business-images')
    .upload(path, blob, {
      cacheControl: '31536000',
      contentType,
      upsert: false,
    })
  if (error) throw error
  uploadedPaths.push(path)

  return supabase.storage.from('business-images').getPublicUrl(path).data.publicUrl
}

async function uploadNestedImages(value, ownerId, businessId, uploadedPaths) {
  if (Array.isArray(value)) {
    const items = await Promise.allSettled(
      value.map((item) => uploadNestedImages(item, ownerId, businessId, uploadedPaths)),
    )
    const failedItem = items.find((item) => item.status === 'rejected')
    if (failedItem) throw failedItem.reason
    return items.map((item) => item.value)
  }
  if (!value || typeof value !== 'object') return value

  const entries = await Promise.allSettled(Object.entries(value).map(async ([key, item]) => [
    key,
    key === 'image' && typeof item === 'string'
      ? await uploadImage(item, ownerId, businessId, uploadedPaths)
      : await uploadNestedImages(item, ownerId, businessId, uploadedPaths),
  ]))
  const failedEntry = entries.find((entry) => entry.status === 'rejected')
  if (failedEntry) throw failedEntry.reason
  return Object.fromEntries(entries.map((entry) => entry.value))
}

export async function uploadBusinessImages(business, ownerId, businessId) {
  const uploadedPaths = []
  try {
    const { image, ...businessData } = business
    const savedBusiness = {
      ...await uploadNestedImages(businessData, ownerId, businessId, uploadedPaths),
      image: await uploadImage(image, ownerId, businessId, uploadedPaths),
    }
    return { business: savedBusiness, uploadedPaths }
  } catch (error) {
    if (uploadedPaths.length) {
      const { error: cleanupError } = await supabase.storage
        .from('business-images')
        .remove(uploadedPaths)
      if (cleanupError) {
        throw new Error(`${error instanceof Error ? error.message : 'Rasmni yuklab boʻlmadi.'} Cleanup ham muvaffaqiyatsiz tugadi.`)
      }
    }
    throw error
  }
}

export async function removeUploadedBusinessImages(paths) {
  if (!paths.length || !supabase) return
  const { error } = await supabase.storage.from('business-images').remove(paths)
  if (error) throw error
}

export function getBusinessImagePaths(business, ownerId, businessId) {
  const paths = new Set()
  const marker = '/storage/v1/object/public/business-images/'
  const expectedFolder = `${ownerId}/${businessId}/`

  function collect(value) {
    if (Array.isArray(value)) {
      value.forEach(collect)
      return
    }
    if (value && typeof value === 'object') {
      Object.values(value).forEach(collect)
      return
    }
    if (typeof value !== 'string') return

    try {
      const { pathname } = new URL(value)
      const markerIndex = pathname.indexOf(marker)
      if (markerIndex < 0) return
      const path = decodeURIComponent(pathname.slice(markerIndex + marker.length))
      if (path.startsWith(expectedFolder)) paths.add(path)
    } catch {
      return
    }
  }

  collect(business)
  return [...paths]
}
