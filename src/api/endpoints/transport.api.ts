import { apiClient } from '@/api/client/axios'
import { TransportTrip, TransportVehicle, Driver } from '@/types'

export interface CreateTripPayload {
  propertyId?: string
  guestName: string
  roomNumber?: string
  pickupLocation: string
  dropoffLocation: string
  pickupTime: string
  passengerCount: number
  flightNumber?: string
  vehicleId?: string
  vehicleTypeRequested?: string
  fare?: number
  amount?: number
  postToFolio?: boolean
  notes?: string
}

export interface CreateVehiclePayload {
  propertyId: string
  name: string
  licensePlate: string
  category: string
  capacity: number
  status?: 'active' | 'maintenance' | 'out_of_service' | 'retired'
  make?: string
  model?: string
  vendorName?: string
}

export interface UpdateVehiclePayload {
  name?: string
  licensePlate?: string
  category?: string
  capacity?: number
  status?: 'active' | 'maintenance' | 'out_of_service' | 'retired'
  make?: string
  model?: string
  vendorName?: string
}

function normalizeVehicle(v: any): TransportVehicle {
  return {
    id: v.id || '',
    propertyId: v.propertyId ?? v.property ?? null,
    name: v.name || `${v.make || ''} ${v.model || ''}`.trim() || 'Fleet Vehicle',
    licensePlate: v.licensePlate || v.license_plate || v.plateNumber || '',
    category: v.category || v.vehicleType || 'sedan',
    capacity: Number(v.capacity ?? 4),
    status: v.status || 'active',
    make: v.make || '',
    model: v.model || '',
    vendorName: v.vendorName || v.vendor_name || '',
    vendorUserId: v.vendorUserId ?? v.vendor_user ?? null,
    plateNumber: v.licensePlate || v.license_plate || v.plateNumber || '',
    vehicleType: v.category || v.vehicleType || 'sedan',
  }
}

export const transportApi = {
  // Get dispatch trips list
  getTrips: async (params?: {
    propertyId?: string
    status?: TransportTrip['status']
  }): Promise<TransportTrip[]> => {
    const response = await apiClient.get<TransportTrip[]>('/transport/trips/', { params })
    return Array.isArray(response.data) ? response.data : []
  },

  // Create transport trip request
  createTrip: async (payload: CreateTripPayload): Promise<TransportTrip> => {
    const cleanPayload: Record<string, unknown> = { ...payload }
    if (!cleanPayload.propertyId) delete cleanPayload.propertyId
    if (!cleanPayload.vehicleId) delete cleanPayload.vehicleId
    const response = await apiClient.post<TransportTrip>('/transport/trips/', cleanPayload)
    return response.data
  },

  // Assign vehicle and driver to a trip
  dispatchTrip: async (
    tripId: string,
    vehicleId: string,
    driverId?: string
  ): Promise<TransportTrip> => {
    const body: Record<string, string> = { vehicleId }
    if (driverId) body.driverId = driverId
    const response = await apiClient.post<TransportTrip>(`/transport/trips/${tripId}/dispatch/`, body)
    return response.data
  },

  // Update trip state
  updateTripStatus: async (
    tripId: string,
    status: TransportTrip['status']
  ): Promise<TransportTrip> => {
    const response = await apiClient.patch<TransportTrip>(`/transport/trips/${tripId}/`, { status })
    return response.data
  },

  // Post trip charge to room folio
  postTripToFolio: async (
    tripId: string,
    payload?: { roomNumber?: string; amount?: number }
  ): Promise<Record<string, unknown>> => {
    const response = await apiClient.post<Record<string, unknown>>(`/transport/trips/${tripId}/folio/`, payload || {})
    return response.data
  },

  // Get fleet vehicles
  getVehicles: async (propertyId?: string): Promise<TransportVehicle[]> => {
    const response = await apiClient.get<TransportVehicle[]>('/transport/vehicles/', {
      params: propertyId ? { propertyId } : undefined,
    })
    const list = Array.isArray(response.data) ? response.data : []
    return list.map(normalizeVehicle)
  },

  // Create custom fleet vehicle
  createVehicle: async (payload: CreateVehiclePayload): Promise<TransportVehicle> => {
    const response = await apiClient.post<TransportVehicle>('/transport/vehicles/', payload)
    return normalizeVehicle(response.data)
  },

  // Update fleet vehicle
  updateVehicle: async (id: string, payload: UpdateVehiclePayload): Promise<TransportVehicle> => {
    const response = await apiClient.patch<TransportVehicle>(`/transport/vehicles/${id}/`, payload)
    return normalizeVehicle(response.data)
  },

  // Delete fleet vehicle
  deleteVehicle: async (id: string): Promise<void> => {
    await apiClient.delete(`/transport/vehicles/${id}/`)
  },

  // Get rostered drivers
  getDrivers: async (propertyId?: string): Promise<Driver[]> => {
    const response = await apiClient.get<Driver[]>('/transport/drivers/', {
      params: propertyId ? { propertyId } : undefined,
    })
    return Array.isArray(response.data) ? response.data : []
  },
}
