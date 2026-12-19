import { getBookingTemplateForCategory } from './bookingTemplates.js'

export function getBusinessPricingGroups(category, pricing = {}) {
  const { type, template } = getBookingTemplateForCategory(category)
  const groups = []

  if (type === 'appointment' && template.services?.length) {
    groups.push({
      id: 'services',
      titleKey: 'business.pricing.services',
      isPrimary: true,
      items: template.services,
    })
  }
  if (type === 'daily_stay' && template.tiers?.length) {
    groups.push({
      id: 'tiers',
      titleKey: 'business.pricing.tiers',
      isPrimary: true,
      items: template.tiers,
    })
  }
  if (type === 'ticketed_show' && template.ticketTypes?.length) {
    groups.push({
      id: 'ticketTypes',
      titleKey: 'business.pricing.ticketTypes',
      isPrimary: true,
      items: template.ticketTypes,
    })
  }
  if (template.packages?.length) {
    groups.push({
      id: 'packages',
      titleKey: 'business.pricing.packages',
      items: template.packages,
    })
  }
  if (template.addOns?.length) {
    groups.push({
      id: 'addOns',
      titleKey: 'business.pricing.addOns',
      items: template.addOns,
    })
  }

  return groups.map((group) => {
    const knownIds = new Set(group.items.map((item) => item.id))
    const storedItems = Array.isArray(pricing[group.id]) ? pricing[group.id] : []
    const customItems = storedItems
      .filter((item) => !knownIds.has(item.id))
      .map((item) => ({
        ...item,
        labelKey: item.labelKey || '',
      }))
    return { ...group, items: [...group.items, ...customItems] }
  })
}

export function requiresBusinessBasePrice(category) {
  const { type } = getBookingTemplateForCategory(category)
  return type === 'hourly_space' || type === 'table_lounge'
}

function getLegacyPrice(groupId, item, basePrice) {
  if (groupId === 'services' || groupId === 'tiers' || groupId === 'ticketTypes') {
    return basePrice !== '' && basePrice !== undefined && basePrice !== null
      ? String(Math.round(Number(basePrice) * (item.priceFactor || 1)))
      : ''
  }
  return item.priceUzs === undefined ? '' : String(item.priceUzs)
}

export function createBusinessPricingState(category, {
  pricing,
  basePrice,
  isNew = false,
} = {}) {
  return Object.fromEntries(getBusinessPricingGroups(category, pricing).map((group) => {
    const storedGroup = pricing?.[group.id]
    const hasStoredGroup = Array.isArray(storedGroup)
    return [
      group.id,
      group.items.map((item) => {
        const savedItem = storedGroup?.find((entry) => entry.id === item.id)
        const isSavedItem = Boolean(savedItem)
        return {
          id: item.id,
          name: savedItem?.name || item.name || '',
          labelKey: savedItem?.labelKey || item.labelKey || '',
          image: savedItem?.image || '',
          enabled: hasStoredGroup ? Boolean(savedItem?.enabled) : isNew ? false : true,
          priceUzs: isSavedItem
            ? String(savedItem.priceUzs)
            : isNew || hasStoredGroup
              ? ''
              : getLegacyPrice(group.id, item, basePrice),
          ...(group.id === 'services' && {
            durationMinutes: String(savedItem?.durationMinutes ?? item.durationMinutes ?? 30),
          }),
          ...(group.id === 'addOns' && {
            quantity: savedItem?.quantity ?? Boolean(item.quantity),
          }),
        }
      }),
    ]
  }))
}

export function getBusinessPricingErrorKey(category, pricing) {
  for (const group of getBusinessPricingGroups(category, pricing)) {
    const rows = pricing?.[group.id] || []
    const enabledRows = rows.filter((item) => item.enabled)
    if (enabledRows.some((item) => !item.labelKey && !item.name.trim())) {
      return 'business.offerNameRequired'
    }
    if (enabledRows.some((item) => (
      item.priceUzs === ''
      || !Number.isFinite(Number(item.priceUzs))
      || Number(item.priceUzs) < 0
    ))) {
      return 'business.priceRequired'
    }
    if (group.id === 'services' && enabledRows.some((item) => (
      item.durationMinutes === ''
      || !Number.isFinite(Number(item.durationMinutes))
      || Number(item.durationMinutes) < 1
    ))) {
      return 'business.durationRequired'
    }
  }
  return ''
}

export function serializeBusinessPricing(category, pricing) {
  return Object.fromEntries(getBusinessPricingGroups(category, pricing).map((group) => [
    group.id,
    group.items.map((item) => {
      const row = pricing?.[group.id]?.find((entry) => entry.id === item.id)
      const price = Number(row?.priceUzs)
      return {
        id: item.id,
        name: row?.name?.trim() || '',
        labelKey: row?.labelKey || item.labelKey || '',
        image: row?.image || '',
        enabled: Boolean(row?.enabled),
        priceUzs: row?.priceUzs !== '' && Number.isFinite(price) && price >= 0 ? price : '',
        ...(group.id === 'services' && {
          durationMinutes: Number(row?.durationMinutes) || 30,
        }),
        ...(group.id === 'addOns' && {
          quantity: Boolean(row?.quantity),
        }),
      }
    }),
  ]))
}

export function getBusinessStartingPrice(category, pricing, primaryOffers = []) {
  const coreGroup = getBusinessPricingGroups(category, pricing).find((group) => group.isPrimary)
  const prices = coreGroup
    ? (pricing?.[coreGroup.id] || [])
      .filter((item) => item.enabled && Number.isFinite(Number(item.priceUzs)) && item.priceUzs !== '')
      .map((item) => Number(item.priceUzs))
    : primaryOffers
      .filter((item) => item.name?.trim() && item.priceUzs !== '' && Number.isFinite(Number(item.priceUzs)))
      .map((item) => Number(item.priceUzs))
  return prices.length ? Math.min(...prices) : ''
}
