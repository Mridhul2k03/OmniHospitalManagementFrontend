import { apiClient } from '@/api/client/axios'
import { formatDateYYYYMMDD } from '@/api/endpoints/availability.api'
import { Reservation, ReservationStatus } from '@/types'

export interface ReservationFilterParams {
  status?: ReservationStatus
  checkInFrom?: string
  checkInTo?: string
  search?: string
  page?: number
  pageSize?: number
}

export interface CheckInPayload {
  assignedRoomId: string
  keyCardCount?: number
  idDocumentType?: string
  idDocumentNumber?: string
  signatureDataUrl?: string
  specialNotes?: string
}

export interface CheckOutPayload {
  settlementMethod: string
  notes?: string
}

export interface WalkInBookingPayload {
  propertyId?: string
  guest: {
    firstName: string
    lastName: string
    email?: string
    phone?: string
  }
  roomId?: string
  roomTypeId?: string
  checkInDate: string // YYYY-MM-DD
  checkOutDate: string // YYYY-MM-DD
  checkInTime?: string // HH:mm
  checkOutTime?: string // HH:mm
  roomNumber?: string
  channel?: 'direct' | 'ota' | 'corporate' | 'walk_in' | string
  totalAdults?: number
  total_adults?: number
  total_children?: number
  special_requests?: string
  totalAmount?: number
  autoCheckIn?: boolean
  idempotency_key?: string
}

export interface WalkInCreatePayload {
  propertyId: string
  guest: {
    firstName: string
    lastName: string
    email: string
    phone: string
  }
  roomId?: string
  roomTypeId?: string
  checkInDate: string
  checkOutDate: string
  checkInTime?: string
  checkOutTime?: string
  totalAdults?: number
  channel: 'walk_in'
  autoCheckIn: boolean
  idempotency_key: string
}

export interface ModifyReservationPayload {
  check_in_date?: string
  check_out_date?: string
  check_in_time?: string
  check_out_time?: string
  room_type_id?: string
  room_id?: string | null
  total_adults?: number
  total_children?: number
  source?: string
  channel?: string
  special_requests?: string
}

export interface DigitalCheckInPayload {
  confirmationCode: string
  firstName?: string
  lastName?: string
  idType?: string
  idNumber?: string
  idDocumentBase64?: string
  idDocumentName?: string
  signatureBase64: string
  estimatedArrivalTime?: string
}

const normalizeReservation = (r: any): Reservation => {
  const guest = r.guest && typeof r.guest === 'object' && r.guest.firstName ? r.guest : {
    id: r.guest?.id || r.guest || '',
    firstName: r.guest?.first_name || (r.guest_name ? r.guest_name.split(' ')[0] : 'Guest'),
    lastName: r.guest?.last_name || (r.guest_name ? r.guest_name.split(' ').slice(1).join(' ') : ''),
    email: r.guest?.email || '',
    phone: r.guest?.phone_number || r.guest?.phone || '',
    idType: (r.guest?.id_document_type?.toLowerCase() || 'passport') as any,
    idNumber: r.guest?.id_document_number || '',
    country: r.guest?.nationality || '',
    vipStatus: (r.guest?.vip_tier?.toLowerCase() || 'standard') as any,
    totalStays: r.guest?.total_stays ?? 0,
    totalSpend: r.guest?.total_spend ?? 0,
  }

  const firstRoom = Array.isArray(r.reservation_rooms) && r.reservation_rooms.length > 0 ? r.reservation_rooms[0] : null
  const roomNumber = r.roomNumber || r.room_number || firstRoom?.room_number || ''
  const roomTypeName = r.roomTypeName || r.room_type_name || firstRoom?.room_type_name || ''
  const roomTypeId = r.roomTypeId || r.room_type || firstRoom?.room_type || ''

  return {
    id: r.id || '',
    code: r.code || r.confirmation_code || '',
    propertyId: r.propertyId || r.property || '',
    propertyName: r.propertyName || r.property_name || '',
    guest,
    roomTypeId,
    roomTypeName,
    roomId: r.roomId || firstRoom?.allocated_room,
    roomNumber,
    checkInDate: r.checkInDate || r.check_in_date || '',
    checkOutDate: r.checkOutDate || r.check_out_date || '',
    checkInTime: (r.checkInTime || r.check_in_time || '').slice(0, 5),
    checkOutTime: (r.checkOutTime || r.check_out_time || '').slice(0, 5),
    nightsCount: r.nightsCount || r.total_nights || 0,
    adultsCount: r.adultsCount || r.total_adults || 1,
    childrenCount: r.childrenCount || r.total_children || 0,
    status: (r.status || 'confirmed').toLowerCase() as ReservationStatus,
    totalAmount: Number(r.totalAmount || r.total_amount || 0),
    paidAmount: Number(r.paidAmount || r.paid_amount || 0),
    balanceAmount: Math.max(0, Number(r.totalAmount || r.total_amount || 0) - Number(r.paidAmount || r.paid_amount || 0)),
    channel: r.channel || (r.source || 'direct').toLowerCase(),
    createdDate: r.createdDate || r.created_at || '',
    specialRequests: r.specialRequests || r.special_requests || '',
  }
}

