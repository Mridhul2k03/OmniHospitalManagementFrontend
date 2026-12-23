import { useCallback, useContext } from 'react'
import { useQuery } from '@tanstack/react-query'
import { TenantContext } from '@/context/TenantContext'
import { useAuth } from '@/auth/useAuth'
import { QUERY_KEYS } from '@/api/query-keys'
import { roomsApi } from '@/api/endpoints/rooms.api'
import { reservationsApi } from '@/api/endpoints/reservations.api'
import { housekeepingApi } from '@/api/endpoints/housekeeping.api'
import { maintenanceApi } from '@/api/endpoints/maintenance.api'
import { foliosApi } from '@/api/endpoints/folios.api'
import { ClientDashboardDataState, ClientDashboardMetrics } from '../types'

const EMPTY_METRICS: ClientDashboardMetrics = {
  totalRooms: 0,
  availableRooms: 0,
  occupiedRooms: 0,
  occupancyPercent: null,
  arrivalsCount: 0,
  departuresCount: 0,
  inHouseCount: 0,
  totalRevenue: 0,
  outstandingBalance: 0,
  housekeepingPending: 0,
  housekeepingInProgress: 0,
  maintenanceOpen: 0,
  maintenanceUrgent: 0,
}

export function useClientDashboard(): ClientDashboardDataState {
  const tenantContext = useContext(TenantContext)
  const activeProperty = tenantContext?.activeProperty
  const { user, hasRole } = useAuth()
  const propertyScope = activeProperty?.id || user?.assignedPropertyId || 'default'

  const canViewFinance = hasRole([
    'org_admin',
    'property_manager',
    'accountant',
    'president',
    'vice_president',
    'ceo',
    'operations_director',
    'front_desk',
  ])

  const canViewOperations = hasRole([
    'org_admin',
    'property_manager',
    'front_desk',
    'housekeeping',
    'maintenance',
    'president',
    'vice_president',
    'ceo',
    'operations_director',
  ])

  const query = useQuery({
    queryKey: QUERY_KEYS.dashboardSummary(propertyScope),
    queryFn: async () => {
      const [roomsRes, reservationsRes, hkRes, mntRes, foliosRes] = await Promise.allSettled([
        canViewOperations ? roomsApi.getRooms() : Promise.resolve([]),
        canViewOperations ? reservationsApi.getReservations() : Promise.resolve([]),
        canViewOperations ? housekeepingApi.getTasks() : Promise.resolve([]),
        canViewOperations ? maintenanceApi.getTickets() : Promise.resolve([]),
        canViewFinance ? foliosApi.getFolios() : Promise.resolve([]),
      ])

      const rooms = roomsRes.status === 'fulfilled' && Array.isArray(roomsRes.value) ? roomsRes.value : []
      const reservations =
        reservationsRes.status === 'fulfilled' && Array.isArray(reservationsRes.value) ? reservationsRes.value : []
      const hkTasks = hkRes.status === 'fulfilled' && Array.isArray(hkRes.value) ? hkRes.value : []
      const mntTickets = mntRes.status === 'fulfilled' && Array.isArray(mntRes.value) ? mntRes.value : []
      const folios = foliosRes.status === 'fulfilled' && Array.isArray(foliosRes.value) ? foliosRes.value : []

      const hadFailure =
        roomsRes.status === 'rejected' ||
        reservationsRes.status === 'rejected' ||
        hkRes.status === 'rejected' ||
        mntRes.status === 'rejected' ||
        foliosRes.status === 'rejected'

      const totalRooms = rooms.length
      const availableRooms = rooms.filter((r) => r.status === 'available').length
      const occupiedRooms = rooms.filter((r) => r.status === 'occupied').length
      const occupancyPercent = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 1000) / 10 : null

      const arrivalsCount = reservations.filter(
        (r) => r.status === 'confirmed' || r.status === 'pending' || r.status === 'checked_in'
      ).length
      const inHouseCount = reservations.filter((r) => r.status === 'in_house').length
      const departuresCount = inHouseCount

      const folioRevenue = folios.reduce((sum, f) => sum + (Number(f.totalAmount) || 0), 0)
      const reservationRevenue = reservations.reduce((sum, r) => sum + (Number(r.totalAmount) || 0), 0)
      const totalRevenue = folioRevenue > 0 ? folioRevenue : reservationRevenue
      const outstandingBalance = folios.reduce((sum, f) => sum + (Number(f.balanceDue) || 0), 0)

      const housekeepingPending = hkTasks.filter(
        (t) => t.status === 'dirty' || t.status === 'cleaning_assigned'
      ).length
      const housekeepingInProgress = hkTasks.filter(
        (t) => t.status === 'cleaning_started' || t.status === 'inspection'
      ).length

      const maintenanceOpen = mntTickets.filter(
        (t) => t.status !== 'resolved' && t.status !== 'closed' && t.status !== 'verified'
      ).length
      const maintenanceUrgent = mntTickets.filter(
        (t) =>
          (t.priority === 'urgent' || t.priority === 'high') &&
          t.status !== 'resolved' &&
          t.status !== 'closed'
      ).length

      const metrics: ClientDashboardMetrics = {
        totalRooms,
        availableRooms,
        occupiedRooms,
        occupancyPercent,
        arrivalsCount,
        departuresCount,
        inHouseCount,
        totalRevenue,
        outstandingBalance,
        housekeepingPending,
        housekeepingInProgress,
        maintenanceOpen,
        maintenanceUrgent,
      }

      const hasAnyData =
        totalRooms > 0 ||
        reservations.length > 0 ||
        hkTasks.length > 0 ||
        mntTickets.length > 0 ||
        folios.length > 0

      return { metrics, hasAnyData, hasErrors: hadFailure }
    },
    staleTime: 30_000,
  })

  const refetch = useCallback(() => {
    void query.refetch()
  }, [query])

  return {
    metrics: query.data?.metrics ?? EMPTY_METRICS,
    hasAnyData: query.data?.hasAnyData ?? false,
    hasErrors: query.data?.hasErrors ?? false,
    isLoading: query.isLoading,
    refetch,
  }
}
