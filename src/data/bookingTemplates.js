const hourlyTimeSlots = [
  '08:00', '09:00', '10:00', '11:00', '12:00', '13:00',
  '14:00', '15:00', '16:00', '17:00', '18:00', '19:00',
  '20:00', '21:00',
]

const appointmentTimeSlots = [
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
]

const gamingSnackAddOns = [
  { id: 'bottled-water', labelKey: 'booking.addOn.water', priceUzs: 8000, quantity: true },
  { id: 'cola', labelKey: 'booking.addOn.cola', priceUzs: 15000, quantity: true },
  { id: 'energy-drink', labelKey: 'booking.addOn.energyDrink', priceUzs: 22000, quantity: true },
  { id: 'chips', labelKey: 'booking.addOn.chips', priceUzs: 12000, quantity: true },
  { id: 'popcorn', labelKey: 'booking.addOn.popcorn', priceUzs: 18000, quantity: true },
  { id: 'sandwich', labelKey: 'booking.addOn.sandwich', priceUzs: 30000, quantity: true },
  { id: 'instant-noodles', labelKey: 'booking.addOn.instantNoodles', priceUzs: 20000, quantity: true },
]

export const bookingTemplates = {
  hourly_space: {
    subUnitLabelKey: 'booking.subUnit',
    subUnits: [
      { id: 'unit-1', labelKey: 'booking.unit.field1' },
      { id: 'vip-room', labelKey: 'booking.unit.vipRoom' },
    ],
    timeSlots: hourlyTimeSlots,
    durationOptions: [1, 2, 3, 4],
    partyRange: null,
    partyLabelKey: 'booking.players',
    addOns: [],
  },
  appointment: {
    specialistLabelKey: 'booking.specialist',
    specialists: [
      {
        id: 'aziza-karimova',
        name: 'Aziza Karimova',
        rating: 4.9,
        image: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=160&q=80',
      },
      {
        id: 'madina-saidova',
        name: 'Madina Saidova',
        rating: 4.8,
        image: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=160&q=80',
      },
      {
        id: 'rustam-aliyev',
        name: 'Rustam Aliyev',
        rating: 4.9,
        image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80',
      },
    ],
    services: [
      { id: 'standard', labelKey: 'booking.service.standard', priceFactor: 1, durationMinutes: 45 },
      { id: 'premium', labelKey: 'booking.service.premium', priceFactor: 1.5, durationMinutes: 60 },
      { id: 'express', labelKey: 'booking.service.express', priceFactor: 0.65, durationMinutes: 30 },
    ],
    fields: [],
    timeSlots: appointmentTimeSlots,
  },
  daily_stay: {
    checkInLabelKey: 'booking.checkIn',
    checkOutLabelKey: 'booking.checkOut',
    durationLabelKey: 'booking.stayLength',
    baseUnitLabelKey: 'explore.unit.night',
    tiers: [
      { id: 'standard', labelKey: 'booking.tier.standard', priceFactor: 1 },
      { id: 'comfort', labelKey: 'booking.tier.comfort', priceFactor: 1.35 },
      { id: 'premium', labelKey: 'booking.tier.premium', priceFactor: 1.8 },
    ],
    partyRange: { min: 1, max: 12 },
    partyLabelKey: 'booking.guestCount',
    addOns: [],
    additionalDriverPriceUzs: 50000,
  },
  table_lounge: {
    seatingAreas: [
      { id: 'main-hall', labelKey: 'booking.area.mainHall' },
      { id: 'terrace', labelKey: 'booking.area.terrace' },
      { id: 'private-room', labelKey: 'booking.area.privateRoom' },
    ],
    timeSlots: ['11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'],
    partyRange: { min: 1, max: 20 },
    partyLabelKey: 'booking.guestCount',
    packages: [],
  },
  menu_order: {
    fulfillmentOptions: [
      { id: 'dine-in', labelKey: 'booking.orderType.dineIn' },
      { id: 'pickup', labelKey: 'booking.orderType.pickup' },
    ],
    timeSlots: ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00'],
    menuItems: [
      {
        id: 'espresso',
        categoryKey: 'booking.menu.drinks',
        labelKey: 'booking.menu.espresso',
        priceUzs: 18000,
        sizeOptions: [
          { id: 'single', labelKey: 'booking.size.single', priceUzs: 0 },
          { id: 'double', labelKey: 'booking.size.double', priceUzs: 8000 },
        ],
        modifiers: [
          { id: 'extra-shot', labelKey: 'booking.modifier.extraShot', priceUzs: 8000 },
        ],
      },
      {
        id: 'cappuccino',
        categoryKey: 'booking.menu.drinks',
        labelKey: 'booking.menu.cappuccino',
        priceUzs: 25000,
        sizeOptions: [
          { id: 'regular', labelKey: 'booking.size.regular', priceUzs: 0 },
          { id: 'large', labelKey: 'booking.size.large', priceUzs: 8000 },
        ],
        modifiers: [
          { id: 'oat-milk', labelKey: 'booking.modifier.oatMilk', priceUzs: 6000 },
          { id: 'extra-shot', labelKey: 'booking.modifier.extraShot', priceUzs: 8000 },
        ],
      },
      {
        id: 'latte',
        categoryKey: 'booking.menu.drinks',
        labelKey: 'booking.menu.latte',
        priceUzs: 28000,
        sizeOptions: [
          { id: 'regular', labelKey: 'booking.size.regular', priceUzs: 0 },
          { id: 'large', labelKey: 'booking.size.large', priceUzs: 9000 },
        ],
        modifiers: [
          { id: 'oat-milk', labelKey: 'booking.modifier.oatMilk', priceUzs: 6000 },
          { id: 'extra-shot', labelKey: 'booking.modifier.extraShot', priceUzs: 8000 },
        ],
      },
      {
        id: 'croissant',
        categoryKey: 'booking.menu.food',
        labelKey: 'booking.menu.croissant',
        priceUzs: 22000,
        sizeOptions: [],
        modifiers: [
          { id: 'warmed', labelKey: 'booking.modifier.warmed', priceUzs: 0 },
        ],
      },
      {
        id: 'cheesecake',
        categoryKey: 'booking.menu.food',
        labelKey: 'booking.menu.cheesecake',
        priceUzs: 35000,
        sizeOptions: [],
        modifiers: [],
      },
      {
        id: 'club-sandwich',
        categoryKey: 'booking.menu.food',
        labelKey: 'booking.menu.sandwich',
        priceUzs: 45000,
        sizeOptions: [],
        modifiers: [
          { id: 'no-onion', labelKey: 'booking.modifier.noOnion', priceUzs: 0 },
          { id: 'extra-cheese', labelKey: 'booking.modifier.extraCheese', priceUzs: 7000 },
        ],
      },
    ],
  },
  ticketed_show: {
    movies: [
      { id: 'city-lights', labelKey: 'booking.movie.cityLights', durationMinutes: 112 },
      { id: 'last-orbit', labelKey: 'booking.movie.lastOrbit', durationMinutes: 126 },
      { id: 'family-adventure', labelKey: 'booking.movie.familyAdventure', durationMinutes: 98 },
    ],
    showTimes: ['11:00', '13:30', '16:00', '18:30', '21:00'],
    ticketTypes: [
      { id: 'standard', labelKey: 'booking.ticket.standard', priceFactor: 1 },
      { id: 'premium', labelKey: 'booking.ticket.premium', priceFactor: 1.5 },
      { id: 'vip', labelKey: 'booking.ticket.vip', priceFactor: 2 },
    ],
    ticketRange: { min: 1, max: 10 },
    addOns: [
      { id: 'popcorn', labelKey: 'booking.concession.popcorn', priceUzs: 25000 },
      { id: 'drink', labelKey: 'booking.concession.drink', priceUzs: 18000 },
    ],
  },
}

