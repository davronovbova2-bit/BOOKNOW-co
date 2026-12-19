import { useEffect, useState } from 'react'
import { getBookingTemplateForCategory } from '../data/bookingTemplates.js'
import Icon from './Icon.jsx'
import { useAppSettings } from '../context/AppSettingsContext.jsx'
import { useBusinesses } from '../context/BusinessContext.js'
import { useAuth } from '../context/AuthContext.js'
import { getBusinessConfigurationSummary } from '../data/business-categories.js'
import { supabase } from '../lib/supabase.js'
import ImageWithFallback from './ImageWithFallback.jsx'
import PublicProfileCard from './PublicProfileCard.jsx'
import {
  formatUzbekPhoneInput,
  normalizeUzbekMobilePhone,
  UZBEK_MOBILE_PHONE_ERROR,
} from '../utils/uzbek-mobile-phone.js'

function getDateString(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getBusinessTimeSlots(slots, venue, type) {
  if (!venue?.businessListing || type === 'ticketed_show') return slots
  const opensAt = venue.openTime
  const closesAt = venue.closeTime
  if (!opensAt || !closesAt) return slots
  return slots.filter((slot) => slot >= opensAt && slot < closesAt)
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00`)
  date.setDate(date.getDate() + days)
  return getDateString(date)
}

function getDayCount(startDate, endDate) {
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  return Math.max(1, Math.round((end - start) / 86400000))
}

function getPricedBusinessItems(items, pricing) {
  if (!Array.isArray(pricing)) return items
  const pricesById = new Map(pricing.map((item) => [item.id, item]))
  const savedItems = items.flatMap((item) => {
    const savedPrice = pricesById.get(item.id)
    if (!savedPrice?.enabled) return []
    return [{
      ...item,
      ...savedPrice,
      name: savedPrice.name?.trim() || item.name || '',
      priceUzs: Number(savedPrice.priceUzs),
      durationMinutes: savedPrice.durationMinutes ?? item.durationMinutes,
      quantity: savedPrice.quantity ?? item.quantity,
    }]
  })
  const builtInIds = new Set(items.map((item) => item.id))
  const customItems = pricing
    .filter((item) => item.enabled && !builtInIds.has(item.id))
    .map((item) => ({
      ...item,
      name: item.name.trim(),
      priceUzs: Number(item.priceUzs),
    }))
  return [...savedItems, ...customItems]
}

function getBusinessTemplate(category, baseTemplate, venue) {
  if (!venue?.businessListing) return baseTemplate
  const configuration = venue.configuration || {}
  const templateWithOwnerPrices = {
    ...baseTemplate,
    services: getPricedBusinessItems(baseTemplate.services || [], venue.pricing?.services),
    tiers: getPricedBusinessItems(baseTemplate.tiers || [], venue.pricing?.tiers),
    ticketTypes: getPricedBusinessItems(baseTemplate.ticketTypes || [], venue.pricing?.ticketTypes),
    packages: getPricedBusinessItems(baseTemplate.packages || [], venue.pricing?.packages),
    addOns: getPricedBusinessItems(baseTemplate.addOns || [], venue.pricing?.addOns),
  }
  if (category === 'Cafes' && venue.primaryOffers?.length) {
    return {
      ...templateWithOwnerPrices,
      menuItems: venue.primaryOffers.map((offer) => ({
        ...offer,
        categoryKey: 'business.mainMenuCategory',
        sizeOptions: [],
        modifiers: [],
      })),
    }
  }
  const partyMax = Math.max(
    templateWithOwnerPrices.partyRange?.min || 1,
    Number(configuration.capacity || configuration.partyCapacity) || templateWithOwnerPrices.partyRange?.max || 20,
  )
  const templateWithCapacity = templateWithOwnerPrices.partyRange
    ? { ...templateWithOwnerPrices, partyRange: { ...templateWithOwnerPrices.partyRange, max: partyMax } }
    : templateWithOwnerPrices
  const configuredUnits = {
    'Football Fields': ['fieldCount', 'Field'],
    'Tennis Courts': ['courtCount', 'Court'],
    'Swimming Pools': ['poolCount', 'Pool'],
    'Conference Rooms': ['roomCount', 'Room'],
    'Auto Services': ['serviceBays', 'Service bay'],
  }[category]
  if (!configuredUnits) {
    if (category === 'Gaming Rooms') {
      const units = [
        ...Array.from({ length: Number(configuration.pcCount) || 0 }, (_, index) => ({ id: `pc-${index + 1}`, name: `PC ${index + 1}` })),
        ...Array.from({ length: Number(configuration.consoleCount) || 0 }, (_, index) => ({ id: `console-${index + 1}`, name: `Console ${index + 1}` })),
      ]
      return { ...templateWithCapacity, subUnits: units.length ? units : templateWithCapacity.subUnits }
    }
    return templateWithCapacity
  }

  const [countField, label] = configuredUnits
  const count = Math.max(1, Math.min(60, Number(configuration[countField]) || 1))
  return {
    ...templateWithCapacity,
    subUnits: Array.from({ length: count }, (_, index) => ({
      id: `${countField}-${index + 1}`,
      name: `${label} ${index + 1}`,
    })),
  }
}

function BookingPage({ venue, location, onBack, onChat, onViewBookings }) {
  const { t, settings } = useAppSettings()
  const { createBooking } = useBusinesses()
  const { user } = useAuth()
  const category = venue?.category || ''
  const { type, template: baseTemplate, party } = getBookingTemplateForCategory(category)
  const template = getBusinessTemplate(category, baseTemplate, venue)
  const [today] = useState(() => getDateString(new Date()))
  const dateSlots = getBusinessTimeSlots(template.timeSlots || template.showTimes || [], venue, type)
  const dateSlotsKey = dateSlots.join('|')
  const partyRange = template.partyRange
  const initialTableSize = template.tableSizes?.[0]
  const [selectedDate, setSelectedDate] = useState(today)
  const [selectedTime, setSelectedTime] = useState(dateSlots[0] || '09:00')
  const [slotQueryResult, setSlotQueryResult] = useState({ key: '', bookedSlots: [], error: '' })
  const [selectedUnit, setSelectedUnit] = useState(template.subUnits?.[0]?.id || '')
  const [duration, setDuration] = useState(template.durationOptions?.[0] || 1)
  const [selectedAddOns, setSelectedAddOns] = useState([])
  const [addOnQuantities, setAddOnQuantities] = useState({})
  const [selectedSpecialist, setSelectedSpecialist] = useState(template.specialists?.[0]?.id || '')
  const [selectedServices, setSelectedServices] = useState([])
  const [selectedChoices, setSelectedChoices] = useState({})
  const [extraFields, setExtraFields] = useState({})
  const [checkInDate, setCheckInDate] = useState(today)
  const [checkOutDate, setCheckOutDate] = useState(addDays(today, 1))
  const [selectedTier, setSelectedTier] = useState(template.tiers?.[0]?.id || '')
  const [partySize, setPartySize] = useState(Math.min(
    partyRange?.max || 10,
    Math.max(partyRange?.min || 1, initialTableSize?.capacity || (party === 'drivers' ? 1 : settings.groupSize || 1)),
  ))
  const [selectedArea, setSelectedArea] = useState(template.seatingAreas?.[0]?.id || '')
  const [selectedTableSize, setSelectedTableSize] = useState(initialTableSize?.id || '')
  const [selectedTableType, setSelectedTableType] = useState(template.tableTypes?.[0]?.id || '')
  const [selectedPackages, setSelectedPackages] = useState([])
  const [specialRequest, setSpecialRequest] = useState('')
  const [phoneInput, setPhoneInput] = useState(null)
  const [fulfillment, setFulfillment] = useState(template.fulfillmentOptions?.[0]?.id || '')
  const [orderItems, setOrderItems] = useState({})
  const [selectedMovie, setSelectedMovie] = useState(template.movies?.[0]?.id || '')
  const [selectedTicketType, setSelectedTicketType] = useState(template.ticketTypes?.[0]?.id || '')
  const [ticketQuantity, setTicketQuantity] = useState(template.ticketRange?.min || 1)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [customSelectedAddOnIds, setCustomSelectedAddOnIds] = useState([])
  const [bookingError, setBookingError] = useState('')
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false)
  const phoneInputMatchesUser = phoneInput?.userId === (user?.id || '')
  const bookingPhone = phoneInputMatchesUser
    ? phoneInput.value
    : formatUzbekPhoneInput(user?.phone || '')
  const bookingPhoneTouched = phoneInputMatchesUser && phoneInput.touched
  const normalizedBookingPhone = normalizeUzbekMobilePhone(bookingPhone)
  const slotQueryKey = `${venue?.id || ''}:${selectedDate}:${dateSlotsKey}`
  const slotQueryIsCurrent = slotQueryResult.key === slotQueryKey
  const bookedSlots = slotQueryIsCurrent ? slotQueryResult.bookedSlots : []
  const isLoadingBookedSlots = Boolean(
    venue?.businessListing && dateSlotsKey && supabase && !slotQueryIsCurrent,
  )

  useEffect(() => {
    let active = true
    const availableSlots = dateSlotsKey ? dateSlotsKey.split('|') : []
    if (!venue?.businessListing || !availableSlots.length || !supabase) {
      return () => { active = false }
    }

    void supabase.rpc('get_booked_slots', {
      p_business_id: venue.id,
      p_date: selectedDate,
    }).then(({ data, error }) => {
      if (error) throw error
      if (!active) return
      const nextBookedSlots = (data || []).map((row) => String(row.booking_time).slice(0, 5))
      setSlotQueryResult({ key: slotQueryKey, bookedSlots: nextBookedSlots, error: '' })
      setSelectedTime((current) => (
        nextBookedSlots.includes(current)
          ? availableSlots.find((slot) => !nextBookedSlots.includes(slot)) || ''
          : current
      ))
    }).catch((error) => {
      if (active) {
        setSlotQueryResult({
          key: slotQueryKey,
          bookedSlots: [],
          error: error instanceof Error ? error.message : t('booking.slotLoadError'),
        })
      }
    })

    return () => { active = false }
  }, [dateSlotsKey, selectedDate, slotQueryKey, t, venue?.businessListing, venue?.id])

  const selectedServicesList = template.services?.filter((service) => selectedServices.includes(service.id)) || []
  const selectedTierOption = template.tiers?.find((tier) => tier.id === selectedTier)
  const selectedTicketOption = template.ticketTypes?.find((ticket) => ticket.id === selectedTicketType)
  const selectedMovieOption = template.movies?.find((movie) => movie.id === selectedMovie)
  const selectedBusinessAddOns = venue?.additionalServices?.filter((service) => (
    customSelectedAddOnIds.includes(service.id)
  )) || []
  const nights = getDayCount(checkInDate, checkOutDate)
  const formatMoney = (amount) => `${Math.round(amount).toLocaleString('ru-RU')} ${t('explore.currency')}`

  function updatePartySize(nextValue) {
    if (!partyRange) return
    setPartySize(Math.max(partyRange.min, Math.min(partyRange.max, nextValue)))
  }

  function toggleSelected(list, setList, id) {
    setList((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id])
  }

  function getAddOnQuantity(item) {
    return item.quantity
      ? addOnQuantities[item.id] || 0
      : selectedAddOns.includes(item.id) ? 1 : 0
  }

  function getSelectedAddOnSummary(items) {
    return (items || [])
      .map((item) => {
        const quantity = getAddOnQuantity(item)
        return quantity ? `${quantity} × ${item.name || t(item.labelKey)}` : ''
      })
      .filter(Boolean)
  }

  function getMenuSelection(item) {
    return orderItems[item.id] || {
      quantity: 0,
      sizeId: item.sizeOptions?.[0]?.id || '',
      modifierIds: [],
    }
  }

  function updateMenuItem(item, changes) {
    setOrderItems((current) => {
      const previous = current[item.id] || {
        quantity: 0,
        sizeId: item.sizeOptions?.[0]?.id || '',
        modifierIds: [],
      }

      return { ...current, [item.id]: { ...previous, ...changes } }
    })
  }

  function getMenuItemPrice(item) {
    const selection = getMenuSelection(item)
    const size = item.sizeOptions?.find((option) => option.id === selection.sizeId)
    const modifiersPrice = item.modifiers
      ?.filter((modifier) => selection.modifierIds.includes(modifier.id))
      .reduce((sum, modifier) => sum + modifier.priceUzs, 0) || 0
    return (item.priceUzs + (size?.priceUzs || 0) + modifiersPrice) * selection.quantity
  }

  const addOnTotal = (template.addOns || [])
    .reduce((sum, addOn) => {
      const quantity = getAddOnQuantity(addOn)
      const multiplier = type === 'daily_stay' && addOn.perDay ? nights : 1
      return sum + addOn.priceUzs * quantity * multiplier
    }, 0)
  const businessAddOnTotal = selectedBusinessAddOns.reduce((sum, item) => sum + item.priceUzs, 0)
  let total = 0
  if (type === 'hourly_space' && venue) total = venue.price * duration + addOnTotal + businessAddOnTotal
  if (type === 'appointment' && venue) {
    total = selectedServicesList.reduce((sum, service) => (
      sum + (service.priceUzs ?? venue.price * service.priceFactor)
    ), 0) + addOnTotal + businessAddOnTotal
  }
  if (type === 'daily_stay' && venue) {
    total = (selectedTierOption?.priceUzs ?? venue.price * (selectedTierOption?.priceFactor || 1)) * nights
      + addOnTotal
      + businessAddOnTotal
      + (party === 'drivers' ? Math.max(0, partySize - 1) * (template.additionalDriverPriceUzs || 0) : 0)
  }
  if (type === 'table_lounge' && venue) {
    const packageTotal = (template.packages || [])
      .filter((item) => selectedPackages.includes(item.id))
      .reduce((sum, item) => sum + item.priceUzs * (item.perGuest ? partySize : 1), 0)
    total = venue.price * partySize + packageTotal + businessAddOnTotal
  }
  if (type === 'menu_order') {
    total = (template.menuItems || []).reduce((sum, item) => sum + getMenuItemPrice(item), 0) + businessAddOnTotal
  }
  if (type === 'ticketed_show' && venue) {
    total = (selectedTicketOption?.priceUzs ?? venue.price * (selectedTicketOption?.priceFactor || 1))
      * ticketQuantity + addOnTotal + businessAddOnTotal
  }
  const requiredFieldsComplete = (template.fields || [])
    .filter((field) => field.required)
    .every((field) => extraFields[field.id]?.trim())
  const visibleChoiceGroups = (template.choiceGroups || []).filter((group) => (
    !group.requiredWhenServices
      || group.requiredWhenServices.some((serviceId) => selectedServices.includes(serviceId))
  ))
  const requiredChoicesComplete = visibleChoiceGroups
    .filter((group) => group.required)
    .every((group) => Boolean(selectedChoices[group.id]))
  const hasMenuItems = (template.menuItems || []).some((item) => getMenuSelection(item).quantity > 0)
  const canConfirm = Boolean(venue) && (!venue.businessListing || (
    Boolean(selectedTime)
    && !bookedSlots.includes(selectedTime)
  )) && (
    type === 'appointment'
      ? selectedServices.length > 0 && requiredFieldsComplete && requiredChoicesComplete
      : type === 'menu_order'
        ? hasMenuItems
        : type === 'ticketed_show'
          ? Boolean(selectedMovie && selectedTicketType && selectedTime)
          : true
  )

  const baseSummaryLines = (() => {
    if (!venue) return []
    if (type === 'hourly_space') {
      const unit = template.subUnits?.find((item) => item.id === selectedUnit)
      return [
        unit ? unit.name || t(unit.labelKey) : '',
        `${t('booking.date')}: ${selectedDate}`,
        selectedTime,
        t('booking.durationHours', { count: duration }),
        partyRange ? t(template.partyLabelKey || 'booking.guestCount') + `: ${partySize}` : '',
        ...getSelectedAddOnSummary(template.addOns),
      ].filter(Boolean)
    }
    if (type === 'appointment') {
      const specialist = template.specialists?.find((item) => item.id === selectedSpecialist)
      const unit = template.subUnits?.find((item) => item.id === selectedUnit)
      return [
        specialist?.name || '',
        unit ? unit.name || t(unit.labelKey) : '',
        `${t('booking.date')}: ${selectedDate}`,
        selectedTime,
        ...selectedServicesList.map((service) => service.name || t(service.labelKey)),
        ...visibleChoiceGroups
          .map((group) => {
            const option = group.options.find((item) => item.id === selectedChoices[group.id])
            return option ? `${t(group.labelKey)}: ${t(option.labelKey)}` : ''
          })
          .filter(Boolean),
        ...getSelectedAddOnSummary(template.addOns),
        ...(template.fields || []).map((field) => extraFields[field.id]).filter(Boolean),
        specialRequest,
      ].filter(Boolean)
    }
    if (type === 'daily_stay') {
      return [
        selectedTierOption ? selectedTierOption.name || t(selectedTierOption.labelKey) : '',
        `${t(template.checkInLabelKey || 'booking.checkIn')}: ${checkInDate}`,
        `${t(template.checkOutLabelKey || 'booking.checkOut')}: ${checkOutDate}`,
        t(template.durationLabelKey || 'booking.stayLength', { count: nights }),
        `${t(template.partyLabelKey || 'booking.guestCount')}: ${partySize}`,
      ].filter(Boolean)
    }
    if (type === 'table_lounge') {
      const area = template.seatingAreas?.find((item) => item.id === selectedArea)
      const tableType = template.tableTypes?.find((item) => item.id === selectedTableType)
      const tableSize = template.tableSizes?.find((item) => item.id === selectedTableSize)
      const packages = template.packages
        ?.filter((item) => selectedPackages.includes(item.id))
        .map((item) => item.name || t(item.labelKey)) || []
      return [
        area ? t(area.labelKey) : '',
        tableType ? t(tableType.labelKey) : '',
        tableSize
          ? tableSize.capacity
            ? t('booking.tableSeats', { count: tableSize.capacity })
            : t('booking.customTableSeats', { count: partySize })
          : `${t('booking.guestCount')}: ${partySize}`,
        `${t('booking.date')}: ${selectedDate}`,
        selectedTime,
        ...packages,
        specialRequest,
      ].filter(Boolean)
    }
    if (type === 'menu_order') {
      const items = (template.menuItems || [])
        .filter((item) => getMenuSelection(item).quantity > 0)
        .map((item) => `${getMenuSelection(item).quantity} × ${item.name || t(item.labelKey)}`)
      const fulfillmentOption = template.fulfillmentOptions?.find((item) => item.id === fulfillment)
      return [
        fulfillmentOption ? t(fulfillmentOption.labelKey) : '',
        `${t('booking.date')}: ${selectedDate}`,
        selectedTime,
        ...items,
        specialRequest,
      ].filter(Boolean)
    }
    if (type === 'ticketed_show') {
      const ticket = template.ticketTypes?.find((item) => item.id === selectedTicketType)
      return [
        selectedMovieOption ? `${t(selectedMovieOption.labelKey)} (${selectedMovieOption.durationMinutes} ${t('booking.minutes')})` : '',
        `${t('booking.date')}: ${selectedDate}`,
        selectedTime,
        ticket ? ticket.name || t(ticket.labelKey) : '',
        t('booking.ticketCount', { count: ticketQuantity }),
        specialRequest,
      ].filter(Boolean)
    }
    return []
  })()
  const summaryLines = [
    ...baseSummaryLines,
    ...selectedBusinessAddOns.map((service) => `${service.name} · ${formatMoney(service.priceUzs)}`),
  ]
  const configurationSummary = venue?.businessListing
    ? getBusinessConfigurationSummary(category, venue.configuration, t)
    : []

  function renderTimeSlots(slots, value, onChange) {
    return (
      <>
        <div className="booking-time-grid" role="group" aria-label={t('booking.availableTimes')}>
          {slots.map((slot) => {
            const isBooked = bookedSlots.includes(slot)
            return (
              <button
                type="button"
                className={value === slot ? 'booking-time-slot active' : 'booking-time-slot'}
                key={slot}
                onClick={() => onChange(slot)}
                aria-pressed={value === slot}
                  disabled={isBooked}
                title={isBooked ? t('booking.slotUnavailable') : undefined}
              >
                {slot}{isBooked ? ` · ${t('booking.slotUnavailable')}` : ''}
              </button>
            )
          })}
        </div>
      </>
    )
  }

  function renderCounter(label, value, min, max, onChange, unit = '') {
    return (
      <div className="booking-counter">
        <span>{label}</span>
        <div>
          <button
            type="button"
            onClick={() => onChange(value - 1)}
            disabled={value <= min}
            aria-label={t('booking.decreaseCount')}
          >
            −
          </button>
          <strong>{value}{unit}</strong>
          <button
            type="button"
            onClick={() => onChange(value + 1)}
            disabled={value >= max}
            aria-label={t('booking.increaseCount')}
          >
            +
          </button>
        </div>
      </div>
    )
  }

  function renderAddOns(items, headingKey = 'booking.addOns') {
    if (!items?.length) return null
    return (
      <fieldset className="booking-option-list">
        <legend>{t(headingKey)}</legend>
        {items.map((item) => item.quantity ? (
          <div className="booking-addon-quantity" key={item.id}>
            {item.image && <ImageWithFallback className="booking-item-image" src={item.image} alt="" loading="lazy" decoding="async" />}
            {renderCounter(
              `${item.name || t(item.labelKey)} · +${formatMoney(item.priceUzs)}`,
              addOnQuantities[item.id] || 0,
              0,
              10,
              (quantity) => setAddOnQuantities((current) => ({ ...current, [item.id]: quantity })),
            )}
          </div>
        ) : (
          <label className="booking-check-option" key={item.id}>
            <input
              type="checkbox"
              checked={selectedAddOns.includes(item.id)}
              onChange={() => toggleSelected(selectedAddOns, setSelectedAddOns, item.id)}
            />
            {item.image && <ImageWithFallback className="booking-item-image" src={item.image} alt="" loading="lazy" decoding="async" />}
            <span>
              <strong>{item.name || t(item.labelKey)}</strong>
              <small>+{formatMoney(item.priceUzs)}{item.perDay ? ` / ${t('booking.perDay')}` : ''}</small>
            </span>
          </label>
        ))}
      </fieldset>
    )
  }

  function renderBusinessAddOns() {
    if (!venue.businessListing || !venue.additionalServices?.length) return null
    return (
      <fieldset className="booking-option-list">
        <legend>{t('business.additionalServices')}</legend>
        {venue.additionalServices.map((service) => (
          <label className="booking-check-option" key={service.id}>
            <input
              type="checkbox"
              checked={customSelectedAddOnIds.includes(service.id)}
              onChange={() => toggleSelected(customSelectedAddOnIds, setCustomSelectedAddOnIds, service.id)}
            />
            {service.image && <ImageWithFallback className="booking-item-image" src={service.image} alt="" loading="lazy" decoding="async" />}
            <span>
              <strong>{service.name}</strong>
              <small>+{formatMoney(service.priceUzs)}</small>
            </span>
          </label>
        ))}
      </fieldset>
    )
  }

  async function confirmBooking() {
    setBookingError('')
    if (venue?.businessListing && !normalizedBookingPhone) {
      setPhoneInput({
        userId: user?.id || '',
        value: bookingPhone,
        touched: true,
      })
      setBookingError(UZBEK_MOBILE_PHONE_ERROR)
      return
    }
    if (venue?.businessListing && (
      !selectedTime
      || bookedSlots.includes(selectedTime)
    )) {
      setBookingError(t('booking.slotUnavailable'))
      return
    }
    if (venue?.businessListing) {
      try {
        setIsSubmittingBooking(true)
        await createBooking({
          businessId: venue.id,
          summaryLines,
          date: selectedDate,
          time: selectedTime,
          notes: specialRequest.trim(),
          amountUzs: total,
          phone: normalizedBookingPhone,
        })
        if (typeof onViewBookings === 'function') {
          onViewBookings()
          return
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : t('business.bookingSaveError')
        setBookingError(
          message.includes('BOOKING_SLOT_UNAVAILABLE')
          || /duplicate|band qilingan|slot.*band|already booked/i.test(message)
            ? t('booking.slotUnavailable')
            : message,
        )
        return
      } finally {
        setIsSubmittingBooking(false)
      }
    }
    setShowConfirmation(true)
  }

  function renderHourlyForm() {
    return (
      <>
        <label className="booking-field">
          {t(template.subUnitLabelKey || 'booking.subUnit')}
          <select value={selectedUnit} onChange={(event) => setSelectedUnit(event.target.value)}>
            {template.subUnits?.map((unit) => <option value={unit.id} key={unit.id}>{unit.name || t(unit.labelKey)}</option>)}
          </select>
        </label>
        <div className="booking-field-grid">
          <label className="booking-field">
            {t('booking.date')}
            <input type="date" min={today} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
          </label>
          <label className="booking-field booking-duration-field">
            {t('booking.duration')}
            <select value={duration} onChange={(event) => setDuration(Number(event.target.value))}>
              {template.durationOptions?.map((hours) => (
                <option value={hours} key={hours}>{t('booking.durationHours', { count: hours })}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="booking-form-section">
          <h3>{t('booking.availableTimes')}</h3>
          {renderTimeSlots(template.timeSlots || [], selectedTime, setSelectedTime)}
        </div>
        {partyRange && renderCounter(
          t(template.partyLabelKey || 'booking.guestCount'),
          partySize,
          partyRange.min,
          partyRange.max,
          updatePartySize,
        )}
        {renderAddOns(template.addOns)}
      </>
    )
  }

  function renderAppointmentForm() {
    return (
      <>
        {template.specialists?.length > 0 && (
          <div className="booking-form-section">
            <h3>{t(template.specialistLabelKey || 'booking.specialist')}</h3>
            <div className="booking-specialist-grid">
              {template.specialists.map((specialist) => (
                <label
                  className={selectedSpecialist === specialist.id ? 'booking-specialist selected' : 'booking-specialist'}
                  key={specialist.id}
                >
                  <input
                    type="radio"
                    name="booking-specialist"
                    value={specialist.id}
                    checked={selectedSpecialist === specialist.id}
                    onChange={() => setSelectedSpecialist(specialist.id)}
                  />
                  <ImageWithFallback src={specialist.image} alt="" />
                  <span>{specialist.name}</span>
                  <small><Icon name="star" size={11} /> {specialist.rating}</small>
                </label>
              ))}
            </div>
          </div>
        )}
        {template.fields?.map((field) => (
          <label className="booking-field" key={field.id}>
            {t(field.labelKey)}
            <input
              type="text"
              value={extraFields[field.id] || ''}
              placeholder={t(field.placeholderKey)}
              required={field.required}
              onChange={(event) => setExtraFields((current) => ({ ...current, [field.id]: event.target.value }))}
            />
          </label>
        ))}
        {template.subUnits?.length > 0 && (
          <label className="booking-field">
            {t(template.subUnitLabelKey || 'booking.subUnit')}
            <select value={selectedUnit} onChange={(event) => setSelectedUnit(event.target.value)}>
              {template.subUnits.map((unit) => <option value={unit.id} key={unit.id}>{unit.name || t(unit.labelKey)}</option>)}
            </select>
          </label>
        )}
        <fieldset className="booking-option-list">
          <legend>{t('booking.services')}</legend>
          {template.services?.map((service) => (
            <label className="booking-check-option" key={service.id}>
              <input
                type="checkbox"
                checked={selectedServices.includes(service.id)}
                onChange={() => toggleSelected(selectedServices, setSelectedServices, service.id)}
              />
              {service.image && <ImageWithFallback className="booking-item-image" src={service.image} alt="" loading="lazy" decoding="async" />}
              <span>
                <strong>{service.name || t(service.labelKey)}</strong>
                <small>{t('booking.serviceDuration', { minutes: service.durationMinutes })}</small>
              </span>
              <strong>{formatMoney(service.priceUzs ?? (venue?.price || 0) * service.priceFactor)}</strong>
            </label>
          ))}
        </fieldset>
        {visibleChoiceGroups.map((group) => (
          <div className="booking-form-section" key={group.id}>
            <h3>{t(group.labelKey)}{group.required ? ' *' : ''}</h3>
            <div className="booking-area-grid">
              {group.options.map((option) => (
                <button
                  type="button"
                  className={selectedChoices[group.id] === option.id ? 'booking-area selected' : 'booking-area'}
                  key={option.id}
                  onClick={() => setSelectedChoices((current) => ({ ...current, [group.id]: option.id }))}
                  aria-pressed={selectedChoices[group.id] === option.id}
                >
                  <span>{t(option.labelKey)}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {renderAddOns(template.addOns)}
        <label className="booking-field">
          {t('booking.date')}
          <input type="date" min={today} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
        </label>
        <div className="booking-form-section">
          <h3>{t('booking.availableTimes')}</h3>
          {renderTimeSlots(template.timeSlots || [], selectedTime, setSelectedTime)}
        </div>
        <label className="booking-field">
          {t('booking.specialRequest')}
          <textarea value={specialRequest} onChange={(event) => setSpecialRequest(event.target.value)} placeholder={t('booking.specialRequestPlaceholder')} />
        </label>
      </>
    )
  }

  function renderDailyForm() {
    return (
      <>
        <div className="booking-field-grid">
          <label className="booking-field">
            {t(template.checkInLabelKey || 'booking.checkIn')}
            <input
              type="date"
              min={today}
              value={checkInDate}
              onChange={(event) => {
                const nextDate = event.target.value
                setCheckInDate(nextDate)
                if (nextDate >= checkOutDate) setCheckOutDate(addDays(nextDate, 1))
              }}
            />
          </label>
          <label className="booking-field">
            {t(template.checkOutLabelKey || 'booking.checkOut')}
            <input
              type="date"
              min={addDays(checkInDate, 1)}
              value={checkOutDate}
              onChange={(event) => setCheckOutDate(event.target.value)}
            />
          </label>
        </div>
        <p className="booking-duration-hint">{t(template.durationLabelKey || 'booking.stayLength', { count: nights })}</p>
        <div className="booking-form-section">
          <h3>{t('booking.roomOrItem')}</h3>
          <div className="booking-tier-grid">
            {template.tiers?.map((tier) => (
              <button
                type="button"
                className={selectedTier === tier.id ? 'booking-tier selected' : 'booking-tier'}
                key={tier.id}
                onClick={() => setSelectedTier(tier.id)}
                aria-pressed={selectedTier === tier.id}
              >
                {tier.image && <ImageWithFallback className="booking-tier-image" src={tier.image} alt="" loading="lazy" decoding="async" />}
                <span>{tier.name || t(tier.labelKey)}</span>
                <strong>{formatMoney(tier.priceUzs ?? (venue?.price || 0) * tier.priceFactor)} / {t('booking.perDay')}</strong>
              </button>
            ))}
          </div>
        </div>
        {partyRange && renderCounter(
          t(template.partyLabelKey || 'booking.guestCount'),
          partySize,
          partyRange.min,
          partyRange.max,
          updatePartySize,
        )}
        {renderAddOns(template.addOns)}
      </>
    )
  }

  function renderTableForm() {
    return (
      <>
        <div className="booking-form-section">
          <h3>{t(template.locationLabelKey || 'booking.seatingArea')}</h3>
          <div className="booking-area-grid">
            {template.seatingAreas?.map((area) => (
              <button
                type="button"
                className={selectedArea === area.id ? 'booking-area selected' : 'booking-area'}
                key={area.id}
                onClick={() => setSelectedArea(area.id)}
                aria-pressed={selectedArea === area.id}
              >
                <span>{t(area.labelKey)}</span>
              </button>
            ))}
          </div>
        </div>
        {template.tableTypes?.length > 0 && (
          <div className="booking-form-section">
            <h3>{t('booking.tableType')}</h3>
            <div className="booking-area-grid">
              {template.tableTypes.map((tableType) => (
                <button
                  type="button"
                  className={selectedTableType === tableType.id ? 'booking-area selected' : 'booking-area'}
                  key={tableType.id}
                  onClick={() => setSelectedTableType(tableType.id)}
                  aria-pressed={selectedTableType === tableType.id}
                >
                  <span>{t(tableType.labelKey)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {template.tableSizes?.length > 0 ? (
          <>
            <div className="booking-form-section">
              <h3>{t('booking.tableCapacity')}</h3>
              <div className="booking-tier-grid">
                {template.tableSizes.map((tableSize) => (
                  <button
                    type="button"
                    className={selectedTableSize === tableSize.id ? 'booking-tier selected' : 'booking-tier'}
                    key={tableSize.id}
                    onClick={() => {
                      setSelectedTableSize(tableSize.id)
                      if (tableSize.capacity) updatePartySize(tableSize.capacity)
                    }}
                    aria-pressed={selectedTableSize === tableSize.id}
                  >
                    <span>{tableSize.capacity
                      ? t('booking.tableSeats', { count: tableSize.capacity })
                      : t(tableSize.labelKey)}</span>
                  </button>
                ))}
              </div>
            </div>
            {selectedTableSize === 'custom' && partyRange && renderCounter(
              t('booking.guestCount'),
              partySize,
              partyRange.min,
              partyRange.max,
              updatePartySize,
            )}
          </>
        ) : partyRange && renderCounter(
          t(template.partyLabelKey || 'booking.guestCount'),
          partySize,
          partyRange.min,
          partyRange.max,
          updatePartySize,
        )}
        <label className="booking-field">
          {t('booking.date')}
          <input type="date" min={today} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
        </label>
        <div className="booking-form-section">
          <h3>{t('booking.arrivalTime')}</h3>
          {renderTimeSlots(template.timeSlots || [], selectedTime, setSelectedTime)}
        </div>
        {template.packages?.length > 0 && (
          <fieldset className="booking-option-list">
            <legend>{t('booking.optionalPackages')}</legend>
            {template.packages.map((item) => (
              <label className="booking-check-option" key={item.id}>
                <input
                  type="checkbox"
                  checked={selectedPackages.includes(item.id)}
                  onChange={() => toggleSelected(selectedPackages, setSelectedPackages, item.id)}
                />
                {item.image && <ImageWithFallback className="booking-item-image" src={item.image} alt="" loading="lazy" decoding="async" />}
                <span>
                  <strong>{item.name || t(item.labelKey)}</strong>
                  <small>+{formatMoney(item.priceUzs)}{item.perGuest ? ` / ${t('booking.perGuest')}` : ''}</small>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <label className="booking-field">
          {t('booking.specialRequest')}
          <textarea value={specialRequest} onChange={(event) => setSpecialRequest(event.target.value)} placeholder={t('booking.specialRequestPlaceholder')} />
        </label>
        <p className="booking-duration-hint">{t('booking.tableEstimateNoteReal')}</p>
      </>
    )
  }

  function renderMenuForm() {
    const categoryKeys = [...new Set((template.menuItems || []).map((item) => item.categoryKey))]
    return (
      <>
        <div className="booking-form-section">
          <h3>{t('booking.orderType')}</h3>
          <div className="booking-area-grid">
            {template.fulfillmentOptions?.map((option) => (
              <button
                type="button"
                className={fulfillment === option.id ? 'booking-area selected' : 'booking-area'}
                key={option.id}
                onClick={() => setFulfillment(option.id)}
                aria-pressed={fulfillment === option.id}
              >
                <span>{t(option.labelKey)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="booking-field-grid">
          <label className="booking-field">
            {t('booking.orderDate')}
            <input type="date" min={today} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
          </label>
          <label className="booking-field">
            {t('booking.pickupTime')}
            <select value={selectedTime} onChange={(event) => setSelectedTime(event.target.value)}>
              {!selectedTime && <option value="">{t('booking.slotUnavailable')}</option>}
              {dateSlots.map((slot) => (
                <option key={slot} value={slot} disabled={bookedSlots.includes(slot) || isLoadingBookedSlots}>
                  {slot}{bookedSlots.includes(slot) ? ` · ${t('booking.slotUnavailable')}` : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
        {categoryKeys.map((categoryKey) => (
          <section className="booking-menu-category" key={categoryKey}>
            <h3>{t(categoryKey)}</h3>
            <div className="booking-menu-list">
              {template.menuItems.filter((item) => item.categoryKey === categoryKey).map((item) => {
                const selection = getMenuSelection(item)
                return (
                  <article className="booking-menu-item" key={item.id}>
                    {item.image && <ImageWithFallback className="booking-menu-image" src={item.image} alt="" loading="lazy" decoding="async" />}
                    <div className="booking-menu-heading">
                      <div>
                        <strong>{item.name || t(item.labelKey)}</strong>
                        <span>{formatMoney(item.priceUzs)}</span>
                      </div>
                      {renderCounter(
                        t('booking.quantity'),
                        selection.quantity,
                        0,
                        20,
                        (nextValue) => updateMenuItem(item, { quantity: nextValue }),
                      )}
                    </div>
                    {selection.quantity > 0 && (
                      <div className="booking-menu-options">
                        {item.sizeOptions?.length > 0 && (
                          <label className="booking-field">
                            {t('booking.size')}
                            <select
                              value={selection.sizeId}
                              onChange={(event) => updateMenuItem(item, { sizeId: event.target.value })}
                            >
                              {item.sizeOptions.map((option) => (
                                <option key={option.id} value={option.id}>
                                  {t(option.labelKey)}{option.priceUzs ? ` (+${formatMoney(option.priceUzs)})` : ''}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        {item.modifiers?.map((modifier) => (
                          <label className="booking-check-option" key={modifier.id}>
                            <input
                              type="checkbox"
                              checked={selection.modifierIds.includes(modifier.id)}
                              onChange={() => updateMenuItem(item, {
                                modifierIds: selection.modifierIds.includes(modifier.id)
                                  ? selection.modifierIds.filter((id) => id !== modifier.id)
                                  : [...selection.modifierIds, modifier.id],
                              })}
                            />
                            <span>{t(modifier.labelKey)}</span>
                            <strong>{modifier.priceUzs ? `+${formatMoney(modifier.priceUzs)}` : ''}</strong>
                          </label>
                        ))}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        ))}
        <label className="booking-field">
          {t('booking.specialRequest')}
          <textarea value={specialRequest} onChange={(event) => setSpecialRequest(event.target.value)} placeholder={t('booking.specialRequestPlaceholder')} />
        </label>
      </>
    )
  }

  function renderTicketForm() {
    return (
      <>
        <div className="booking-form-section">
          <h3>{t('booking.movie')}</h3>
          <div className="booking-tier-grid">
            {template.movies?.map((movie) => (
              <button
                type="button"
                className={selectedMovie === movie.id ? 'booking-tier selected' : 'booking-tier'}
                key={movie.id}
                onClick={() => setSelectedMovie(movie.id)}
                aria-pressed={selectedMovie === movie.id}
              >
                <span>{t(movie.labelKey)}</span>
                <strong>{movie.durationMinutes} {t('booking.minutes')}</strong>
              </button>
            ))}
          </div>
        </div>
        <div className="booking-field-grid">
          <label className="booking-field">
            {t('booking.screeningDate')}
            <input type="date" min={today} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
          </label>
          <label className="booking-field">
            {t('booking.screen')}
            <select value={selectedTime} onChange={(event) => setSelectedTime(event.target.value)}>
              {!selectedTime && <option value="">{t('booking.slotUnavailable')}</option>}
              {dateSlots.map((slot) => (
                <option key={slot} value={slot} disabled={bookedSlots.includes(slot) || isLoadingBookedSlots}>
                  {slot}{bookedSlots.includes(slot) ? ` · ${t('booking.slotUnavailable')}` : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="booking-form-section">
          <h3>{t('booking.ticketType')}</h3>
          <div className="booking-tier-grid">
            {template.ticketTypes?.map((ticket) => (
              <button
                type="button"
                className={selectedTicketType === ticket.id ? 'booking-tier selected' : 'booking-tier'}
                key={ticket.id}
                onClick={() => setSelectedTicketType(ticket.id)}
                aria-pressed={selectedTicketType === ticket.id}
              >
                {ticket.image && <ImageWithFallback className="booking-tier-image" src={ticket.image} alt="" loading="lazy" decoding="async" />}
                <span>{ticket.name || t(ticket.labelKey)}</span>
                <strong>{formatMoney(ticket.priceUzs ?? (venue?.price || 0) * ticket.priceFactor)} / {t('booking.ticket')}</strong>
              </button>
            ))}
          </div>
        </div>
        {renderCounter(
          t('booking.ticketCountLabel'),
          ticketQuantity,
          template.ticketRange?.min || 1,
          template.ticketRange?.max || 10,
          (nextValue) => setTicketQuantity(Math.max(
            template.ticketRange?.min || 1,
            Math.min(template.ticketRange?.max || 10, nextValue),
          )),
        )}
        {renderAddOns(template.addOns, 'booking.concessions')}
        <label className="booking-field">
          {t('booking.specialRequest')}
          <textarea value={specialRequest} onChange={(event) => setSpecialRequest(event.target.value)} placeholder={t('booking.specialRequestPlaceholder')} />
        </label>
      </>
    )
  }

  if (!venue) {
    return (
      <section className="booking-page booking-not-found">
        <button className="booking-back" onClick={onBack}><Icon name="arrowLeft" size={15} /> {t('booking.back')}</button>
        <div className="booking-confirmation-card">
          <p className="booking-eyebrow">{t('booking.eyebrow')}</p>
          <h2>{t('booking.notFound')}</h2>
          <p>{t('booking.notFoundUnavailable')}</p>
        </div>
      </section>
    )
  }

  if (showConfirmation) {
    return (
      <section className="booking-page">
        <button className="booking-back" onClick={onBack}><Icon name="arrowLeft" size={15} /> {t('booking.backToExplore')}</button>
        <div className="booking-confirmation-card">
          <div className="booking-confirmation-icon">✓</div>
          <p className="booking-eyebrow">{t('booking.confirmationEyebrow')}</p>
          <h2>{t('booking.confirmationTitle')}</h2>
          <p>{t('booking.confirmationDetails', { name: venue.name })}</p>
          <div className="booking-confirmation-summary">
            <span>{summaryLines.join(' · ')}</span>
            <strong>{formatMoney(total)}</strong>
          </div>
          <p className="booking-payment-note">
            {t('booking.paymentNotConfigured')}
          </p>
        </div>
      </section>
    )
  }

  return (
    <section className="booking-page">
      <button className="booking-back" onClick={onBack}><Icon name="arrowLeft" size={15} /> {t('booking.back')}</button>
      <header className="booking-venue-header">
        <ImageWithFallback src={venue.image} alt="" />
        <div>
          <p className="booking-eyebrow">{t('booking.eyebrow')}</p>
          <h1>{venue.name}</h1>
          {venue.description && <p className="booking-venue-description">{venue.description}</p>}
          <div className="booking-venue-meta">
            <span><Icon name="star" size={12} /> {venue.rating.toFixed(1)}</span>
            <span>{t('categoryName.' + category)}</span>
            <span>{t('booking.address')}: {venue.address || (venue.businessListing ? t('business.locationNotProvided') : location)}</span>
            {venue.businessListing && venue.mapUrl && (
              <a href={venue.mapUrl} target="_blank" rel="noreferrer">{t('business.openInMaps')}</a>
            )}
          </div>
          {configurationSummary.length > 0 && (
            <p className="booking-venue-features">{configurationSummary.join(' · ')}</p>
          )}
        </div>
      </header>

      {venue.businessListing && venue.ownerId && (
        <PublicProfileCard
          userId={venue.ownerId}
          venueId={venue.id}
          onChat={onChat}
          phoneFallback={venue.phone}
          label="Biznes egasi"
        />
      )}

      <div className="booking-page-intro">
        <h2>{t(`booking.template.${type}`)}</h2>
        <p>{t('booking.intro')}</p>
      </div>

      <div className="booking-layout">
        <div className="booking-form-panel">
          {type === 'hourly_space' && renderHourlyForm()}
          {type === 'appointment' && renderAppointmentForm()}
          {type === 'daily_stay' && renderDailyForm()}
          {type === 'table_lounge' && renderTableForm()}
          {type === 'menu_order' && renderMenuForm()}
          {type === 'ticketed_show' && renderTicketForm()}
          {renderBusinessAddOns()}
        </div>
        <aside className="booking-price-summary">
          <p className="booking-eyebrow">{t('booking.priceSummary')}</p>
          <h2>{venue.name}</h2>
          <p className="booking-summary-detail">{summaryLines.join(' · ') || t('booking.summaryPrompt')}</p>
          {venue && type !== 'menu_order' && (
            <p className="booking-base-price">
              {t('booking.basePriceReal')}: {formatMoney(venue.price)} / {t(template.baseUnitLabelKey || `explore.unit.${venue.unit}`)}
            </p>
          )}
          <div className="booking-price-row">
            <span>{t('booking.total')}</span>
            <strong>{formatMoney(total)}</strong>
          </div>
          <label className="booking-field booking-phone-field">
            Telefon raqamingiz
            <input
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              required={venue.businessListing}
              value={bookingPhone}
              aria-invalid={bookingPhoneTouched && !normalizedBookingPhone}
              onBlur={() => setPhoneInput({
                userId: user?.id || '',
                value: bookingPhone,
                touched: true,
              })}
              onChange={(event) => {
                setPhoneInput({
                  userId: user?.id || '',
                  value: formatUzbekPhoneInput(event.target.value),
                  touched: bookingPhoneTouched,
                })
                setBookingError('')
              }}
              placeholder="+998 (__) ___-__-__"
            />
            {bookingPhoneTouched && !normalizedBookingPhone && (
              <small className="booking-phone-error" role="alert">{UZBEK_MOBILE_PHONE_ERROR}</small>
            )}
          </label>
          <button
            className="booking-confirm-button"
            disabled={!canConfirm || isSubmittingBooking}
            onClick={confirmBooking}
          >
            {t(isSubmittingBooking ? 'business.saving' : 'booking.confirm')}
          </button>
          {bookingError && <p className="booking-validation-note" role="alert">{bookingError}</p>}
          {!canConfirm && (
            <p className="booking-validation-note">
              {type === 'appointment'
                ? selectedServices.length === 0
                  ? t('booking.selectService')
                  : !requiredFieldsComplete
                    ? t('booking.requiredFields')
                    : t('booking.selectBarberOptions')
                : type === 'menu_order'
                  ? t('booking.selectMenuItem')
                  : t('booking.requiredFields')}
            </p>
          )}
        </aside>
      </div>
    </section>
  )
}

export default BookingPage