export const reservationsApi = {
  // Get reservations list with filtering
  getReservations: async (params?: ReservationFilterParams): Promise<Reservation[]> => {
    const response = await apiClient.get<Reservation[]>('/reservations/', { params })
    const list = Array.isArray(response.data) ? response.data : ((response.data as any)?.data || (response.data as any)?.results || [])
    return list.map(normalizeReservation)
  },

  // Get reservation by confirmation code or ID
  getReservationById: async (idOrCode: string): Promise<Reservation> => {
    const response = await apiClient.get<Reservation>(`/reservations/${idOrCode}/`)
    return normalizeReservation(response.data)
  },

  // Today's arrivals
  getTodayArrivals: async (): Promise<Reservation[]> => {
    const response = await apiClient.get<Reservation[]>('/reservations/today-arrivals/')
    const list = Array.isArray(response.data) ? response.data : ((response.data as any)?.data || (response.data as any)?.results || [])
    return list.map(normalizeReservation)
  },

  // Today's departures
  getTodayDepartures: async (): Promise<Reservation[]> => {
    const response = await apiClient.get<Reservation[]>('/reservations/today-departures/')
    const list = Array.isArray(response.data) ? response.data : ((response.data as any)?.data || (response.data as any)?.results || [])
    return list.map(normalizeReservation)
  },

  // In-house guests manifest
  getInHouseGuests: async (): Promise<Reservation[]> => {
    const response = await apiClient.get<Reservation[]>('/reservations/in-house/')
    const list = Array.isArray(response.data) ? response.data : ((response.data as any)?.data || (response.data as any)?.results || [])
    return list.map(normalizeReservation)
  },

  // Walk-in booking creation (Bridges FrontDeskHub & ReservationsHub buttons)
  createWalkInBooking: async (payload: WalkInBookingPayload | WalkInCreatePayload): Promise<Reservation> => {
    const cleanPayload: Record<string, unknown> = {
      ...payload,
      checkInDate: formatDateYYYYMMDD(payload.checkInDate),
      checkOutDate: formatDateYYYYMMDD(payload.checkOutDate),
    }
    if (!cleanPayload.roomId) delete cleanPayload.roomId
    if (!cleanPayload.roomTypeId) delete cleanPayload.roomTypeId
    if (!cleanPayload.propertyId) delete cleanPayload.propertyId
    if (!cleanPayload.checkInTime) delete cleanPayload.checkInTime
    if (!cleanPayload.checkOutTime) delete cleanPayload.checkOutTime

    const response = await apiClient.post<any>('/reservations/', cleanPayload)
    return normalizeReservation((response.data as any)?.reservation || response.data)
  },

  // Create new reservation
  createReservation: async (data: Partial<Reservation>): Promise<Reservation> => {
    const response = await apiClient.post<Reservation>('/reservations/', data)
    return normalizeReservation((response.data as any)?.reservation || response.data)
  },

  // Perform operational guest check-in
  checkIn: async (reservationId: string, payload: CheckInPayload): Promise<Reservation> => {
    const response = await apiClient.post<Reservation>(`/reservations/${reservationId}/check-in/`, payload)
    return normalizeReservation((response.data as any)?.reservation || response.data)
  },

  // Front Desk physical Check-In
  checkInGuest: async (id: string, payload: { assignedRoomId?: string; keyCardsCount?: number; notes?: string }): Promise<any> => {
    const response = await apiClient.post<any>(`/reservations/${id}/check-in/`, payload)
    return (response.data as any)?.reservation || response.data
  },

  // Complete guest check-out
  checkOut: async (reservationId: string, payload: CheckOutPayload): Promise<Reservation> => {
    const response = await apiClient.post<Reservation>(`/reservations/${reservationId}/check-out/`, payload)
    return normalizeReservation((response.data as any)?.reservation || response.data)
  },

  // Front Desk departure Check-Out
  checkOutGuest: async (id: string, payload?: { settlementMethod?: string; notes?: string }): Promise<any> => {
    const response = await apiClient.post<any>(`/reservations/${id}/check-out/`, payload || {})
    return (response.data as any)?.reservation || response.data
  },

  // Digital contactless guest pre-arrival check-in (supports both signatures)
  submitDigitalCheckIn: async (
    codeOrPayload: string | DigitalCheckInPayload,
    guestData?: {
      firstName?: string
      lastName?: string
      email?: string
      phone?: string
      idType?: string
      idNumber?: string
      idDocumentBase64?: string
      idDocumentName?: string
      emergencyContact?: {
        name?: string
        phone?: string
      }
      estimatedArrivalTime?: string
      signatureBase64: string
    }
  ): Promise<{
    status: string
    message: string
    qrCode: string
    roomNumber?: string
    data?: { stay_id?: string; room_number?: string; guest_name?: string }
  }> => {
    if (typeof codeOrPayload === 'string') {
      const cleanCode = encodeURIComponent(codeOrPayload.trim())
      const response = await apiClient.post<{
        status: string
        message: string
        qrCode: string
        roomNumber?: string
        data?: { stay_id?: string; room_number?: string; guest_name?: string }
      }>(`/reservations/${cleanCode}/digital-checkin/`, guestData)
      return response.data
    } else {
      const response = await apiClient.post<{
        status: string
        message: string
        qrCode: string
        roomNumber?: string
        data?: { stay_id?: string; room_number?: string; guest_name?: string }
      }>('/reservations/digital-check-in/', codeOrPayload)
      return response.data
    }
  },

  // Cancel reservation
  cancelReservation: async (id: string, reason?: string): Promise<{ success: boolean; message: string; status: string }> => {
    const response = await apiClient.post<any>(`/reservations/${id}/cancel/`, { reason })
    return response.data
  },

  // Modify existing reservation dates, times, room assignment, guests, or notes
  modifyReservation: async (
    id: string,
    payload: ModifyReservationPayload
  ): Promise<Reservation> => {
    const response = await apiClient.post<any>(`/reservations/${id}/modify/`, payload)
    return normalizeReservation((response.data as any)?.reservation || response.data)
  },

  // Live availability search (normalized Room[] view for legacy callers)
  searchAvailability: async (params: {
    check_in: string
    check_out: string
    property_id?: string
    adults?: number
    children?: number
    room_type_id?: string
  }): Promise<any[]> => {
    const queryParams: Record<string, string | number> = {
      check_in: formatDateYYYYMMDD(params.check_in),
      check_out: formatDateYYYYMMDD(params.check_out),
      adults: Math.max(1, params.adults ?? 1),
    }
    if (params.property_id) queryParams.property_id = params.property_id
    if (params.room_type_id) queryParams.room_type_id = params.room_type_id

    const response = await apiClient.get<any>('/availability/search/', { params: queryParams })
    const rawList = Array.isArray(response.data)
      ? response.data
      : (response.data?.available_rooms || response.data?.data || response.data?.results || [])

    return rawList.map((r: any) => ({
      ...r,
      id: r.id || r.room_id,
      roomNumber: r.roomNumber || r.room_number || '',
      roomTypeId: r.roomTypeId || r.room_type_id || '',
      roomTypeName: r.roomTypeName || r.room_type_name || '',
      currentRate: Number(r.currentRate ?? r.nightly_rate ?? 0),
    }))
  },

  // Active front-office stays
  getStays: async (): Promise<any[]> => {
    const response = await apiClient.get<any>('/frontoffice/stays/')
    return Array.isArray(response.data) ? response.data : (response.data?.data || response.data?.results || [])
  },
}