export const bookingTemplateByCategory = {
  'Football Fields': {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.pitch',
      subUnits: [
        { id: 'field-1', labelKey: 'booking.unit.field1' },
        { id: 'field-2', labelKey: 'booking.unit.field2' },
        { id: 'indoor-pitch', labelKey: 'booking.unit.indoorPitch' },
        { id: 'vip-pitch', labelKey: 'booking.unit.vipPitch' },
      ],
      partyRange: { min: 2, max: 22 },
      partyLabelKey: 'booking.playerCount',
      addOns: [
        { id: 'football-kit', labelKey: 'booking.addOn.footballKit', priceUzs: 70000 },
        { id: 'bibs', labelKey: 'booking.addOn.bibs', priceUzs: 25000 },
        { id: 'referee', labelKey: 'booking.addOn.referee', priceUzs: 80000 },
      ],
    },
  },
  'Gaming Rooms': {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.gamingSetup',
      subUnits: [
        { id: 'pc-zone', labelKey: 'booking.unit.pcZone' },
        { id: 'vip-room', labelKey: 'booking.unit.vipRoom' },
        { id: 'console-zone', labelKey: 'booking.unit.consoleZone' },
        { id: 'ps5-booth', labelKey: 'booking.unit.ps5Booth' },
      ],
      partyRange: { min: 1, max: 8 },
      partyLabelKey: 'booking.playerCount',
      addOns: [
        ...gamingSnackAddOns,
        { id: 'second-controller', labelKey: 'booking.addOn.controller', priceUzs: 15000 },
        { id: 'headset', labelKey: 'booking.addOn.headset', priceUzs: 10000 },
      ],
    },
  },
  'Tennis Courts': {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.court',
      subUnits: [
        { id: 'court-1', labelKey: 'booking.unit.court1' },
        { id: 'court-2', labelKey: 'booking.unit.court2' },
        { id: 'indoor-court', labelKey: 'booking.unit.indoorCourt' },
      ],
      partyRange: { min: 1, max: 4 },
      partyLabelKey: 'booking.playerCount',
      addOns: [
        { id: 'racket', labelKey: 'booking.addOn.racket', priceUzs: 30000 },
        { id: 'balls', labelKey: 'booking.addOn.tennisBalls', priceUzs: 15000 },
        { id: 'coach', labelKey: 'booking.addOn.coach', priceUzs: 100000 },
      ],
    },
  },
  'Swimming Pools': {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.pool',
      subUnits: [
        { id: 'main-pool', labelKey: 'booking.unit.mainPool' },
        { id: 'lane-1', labelKey: 'booking.unit.lane1' },
        { id: 'kids-pool', labelKey: 'booking.unit.kidsPool' },
      ],
      partyRange: { min: 1, max: 20 },
      partyLabelKey: 'booking.swimmerCount',
      addOns: [
        { id: 'towel', labelKey: 'booking.addOn.towel', priceUzs: 12000 },
        { id: 'locker', labelKey: 'booking.addOn.locker', priceUzs: 10000 },
        { id: 'sauna', labelKey: 'booking.addOn.sauna', priceUzs: 45000 },
      ],
    },
  },
  'Conference Rooms': {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.room',
      subUnits: [
        { id: 'meeting-room-a', labelKey: 'booking.unit.meetingRoomA' },
        { id: 'boardroom', labelKey: 'booking.unit.boardroom' },
        { id: 'training-hall', labelKey: 'booking.unit.trainingHall' },
        { id: 'vip-room', labelKey: 'booking.unit.vipRoom' },
      ],
      partyRange: { min: 1, max: 60 },
      partyLabelKey: 'booking.attendeeCount',
      addOns: [
        { id: 'projector', labelKey: 'booking.addOn.projector', priceUzs: 75000 },
        { id: 'video-conference', labelKey: 'booking.addOn.videoConference', priceUzs: 120000 },
        { id: 'coffee-service', labelKey: 'booking.addOn.coffeeService', priceUzs: 60000 },
      ],
    },
  },
  'Auto Services': {
    type: 'appointment',
    overrides: {
      specialistLabelKey: 'booking.mechanic',
      fields: [
        { id: 'vehicle', labelKey: 'booking.vehicle', placeholderKey: 'booking.vehiclePlaceholder', required: true },
      ],
      services: [
        { id: 'diagnostics', labelKey: 'booking.service.diagnostics', priceFactor: 0.5, durationMinutes: 30 },
        { id: 'oil-change', labelKey: 'booking.service.oilChange', priceFactor: 1, durationMinutes: 60 },
        { id: 'repair', labelKey: 'booking.service.repair', priceFactor: 2, durationMinutes: 120 },
        { id: 'exterior-wash', labelKey: 'booking.service.exteriorWash', priceFactor: 0.7, durationMinutes: 30 },
        { id: 'full-wash', labelKey: 'booking.service.fullWash', priceFactor: 1.1, durationMinutes: 60 },
        { id: 'car-polish', labelKey: 'booking.service.carPolish', priceFactor: 2.5, durationMinutes: 120 },
        { id: 'window-tinting', labelKey: 'booking.service.windowTinting', priceFactor: 3.5, durationMinutes: 180 },
        { id: 'interior-disinfection', labelKey: 'booking.service.interiorDisinfection', priceFactor: 1.2, durationMinutes: 45 },
        { id: 'interior-detailing', labelKey: 'booking.service.interiorDetailing', priceFactor: 2, durationMinutes: 120 },
        { id: 'brake-service', labelKey: 'booking.service.brakeService', priceFactor: 1.4, durationMinutes: 90 },
        { id: 'tire-service', labelKey: 'booking.service.tireService', priceFactor: 1.1, durationMinutes: 60 },
      ],
    },
  },
  'Auto Repair': {
    type: 'appointment',
    overrides: {
      specialistLabelKey: 'booking.mechanic',
      fields: [
        { id: 'vehicle', labelKey: 'booking.vehicle', placeholderKey: 'booking.vehiclePlaceholder', required: true },
      ],
      services: [
        { id: 'diagnostics', labelKey: 'booking.service.diagnostics', priceFactor: 0.5, durationMinutes: 30 },
        { id: 'oil-change', labelKey: 'booking.service.oilChange', priceFactor: 1, durationMinutes: 60 },
        { id: 'repair', labelKey: 'booking.service.repair', priceFactor: 2, durationMinutes: 120 },
      ],
    },
  },
  Barbershops: {
    type: 'appointment',
    overrides: {
      services: [
        { id: 'haircut', labelKey: 'booking.service.haircut', priceFactor: 1, durationMinutes: 45 },
        { id: 'kids-haircut', labelKey: 'booking.service.kidsHaircut', priceFactor: 0.8, durationMinutes: 30 },
        { id: 'beard-trim', labelKey: 'booking.service.beardTrim', priceFactor: 0.6, durationMinutes: 30 },
        { id: 'haircut-beard', labelKey: 'booking.service.haircutBeard', priceFactor: 1.4, durationMinutes: 60 },
        { id: 'hair-color', labelKey: 'booking.service.hairColor', priceFactor: 1.8, durationMinutes: 120 },
        { id: 'keratin-straightening', labelKey: 'booking.service.keratinStraightening', priceFactor: 3.2, durationMinutes: 150 },
      ],
      choiceGroups: [
        {
          id: 'haircut-style',
          labelKey: 'booking.barber.haircutStyle',
          required: true,
          requiredWhenServices: ['haircut', 'kids-haircut', 'haircut-beard'],
          options: [
            { id: 'classic', labelKey: 'booking.barber.style.classic' },
            { id: 'fade', labelKey: 'booking.barber.style.fade' },
            { id: 'taper', labelKey: 'booking.barber.style.taper' },
            { id: 'textured', labelKey: 'booking.barber.style.textured' },
          ],
        },
        {
          id: 'hair-length',
          labelKey: 'booking.barber.hairLength',
          required: true,
          requiredWhenServices: ['haircut', 'kids-haircut', 'haircut-beard'],
          options: [
            { id: 'short', labelKey: 'booking.barber.length.short' },
            { id: 'medium', labelKey: 'booking.barber.length.medium' },
            { id: 'long', labelKey: 'booking.barber.length.long' },
          ],
        },
        {
          id: 'beard-style',
          labelKey: 'booking.barber.beardStyle',
          required: true,
          requiredWhenServices: ['beard-trim', 'haircut-beard'],
          options: [
            { id: 'natural', labelKey: 'booking.barber.beard.natural' },
            { id: 'defined', labelKey: 'booking.barber.beard.defined' },
            { id: 'short', labelKey: 'booking.barber.beard.short' },
          ],
        },
        {
          id: 'hair-color',
          labelKey: 'booking.barber.colorPreference',
          required: true,
          requiredWhenServices: ['hair-color'],
          options: [
            { id: 'natural', labelKey: 'booking.barber.color.natural' },
            { id: 'darker', labelKey: 'booking.barber.color.darker' },
            { id: 'lighter', labelKey: 'booking.barber.color.lighter' },
            { id: 'highlights', labelKey: 'booking.barber.color.highlights' },
            { id: 'custom', labelKey: 'booking.barber.color.custom' },
          ],
        },
      ],
      addOns: [
        { id: 'hair-styling', labelKey: 'booking.addOn.hairStyling', priceUzs: 35000 },
        { id: 'hot-towel', labelKey: 'booking.addOn.hotTowel', priceUzs: 15000 },
      ],
    },
  },
  'SPA & Wellness': {
    type: 'appointment',
    overrides: {
      services: [
        { id: 'massage', labelKey: 'booking.service.massage', priceFactor: 1, durationMinutes: 60 },
        { id: 'facial', labelKey: 'booking.service.facial', priceFactor: 1.2, durationMinutes: 50 },
        { id: 'sauna', labelKey: 'booking.service.sauna', priceFactor: 0.7, durationMinutes: 45 },
      ],
    },
  },
  'Beauty Salons': {
    type: 'appointment',
    overrides: {
      services: [
        { id: 'manicure', labelKey: 'booking.service.manicure', priceFactor: 0.8, durationMinutes: 45 },
        { id: 'hair-color', labelKey: 'booking.service.hairColor', priceFactor: 1.8, durationMinutes: 120 },
        { id: 'skin-care', labelKey: 'booking.service.skinCare', priceFactor: 1.2, durationMinutes: 60 },
      ],
    },
  },
  Clinics: {
    type: 'appointment',
    overrides: {
      specialistLabelKey: 'booking.doctor',
      services: [
        { id: 'consultation', labelKey: 'booking.service.consultation', priceFactor: 0.8, durationMinutes: 30 },
        { id: 'checkup', labelKey: 'booking.service.checkup', priceFactor: 1, durationMinutes: 45 },
        { id: 'follow-up', labelKey: 'booking.service.followUp', priceFactor: 0.6, durationMinutes: 20 },
      ],
    },
  },
  Dentists: {
    type: 'appointment',
    overrides: {
      specialistLabelKey: 'booking.dentist',
      services: [
        { id: 'dental-checkup', labelKey: 'booking.service.dentalCheckup', priceFactor: 0.8, durationMinutes: 30 },
        { id: 'cleaning', labelKey: 'booking.service.cleaning', priceFactor: 1.2, durationMinutes: 45 },
        { id: 'dental-treatment', labelKey: 'booking.service.dentalTreatment', priceFactor: 2, durationMinutes: 60 },
      ],
    },
  },
  Cinemas: 'ticketed_show',
  Hotels: {
    type: 'daily_stay',
    overrides: {
      tiers: [
        { id: 'standard', labelKey: 'booking.tier.standardRoom', priceFactor: 1 },
        { id: 'deluxe', labelKey: 'booking.tier.deluxeRoom', priceFactor: 1.35 },
        { id: 'suite', labelKey: 'booking.tier.suite', priceFactor: 1.8 },
      ],
      addOns: [
        { id: 'breakfast', labelKey: 'booking.addOn.breakfast', priceUzs: 80000, perDay: true },
        { id: 'parking', labelKey: 'booking.addOn.parking', priceUzs: 30000, perDay: true },
      ],
    },
  },
  'Tea Houses': {
    type: 'table_lounge',
    overrides: {
      seatingAreas: [
        { id: 'tapchan', labelKey: 'booking.area.tapchan' },
        { id: 'family-room', labelKey: 'booking.area.familyRoom' },
        { id: 'private-room', labelKey: 'booking.area.privateRoom' },
        { id: 'ayvon', labelKey: 'booking.area.ayvon' },
      ],
      packages: [
        { id: 'classic-tea', labelKey: 'booking.package.classicTea', priceUzs: 30000, perGuest: true },
        { id: 'samovar', labelKey: 'booking.package.samovar', priceUzs: 90000, perGuest: false },
        { id: 'tea-sweets', labelKey: 'booking.package.teaSweets', priceUzs: 45000, perGuest: true },
      ],
    },
  },
  Restaurants: {
    type: 'table_lounge',
    overrides: {
      tableSizes: [
        { id: '2', capacity: 2 },
        { id: '4', capacity: 4 },
        { id: '6', capacity: 6 },
        { id: '8', capacity: 8 },
        { id: '10', capacity: 10 },
        { id: 'custom', labelKey: 'booking.tableSize.custom' },
      ],
      tableTypes: [
        { id: 'standard', labelKey: 'booking.tableType.standard' },
        { id: 'family', labelKey: 'booking.tableType.family' },
      ],
      seatingAreas: [
        { id: 'main-dining', labelKey: 'booking.area.mainDining' },
        { id: 'terrace', labelKey: 'booking.area.terrace' },
        { id: 'window-table', labelKey: 'booking.area.windowTable' },
      ],
    },
  },
  Cafes: 'menu_order',
  'Computer Clubs': {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.gamingSetup',
      subUnits: [
        { id: 'pc-zone', labelKey: 'booking.unit.pcZone' },
        { id: 'vip-room', labelKey: 'booking.unit.vipRoom' },
      ],
      partyRange: { min: 1, max: 8 },
      partyLabelKey: 'booking.playerCount',
      addOns: gamingSnackAddOns,
    },
  },
  'Gaming & PS5': {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.gamingSetup',
      subUnits: [
        { id: 'console-zone', labelKey: 'booking.unit.consoleZone' },
        { id: 'ps5-booth', labelKey: 'booking.unit.ps5Booth' },
        { id: 'vip-room', labelKey: 'booking.unit.vipRoom' },
      ],
      partyRange: { min: 1, max: 4 },
      partyLabelKey: 'booking.playerCount',
      addOns: [
        ...gamingSnackAddOns,
        { id: 'second-controller', labelKey: 'booking.addOn.controller', priceUzs: 15000 },
      ],
    },
  },
  Billiards: {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.table',
      subUnits: [
        { id: 'pool-table', labelKey: 'booking.unit.poolTable' },
        { id: 'snooker-table', labelKey: 'booking.unit.snookerTable' },
        { id: 'vip-room', labelKey: 'booking.unit.vipRoom' },
      ],
    },
  },
  Bowling: {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.lane',
      subUnits: [{ id: 'lane-1', labelKey: 'booking.unit.lane1' }, { id: 'lane-2', labelKey: 'booking.unit.lane2' }],
      partyRange: { min: 1, max: 8 },
      partyLabelKey: 'booking.playerCount',
    },
  },
  Karaoke: {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.karaokeRoom',
      subUnits: [
        { id: 'small-room', labelKey: 'booking.unit.smallRoom' },
        { id: 'family-room', labelKey: 'booking.unit.familyRoom' },
        { id: 'vip-room', labelKey: 'booking.unit.vipRoom' },
      ],
      partyRange: { min: 1, max: 15 },
      partyLabelKey: 'booking.guestCount',
    },
  },
  'Car Wash': {
    type: 'appointment',
    overrides: {
      specialists: [],
      subUnitLabelKey: 'booking.washBay',
      subUnits: [
        { id: 'wash-bay-1', labelKey: 'booking.unit.washBay1' },
        { id: 'wash-bay-2', labelKey: 'booking.unit.washBay2' },
        { id: 'detailing-bay', labelKey: 'booking.unit.detailingBay' },
      ],
      fields: [],
      services: [
        { id: 'exterior-wash', labelKey: 'booking.service.exteriorWash', priceFactor: 0.7, durationMinutes: 30 },
        { id: 'full-wash', labelKey: 'booking.service.fullWash', priceFactor: 1, durationMinutes: 60 },
        { id: 'car-polish', labelKey: 'booking.service.carPolish', priceFactor: 1.8, durationMinutes: 120 },
      ],
    },
  },
  'Photo Studios': {
    type: 'hourly_space',
    overrides: {
      subUnitLabelKey: 'booking.studio',
      subUnits: [
        { id: 'portrait-studio', labelKey: 'booking.unit.portraitStudio' },
        { id: 'cyclorama', labelKey: 'booking.unit.cyclorama' },
        { id: 'podcast-room', labelKey: 'booking.unit.podcastRoom' },
      ],
    },
  },
  Dachas: {
    type: 'daily_stay',
    overrides: {
      tiers: [
        { id: 'small-house', labelKey: 'booking.tier.smallHouse', priceFactor: 1 },
        { id: 'family-house', labelKey: 'booking.tier.familyHouse', priceFactor: 1.5 },
        { id: 'pool-house', labelKey: 'booking.tier.poolHouse', priceFactor: 2 },
      ],
      addOns: [
        { id: 'grill', labelKey: 'booking.addOn.grill', priceUzs: 100000 },
        { id: 'sauna', labelKey: 'booking.addOn.sauna', priceUzs: 150000, perDay: true },
      ],
    },
  },
  Resorts: {
    type: 'daily_stay',
    overrides: {
      tiers: [
        { id: 'standard-room', labelKey: 'booking.tier.standardRoom', priceFactor: 1 },
        { id: 'family-suite', labelKey: 'booking.tier.familySuite', priceFactor: 1.5 },
        { id: 'villa', labelKey: 'booking.tier.villa', priceFactor: 2.2 },
      ],
      addOns: [
        { id: 'breakfast', labelKey: 'booking.addOn.breakfast', priceUzs: 80000, perDay: true },
        { id: 'spa-access', labelKey: 'booking.addOn.spaAccess', priceUzs: 120000, perDay: true },
      ],
    },
  },
  'Car Rental': {
    type: 'daily_stay',
    party: 'drivers',
    overrides: {
      checkInLabelKey: 'booking.pickupDate',
      checkOutLabelKey: 'booking.returnDate',
      durationLabelKey: 'booking.rentalLength',
      baseUnitLabelKey: 'booking.perDay',
      partyRange: { min: 1, max: 5 },
      partyLabelKey: 'booking.driverCount',
      tiers: [
        { id: 'compact', labelKey: 'booking.vehicleClass.compact', priceFactor: 1 },
        { id: 'sedan', labelKey: 'booking.vehicleClass.sedan', priceFactor: 1.35 },
        { id: 'suv', labelKey: 'booking.vehicleClass.suv', priceFactor: 1.8 },
      ],
    },
  },
  'Equipment Rental': {
    type: 'daily_stay',
    overrides: {
      checkInLabelKey: 'booking.pickupDate',
      checkOutLabelKey: 'booking.returnDate',
      durationLabelKey: 'booking.rentalLength',
      baseUnitLabelKey: 'booking.perDay',
      partyRange: null,
      tiers: [
        { id: 'bicycle', labelKey: 'booking.rental.bicycle', priceFactor: 1 },
        { id: 'camping-kit', labelKey: 'booking.rental.campingKit', priceFactor: 2 },
        { id: 'camera-kit', labelKey: 'booking.rental.cameraKit', priceFactor: 3 },
      ],
      addOns: [
        { id: 'helmet', labelKey: 'booking.addOn.helmet', priceUzs: 20000, perDay: true },
        { id: 'insurance', labelKey: 'booking.addOn.insurance', priceUzs: 30000, perDay: true },
      ],
    },
  },
  'VIP Lounges': {
    type: 'table_lounge',
    overrides: {
      seatingAreas: [
        { id: 'vip-cabin', labelKey: 'booking.area.vipCabin' },
        { id: 'private-lounge', labelKey: 'booking.area.privateLounge' },
        { id: 'terrace', labelKey: 'booking.area.terrace' },
      ],
    },
  },
}

export function getBookingTemplateForCategory(category) {
  const mapping = bookingTemplateByCategory[category] || 'hourly_space'
  const type = typeof mapping === 'string' ? mapping : mapping.type
  const overrides = typeof mapping === 'string' ? {} : mapping.overrides || {}

  return {
    type,
    template: { ...bookingTemplates[type], ...overrides },
    party: typeof mapping === 'string' ? 'guests' : mapping.party || 'guests',
  }
}
