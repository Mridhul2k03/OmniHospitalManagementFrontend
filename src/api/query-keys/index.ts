export const QUERY_KEYS = {
  // Overview
  dashboardSummary: (propertyId: string) => ['dashboard-summary', propertyId] as const,

  // Authentication & Organization Administration
  authMe: () => ['auth', 'me'] as const,
  organization: (orgId: string) => ['organization', orgId] as const,
  orgUsers: (orgId: string, params?: unknown) => ['org-users', orgId, params ?? {}] as const,
  roleAssignments: (orgId: string) => ['role-assignments', orgId] as const,

  // Properties & PMS Inventory
  properties: (orgId?: string) => ['properties', orgId ?? 'all'] as const,
  buildings: (propertyId: string) => ['buildings', propertyId] as const,
  floors: (propertyId: string, buildingId?: string) => ['floors', propertyId, buildingId ?? 'all'] as const,
  rooms: (propertyId: string, filters?: unknown) => ['rooms', propertyId, filters ?? {}] as const,
  roomTypes: (propertyId: string) => ['room-types', propertyId] as const,
  roomAmenities: (propertyId: string) => ['room-amenities', propertyId] as const,
  ratePlans: (propertyId: string) => ['rate-plans', propertyId] as const,
  roomRates: (propertyId: string, params?: unknown) => ['room-rates', propertyId, params ?? {}] as const,
  availability: (propertyId: string, params?: unknown) => ['availability', propertyId, params ?? {}] as const,

  // Reservations, Guests & Front Desk
  reservations: (propertyId: string, filters?: unknown) => ['reservations', propertyId, filters ?? {}] as const,
  arrivals: (propertyId: string) => ['arrivals', propertyId] as const,
  departures: (propertyId: string) => ['departures', propertyId] as const,
  inHouse: (propertyId: string) => ['in-house', propertyId] as const,
  stays: (propertyId: string) => ['stays', propertyId] as const,
  guests: (orgId: string, search?: string) => ['guests', orgId, search ?? ''] as const,

  // Billing, Folios & Finance
  folios: (propertyId: string, filters?: unknown) => ['folios', propertyId, filters ?? {}] as const,
  folioDetail: (folioId: string) => ['folio-detail', folioId] as const,
  chargeEvents: (propertyId: string) => ['charge-events', propertyId] as const,
  payments: (propertyId: string, params?: unknown) => ['payments', propertyId, params ?? {}] as const,

  // Food & Beverage (POS & KDS)
  diningTables: (propertyId: string) => ['dining-tables', propertyId] as const,
  diningMenu: (propertyId: string) => ['dining-menu', propertyId] as const,
  diningOrders: (propertyId: string, filters?: unknown) => ['dining-orders', propertyId, filters ?? {}] as const,
  kot: (propertyId: string, station?: string) => ['kot', propertyId, station ?? 'all'] as const,
  kotStations: (propertyId: string) => ['kot-stations', propertyId] as const,

  // Hotel Operations
  housekeeping: (propertyId: string, filters?: unknown) => ['housekeeping', propertyId, filters ?? {}] as const,
  lostAndFound: (propertyId: string) => ['lost-and-found', propertyId] as const,
  maintenance: (propertyId: string, filters?: unknown) => ['maintenance', propertyId, filters ?? {}] as const,
  transport: (propertyId: string, filters?: unknown) => ['transport', propertyId, filters ?? {}] as const,
  transportVehicles: (propertyId: string) => ['transport-vehicles', propertyId] as const,
  transportDrivers: (propertyId: string) => ['transport-drivers', propertyId] as const,
  securityLogs: (propertyId: string) => ['security-logs', propertyId] as const,
  cloakroomTickets: (propertyId: string) => ['cloakroom-tickets', propertyId] as const,
  cloakroomSections: (propertyId: string) => ['cloakroom-sections', propertyId] as const,
  inventoryStock: (propertyId: string) => ['inventory-stock', propertyId] as const,
  inventoryMovements: (propertyId: string) => ['inventory-movements', propertyId] as const,
  purchaseOrders: (propertyId: string) => ['purchase-orders', propertyId] as const,
  spaServices: (propertyId: string) => ['spa-services', propertyId] as const,
  spaAppointments: (propertyId: string) => ['spa-appointments', propertyId] as const,
  eventVenues: (propertyId: string) => ['event-venues', propertyId] as const,
  events: (propertyId: string) => ['events', propertyId] as const,
  eventBEO: (eventId: string) => ['event-beo', eventId] as const,
  channels: (propertyId: string) => ['channels', propertyId] as const,
  channelMappings: (channelId: string) => ['channel-mappings', channelId] as const,
  hrStaff: (propertyId: string) => ['hr-staff', propertyId] as const,

  // Pricing, Loyalty, Corporate & Shareholder
  pricingRules: (propertyId: string) => ['pricing-rules', propertyId] as const,
  demandBands: (propertyId: string) => ['demand-bands', propertyId] as const,
  loyaltyTiers: (orgId: string) => ['loyalty-tiers', orgId] as const,
  loyaltyMembers: (orgId: string) => ['loyalty-members', orgId] as const,
  loyaltyReviews: (orgId: string) => ['loyalty-reviews', orgId] as const,
  executiveKPIs: (orgId: string, period?: string) => ['executive-kpis', orgId, period ?? 'month'] as const,
  executiveComparison: (orgId: string) => ['executive-comparison', orgId] as const,
  executiveTrend: (orgId: string, months?: number) => ['executive-trend', orgId, months ?? 6] as const,
  executiveRevenueMix: (orgId: string) => ['executive-revenue-mix', orgId] as const,
  shareholderProfile: () => ['shareholder-profile'] as const,
  shareholderDividends: () => ['shareholder-dividends'] as const,
  shareholderFilings: () => ['shareholder-filings'] as const,
  shareholderAssets: () => ['shareholder-assets'] as const,

  // Subscription & System
  subscriptions: (orgId: string) => ['subscriptions', orgId] as const,
  propertyPolicies: (propertyId: string) => ['property-policies', propertyId] as const,
  systemHealth: () => ['system-health'] as const,
} as const
