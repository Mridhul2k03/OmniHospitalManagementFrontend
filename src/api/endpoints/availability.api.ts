import { apiClient } from '@/api/client/axios'

export interface AvailableRoomItem {
  id: string
  room_id: string
  room_number: string
  room_type_id: string
  room_type_name: string
  floor_id: string | null
  floor_name: string | null
  floor_number: number | null
  status: string
  nightly_rate: number
  total_nights: number
  estimated_total: number
  created_at: string | null
  is_default: boolean
}

export interface AvailableRoomTypeItem {
  room_type_id: string
  name: string
  code: string
  base_occupancy: number
  max_occupancy: number
  nightly_rate: number
  total_nights: number
  estimated_total: number
}

export interface AvailabilitySearchResponse {
  success: boolean
  property_id: string
  check_in: string
  check_out: string
  total_nights: number
  available_room_types: AvailableRoomTypeItem[]
  available_rooms: AvailableRoomItem[]
  default_room_id: string | null
  default_room: AvailableRoomItem | null
}

export interface AvailabilitySearchParams {
  property_id: string
  check_in: string
  check_out: string
  adults?: number
  room_type_id?: string
}

/**
 * Normalize a date string to YYYY-MM-DD (avoiding DD-MM-YYYY formats).
 */
export function formatDateYYYYMMDD(value: string): string {
  const trimmed = value.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
  const ddmmyyyy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(trimmed)
  if (ddmmyyyy) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`
  }
  const parsed = new Date(trimmed)
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0]
  }
  return trimmed
}

export const availabilityApi = {
  searchAvailability: async (params: AvailabilitySearchParams): Promise<AvailabilitySearchResponse> => {
    const queryParams: Record<string, string | number> = {
      property_id: params.property_id,
      check_in: formatDateYYYYMMDD(params.check_in),
      check_out: formatDateYYYYMMDD(params.check_out),
      adults: Math.max(1, params.adults ?? 1),
    }
    if (params.room_type_id) {
      queryParams.room_type_id = params.room_type_id
    }

    const response = await apiClient.get<AvailabilitySearchResponse>('/availability/search/', {
      params: queryParams,
    })

    const raw = response.data
    return {
      success: raw?.success ?? true,
      property_id: raw?.property_id ?? params.property_id,
      check_in: raw?.check_in ?? queryParams.check_in as string,
      check_out: raw?.check_out ?? queryParams.check_out as string,
      total_nights: Number(raw?.total_nights ?? 0),
      available_room_types: Array.isArray(raw?.available_room_types) ? raw.available_room_types : [],
      available_rooms: Array.isArray(raw?.available_rooms) ? raw.available_rooms : [],
      default_room_id: raw?.default_room_id ?? null,
      default_room: raw?.default_room ?? null,
    }
  },
}
