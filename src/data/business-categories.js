export const businessCategoryProfiles = {
  'Football Fields': {
    unit: 'hour',
    priceLabelKey: 'business.price.field',
    fields: [
      { id: 'fieldCount', type: 'number', labelKey: 'business.field.fieldCount', min: 1, defaultValue: 1 },
      { id: 'fieldFormat', type: 'select', labelKey: 'business.field.fieldFormat', options: ['5-a-side', '7-a-side', '11-a-side'] },
      { id: 'surface', type: 'select', labelKey: 'business.field.surface', options: ['Artificial turf', 'Natural grass', 'Indoor flooring'] },
      { id: 'facilities', type: 'multi', labelKey: 'business.field.facilities', options: ['Lighting', 'Changing rooms', 'Showers', 'Parking'] },
    ],
    addOnSuggestions: ['Football equipment', 'Boot rental', 'Water pack', 'Referee'],
  },
  'Tea Houses': {
    unit: 'person',
    priceLabelKey: 'business.price.person',
    fields: [
      { id: 'capacity', type: 'number', labelKey: 'business.field.capacity', min: 1, defaultValue: 20 },
      { id: 'seatingAreas', type: 'multi', labelKey: 'business.field.seatingAreas', options: ['Tapchan', 'Private room', 'Family room', 'Terrace'] },
      { id: 'reservationStyle', type: 'select', labelKey: 'business.field.reservationStyle', options: ['Table only', 'Table with tea service', 'Private room'] },
    ],
    addOnSuggestions: ['Samovar service', 'Tea and sweets set', 'Celebration table setup', 'Children’s high chair'],
  },
  Restaurants: {
    unit: 'person',
    priceLabelKey: 'business.price.person',
    fields: [
      { id: 'cuisine', type: 'text', labelKey: 'business.field.cuisine' },
      { id: 'capacity', type: 'number', labelKey: 'business.field.capacity', min: 1, defaultValue: 40 },
      { id: 'seatingAreas', type: 'multi', labelKey: 'business.field.seatingAreas', options: ['Main hall', 'Terrace', 'Private dining room', 'Window seating'] },
      { id: 'amenities', type: 'multi', labelKey: 'business.field.restaurantAmenities', options: ['Children’s high chairs', 'Accessible seating', 'Parking', 'Wi-Fi'] },
    ],
    addOnSuggestions: ['Celebration table setup', 'Cake service', 'Children’s high chair', 'Private dining room'],
  },
  Cafes: {
    unit: 'item',
    priceLabelKey: 'business.price.menuItem',
    primaryOffers: true,
    fields: [
      { id: 'capacity', type: 'number', labelKey: 'business.field.capacity', min: 1, defaultValue: 20 },
      { id: 'amenities', type: 'multi', labelKey: 'business.field.cafeAmenities', options: ['Wi-Fi', 'Power outlets', 'Outdoor seating', 'Quiet work area'] },
      { id: 'orderOptions', type: 'multi', labelKey: 'business.field.orderOptions', options: ['Dine in', 'Pickup', 'Pre-order'] },
    ],
    addOnSuggestions: ['Alternative milk', 'Extra espresso shot', 'Dessert pairing', 'Reusable cup'],
  },
  'Auto Services': {
    unit: 'visit',
    priceLabelKey: 'business.price.visit',
    fields: [
      { id: 'serviceBays', type: 'number', labelKey: 'business.field.serviceBays', min: 1, defaultValue: 2 },
      { id: 'vehicleTypes', type: 'multi', labelKey: 'business.field.vehicleTypes', options: ['Sedan', 'SUV', 'Van', 'Electric vehicle'] },
      { id: 'visitOptions', type: 'multi', labelKey: 'business.field.visitOptions', options: ['Appointment', 'Walk-in', 'Express service'] },
    ],
    addOnSuggestions: ['Vehicle pickup and return', 'Waiting lounge', 'Replacement car', 'Interior fragrance treatment'],
  },
  Barbershops: {
    unit: 'visit',
    priceLabelKey: 'business.price.visit',
    fields: [
      { id: 'barberCount', type: 'number', labelKey: 'business.field.barberCount', min: 1, defaultValue: 2 },
      { id: 'chairCount', type: 'number', labelKey: 'business.field.chairCount', min: 1, defaultValue: 2 },
      { id: 'walkIns', type: 'checkbox', labelKey: 'business.field.walkIns' },
      { id: 'specialties', type: 'multi', labelKey: 'business.field.barberSpecialties', options: ['Classic cuts', 'Fade cuts', 'Beard care', 'Hair colouring'] },
    ],
    addOnSuggestions: ['Hot towel', 'Hair wash', 'Styling finish', 'Coffee or tea'],
  },
  Hotels: {
    unit: 'night',
    priceLabelKey: 'business.price.night',
    fields: [
      { id: 'roomCount', type: 'number', labelKey: 'business.field.roomCount', min: 1, defaultValue: 10 },
      { id: 'roomTypes', type: 'multi', labelKey: 'business.field.roomTypes', options: ['Standard', 'Family room', 'Suite', 'Apartment'] },
      { id: 'checkInTime', type: 'time', labelKey: 'business.field.checkInTime', defaultValue: '14:00' },
      { id: 'checkOutTime', type: 'time', labelKey: 'business.field.checkOutTime', defaultValue: '12:00' },
    ],
    addOnSuggestions: ['Breakfast', 'Airport transfer', 'Parking', 'Late checkout'],
  },
  Cinemas: {
    unit: 'ticket',
    priceLabelKey: 'business.price.ticket',
    fields: [
      { id: 'hallCount', type: 'number', labelKey: 'business.field.hallCount', min: 1, defaultValue: 2 },
      { id: 'seatCount', type: 'number', labelKey: 'business.field.seatCount', min: 1, defaultValue: 80 },
      { id: 'formats', type: 'multi', labelKey: 'business.field.screenFormats', options: ['2D', '3D', 'IMAX', 'VIP hall'] },
      { id: 'accessibleSeating', type: 'checkbox', labelKey: 'business.field.accessibleSeating' },
    ],
    addOnSuggestions: ['Popcorn combo', 'Drinks combo', 'VIP seat upgrade', 'Parking validation'],
  },
  'SPA & Wellness': {
    unit: 'visit',
    priceLabelKey: 'business.price.visit',
    fields: [
      { id: 'treatmentRooms', type: 'number', labelKey: 'business.field.treatmentRooms', min: 1, defaultValue: 3 },
      { id: 'specialistCount', type: 'number', labelKey: 'business.field.specialistCount', min: 1, defaultValue: 2 },
      { id: 'facilities', type: 'multi', labelKey: 'business.field.spaFacilities', options: ['Sauna', 'Steam room', 'Relaxation pool', 'Private treatment room'] },
    ],
    addOnSuggestions: ['Robe and slippers', 'Sauna access', 'Herbal tea set', 'Couples package'],
  },
  'Tennis Courts': {
    unit: 'hour',
    priceLabelKey: 'business.price.courtHour',
    fields: [
      { id: 'courtCount', type: 'number', labelKey: 'business.field.courtCount', min: 1, defaultValue: 2 },
      { id: 'surface', type: 'select', labelKey: 'business.field.courtSurface', options: ['Hard court', 'Clay', 'Grass'] },
      { id: 'courtType', type: 'select', labelKey: 'business.field.courtType', options: ['Outdoor', 'Indoor', 'Both'] },
      { id: 'lighting', type: 'checkbox', labelKey: 'business.field.lighting' },
    ],
    addOnSuggestions: ['Racket rental', 'Tennis balls', 'Coach session', 'Water and towel set'],
  },
  'Swimming Pools': {
    unit: 'hour',
    priceLabelKey: 'business.price.personHour',
    fields: [
      { id: 'poolCount', type: 'number', labelKey: 'business.field.poolCount', min: 1, defaultValue: 1 },
      { id: 'poolType', type: 'select', labelKey: 'business.field.poolType', options: ['Lap pool', 'Leisure pool', 'Kids’ pool', 'Mixed'] },
      { id: 'laneCount', type: 'number', labelKey: 'business.field.laneCount', min: 1, defaultValue: 4 },
      { id: 'facilities', type: 'multi', labelKey: 'business.field.poolFacilities', options: ['Changing rooms', 'Showers', 'Sauna', 'Kids’ area'] },
    ],
    addOnSuggestions: ['Towel rental', 'Locker rental', 'Swim gear rental', 'Sauna access'],
  },
  'Conference Rooms': {
    unit: 'hour',
    priceLabelKey: 'business.price.roomHour',
    fields: [
      { id: 'roomCount', type: 'number', labelKey: 'business.field.roomCount', min: 1, defaultValue: 1 },
      { id: 'capacity', type: 'number', labelKey: 'business.field.capacity', min: 1, defaultValue: 12 },
      { id: 'layouts', type: 'multi', labelKey: 'business.field.roomLayouts', options: ['Boardroom', 'Classroom', 'Theatre', 'U-shape'] },
      { id: 'equipment', type: 'multi', labelKey: 'business.field.conferenceEquipment', options: ['Projector', 'Video conferencing', 'Whiteboard', 'Sound system'] },
    ],
    addOnSuggestions: ['Coffee and tea service', 'Catering', 'Meeting recording', 'On-site IT support'],
  },
  'Gaming Rooms': {
    unit: 'hour',
    priceLabelKey: 'business.price.stationHour',
    fields: [
      { id: 'pcCount', type: 'number', labelKey: 'business.field.pcCount', min: 0, defaultValue: 10 },
      { id: 'consoleCount', type: 'number', labelKey: 'business.field.consoleCount', min: 0, defaultValue: 2 },
      { id: 'partyCapacity', type: 'number', labelKey: 'business.field.partyCapacity', min: 1, defaultValue: 8 },
      { id: 'amenities', type: 'multi', labelKey: 'business.field.gamingAmenities', options: ['VIP room', 'Streaming setup', 'Tournament area', 'Private party room'] },
    ],
    addOnSuggestions: ['Extra controller', 'Gaming headset', 'Energy drink', 'Snack bundle'],
  },
}

const genericBusinessCategoryProfile = {
  unit: 'hour',
  priceLabelKey: 'business.price.roomHour',
  fields: [],
  addOnSuggestions: [],
}

export function getBusinessCategoryProfile(category) {
  return businessCategoryProfiles[category] || genericBusinessCategoryProfile
}

export function getBusinessConfigurationSummary(category, configuration = {}, translate) {
  const profile = businessCategoryProfiles[category]
  if (!profile) return []

  return profile.fields.flatMap((field) => {
    const value = configuration[field.id]
    if (value === undefined || value === null || value === '' || value === false) return []
    const formattedValue = Array.isArray(value)
      ? value.join(', ')
      : value === true
        ? translate('business.enabled')
        : String(value)
    if (!formattedValue) return []
    return [`${translate(field.labelKey)}: ${formattedValue}`]
  })
}
