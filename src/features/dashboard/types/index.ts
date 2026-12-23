export interface ClientDashboardMetrics {
  totalRooms: number
  availableRooms: number
  occupiedRooms: number
  occupancyPercent: number | null
  arrivalsCount: number
  departuresCount: number
  inHouseCount: number
  totalRevenue: number
  outstandingBalance: number
  housekeepingPending: number
  housekeepingInProgress: number
  maintenanceOpen: number
  maintenanceUrgent: number
}

export interface ClientDashboardDataState {
  metrics: ClientDashboardMetrics
  hasAnyData: boolean
  hasErrors: boolean
  isLoading: boolean
  refetch: () => void
}
