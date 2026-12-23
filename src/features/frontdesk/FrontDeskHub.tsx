import React, { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTenant } from '@/context/useTenant'
import { StatCard } from '@/components/ui/stat-card'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { ReservationStatusBadge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { useToast } from '@/components/ui/toast'
import {
  Users,
  LogIn,
  LogOut,
  BedDouble,
  Sparkles,
  Wrench,
  DollarSign,
  Search,
  CheckCircle2,
  ArrowRightLeft,
  CalendarPlus,
  UserCheck,
  RefreshCw,
} from 'lucide-react'
import { Reservation } from '@/types'
import {
  availabilityApi,
  AvailableRoomItem,
  formatDateYYYYMMDD,
} from '@/api/endpoints/availability.api'
import { reservationsApi, WalkInCreatePayload } from '@/api/endpoints/reservations.api'
import { roomsApi } from '@/api/endpoints/rooms.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { sumCents, fromCents, formatMoney, createIdempotencyKey } from '@/utils/money'
import { extractApiErrorMessage } from '@/utils/errors'

const generateWalkInIdempotencyKey = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return createIdempotencyKey('walkin')
}

const getCurrentHHmm = (): string => {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

export const FrontDeskHub: React.FC = () => {
  const queryClient = useQueryClient()
  const { activeProperty } = useTenant()
  const propertyId = activeProperty.id || ''
  const { success, error: toastError } = useToast()

  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'arrivals' | 'departures' | 'in_house'>('arrivals')

  // Modals & Action States
  const [selectedRes, setSelectedRes] = useState<Reservation | null>(null)
  const [isCheckInOpen, setIsCheckInOpen] = useState(false)
  const [isTransferOpen, setIsTransferOpen] = useState(false)
  const [targetRoomId, setTargetRoomId] = useState('')
  const [confirmTransferOpen, setConfirmTransferOpen] = useState(false)

  // Walk-In Booking State
  const [isWalkInOpen, setIsWalkInOpen] = useState(false)
  const [walkInFirstName, setWalkInFirstName] = useState('')
  const [walkInLastName, setWalkInLastName] = useState('')
  const [walkInEmail, setWalkInEmail] = useState('')
  const [walkInPhone, setWalkInPhone] = useState('')
  const [manualWalkInRoomId, setManualWalkInRoomId] = useState<string | null>(null)
  const [walkInCheckIn, setWalkInCheckIn] = useState(() => new Date().toISOString().split('T')[0])
  const [walkInCheckOut, setWalkInCheckOut] = useState(
    () => new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]
  )
  const [walkInCheckInTime, setWalkInCheckInTime] = useState(() => getCurrentHHmm())
  const [walkInCheckOutTime, setWalkInCheckOutTime] = useState(
    () => activeProperty.checkOutTime || '11:00'
  )
  const [walkInAdults, setWalkInAdults] = useState(1)
  const [walkInAutoCheckIn, setWalkInAutoCheckIn] = useState(true)
  const [walkInIdempotencyKey, setWalkInIdempotencyKey] = useState(() => generateWalkInIdempotencyKey())
  const [walkInFormError, setWalkInFormError] = useState<string | null>(null)

  const reservationsQuery = useQuery({
    queryKey: QUERY_KEYS.reservations(propertyId),
    queryFn: () => reservationsApi.getReservations(),
  })

  const roomsQuery = useQuery({
    queryKey: QUERY_KEYS.rooms(propertyId),
    queryFn: () => roomsApi.getRooms(),
  })

  const normalizedWalkInCheckIn = formatDateYYYYMMDD(walkInCheckIn)
  const normalizedWalkInCheckOut = formatDateYYYYMMDD(walkInCheckOut)
  const hasValidWalkInDates =
    Boolean(normalizedWalkInCheckIn) &&
    Boolean(normalizedWalkInCheckOut) &&
    normalizedWalkInCheckOut > normalizedWalkInCheckIn

  const availabilityQuery = useQuery({
    queryKey: QUERY_KEYS.availability(propertyId, {
      check_in: normalizedWalkInCheckIn,
      check_out: normalizedWalkInCheckOut,
      adults: Math.max(1, walkInAdults),
    }),
    queryFn: () =>
      availabilityApi.searchAvailability({
        property_id: propertyId,
        check_in: normalizedWalkInCheckIn,
        check_out: normalizedWalkInCheckOut,
        adults: Math.max(1, walkInAdults),
      }),
    enabled: isWalkInOpen && Boolean(propertyId) && hasValidWalkInDates,
  })

  const reservations = reservationsQuery.data || []
  const rooms = roomsQuery.data || []
  const availableRooms = rooms.filter((r) => r.status === 'available')
  const walkInRoomOptions: AvailableRoomItem[] = useMemo(
    () => availabilityQuery.data?.available_rooms ?? [],
    [availabilityQuery.data]
  )
  const defaultAvailableRoomId = availabilityQuery.data?.default_room_id ?? null

  const walkInRoomId = useMemo(() => {
    if (
      manualWalkInRoomId !== null &&
      (manualWalkInRoomId === '' || walkInRoomOptions.some((rm) => rm.id === manualWalkInRoomId))
    ) {
      return manualWalkInRoomId
    }
    if (defaultAvailableRoomId && walkInRoomOptions.some((rm) => rm.id === defaultAvailableRoomId)) {
      return defaultAvailableRoomId
    }
    return ''
  }, [manualWalkInRoomId, defaultAvailableRoomId, walkInRoomOptions])

  const invalidatePmsCaches = () => {
    void queryClient.invalidateQueries({ queryKey: ['rooms'] })
    void queryClient.invalidateQueries({ queryKey: ['reservations'] })
    void queryClient.invalidateQueries({ queryKey: ['frontoffice'] })
    void queryClient.invalidateQueries({ queryKey: ['folios'] })
    void queryClient.invalidateQueries({ queryKey: ['availability'] })
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.arrivals(propertyId) })
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.departures(propertyId) })
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.inHouse(propertyId) })
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.stays(propertyId) })
  }

  const walkInMutation = useMutation({
    mutationFn: (payload: WalkInCreatePayload) => reservationsApi.createWalkInBooking(payload),
    onSuccess: (created) => {
      invalidatePmsCaches()
      success(
        'Walk-In Reservation Created',
        `Guest ${walkInFirstName} ${walkInLastName} booked (${created.code || 'Confirmed'}).`
      )
      setIsWalkInOpen(false)
      setWalkInFirstName('')
      setWalkInLastName('')
      setWalkInEmail('')
      setWalkInPhone('')
      setManualWalkInRoomId(null)
      setWalkInCheckInTime(getCurrentHHmm())
      setWalkInCheckOutTime(activeProperty.checkOutTime || '11:00')
      setWalkInAdults(1)
      setWalkInFormError(null)
      setWalkInIdempotencyKey(generateWalkInIdempotencyKey())
    },
    onError: (err: unknown) => {
      const msg =
        (err as { error?: { message?: string } })?.error?.message ||
        extractApiErrorMessage(err, 'Unable to register walk-in reservation on backend.')
      setWalkInFormError(msg)
      toastError('Walk-In Booking Failed', msg)
    },
  })

  const checkInMutation = useMutation({
    mutationFn: ({ resId, roomId }: { resId: string; roomId?: string }) =>
      reservationsApi.checkIn(resId, { assignedRoomId: roomId || '' }),
    onSuccess: (_updated, variables) => {
      const target = reservations.find((r) => r.id === variables.resId)
      invalidatePmsCaches()
      setIsCheckInOpen(false)
      setSelectedRes(null)
      success(
        'Guest Successfully Checked In',
        `${target?.guest.firstName || 'Guest'} ${target?.guest.lastName || ''} checked into Room ${target?.roomNumber || 'Assigned'}.`
      )
    },
    onError: (err: unknown) => {
      const msg = (err as { message?: string })?.message || 'Backend check-in rejected.'
      toastError('Check-In Failed', msg)
    },
  })

  const checkOutMutation = useMutation({
    mutationFn: (resId: string) =>
      reservationsApi.checkOut(resId, { settlementMethod: 'CARD' }),
    onSuccess: (_updated, resId) => {
      const target = reservations.find((r) => r.id === resId)
      invalidatePmsCaches()
      success(
        'Guest Successfully Checked Out',
        `Folio for ${target?.guest.firstName || 'Guest'} settled. Room ${target?.roomNumber || ''} marked DIRTY for Housekeeping.`
      )
    },
    onError: (err: unknown) => {
      const msg = (err as { message?: string })?.message || 'Backend check-out failed.'
      toastError('Check-Out Failed', msg)
    },
  })

  const transferMutation = useMutation({
    mutationFn: ({ currentRoomId, destRoomId, reason }: { currentRoomId: string; destRoomId: string; reason: string }) =>
      roomsApi.transferRoom(currentRoomId, destRoomId, reason),
    onSuccess: (res) => {
      invalidatePmsCaches()
      setConfirmTransferOpen(false)
      setIsTransferOpen(false)
      setSelectedRes(null)
      setTargetRoomId('')
      success('Room Transfer Executed', res.message || 'Room assignment updated on backend.')
    },
    onError: (err: unknown) => {
      const msg = (err as { message?: string })?.message || 'Backend rejected room transfer.'
      toastError('Transfer Failed', msg)
    },
  })

  const handleSyncPMS = async () => {
    try {
      await Promise.all([reservationsQuery.refetch(), roomsQuery.refetch()])
      success('PMS Roster Synchronized', 'Real-time reservations and occupancy refreshed from backend.')
    } catch {
      toastError('Sync Failed', 'Could not refresh PMS roster from backend.')
    }
  }

  const handleCheckAvailability = async () => {
    if (!propertyId) {
      toastError('No Active Property', 'Select an active property before checking availability.')
      return
    }
    if (!hasValidWalkInDates) {
      const msg = 'Check-out date must be strictly after check-in date.'
      setWalkInFormError(msg)
      toastError('Invalid Stay Dates', msg)
      return
    }
    setWalkInFormError(null)
    const result = await availabilityQuery.refetch()
    if (result.error) {
      const msg =
        (result.error as { error?: { message?: string } })?.error?.message ||
        extractApiErrorMessage(result.error, 'Could not verify room availability with backend.')
      setWalkInFormError(msg)
      toastError('Availability Check Failed', msg)
      return
    }
    const eligibleRooms = result.data?.available_rooms ?? []
    success('Availability Verified', `${eligibleRooms.length} eligible room(s) returned by backend.`)
  }

  const handleCreateWalkIn = (e: React.FormEvent) => {
    e.preventDefault()
    if (walkInMutation.isPending) return
    if (!propertyId) {
      setWalkInFormError('Active property is required to create a walk-in booking.')
      return
    }
    if (!hasValidWalkInDates) {
      setWalkInFormError('Check-out date must be strictly after check-in date.')
      return
    }
    if (walkInRoomOptions.length === 0) {
      setWalkInFormError('No available rooms returned for the selected dates.')
      return
    }
    const selectedRoom = walkInRoomOptions.find((r) => r.id === walkInRoomId)
    if (!walkInFirstName.trim() || !walkInLastName.trim() || !selectedRoom) {
      const msg = 'Guest name and an available room selection are required.'
      setWalkInFormError(msg)
      toastError('Incomplete Form', msg)
      return
    }

    setWalkInFormError(null)
    const payload: WalkInCreatePayload = {
      propertyId,
      guest: {
        firstName: walkInFirstName.trim(),
        lastName: walkInLastName.trim(),
        email: walkInEmail.trim(),
        phone: walkInPhone.trim(),
      },
      ...(selectedRoom.id ? { roomId: selectedRoom.id } : {}),
      ...(selectedRoom.room_type_id ? { roomTypeId: selectedRoom.room_type_id } : {}),
      checkInDate: normalizedWalkInCheckIn,
      checkOutDate: normalizedWalkInCheckOut,
      ...(walkInCheckInTime ? { checkInTime: walkInCheckInTime } : {}),
      ...(walkInCheckOutTime ? { checkOutTime: walkInCheckOutTime } : {}),
      totalAdults: Math.max(1, walkInAdults),
      channel: 'walk_in',
      autoCheckIn: walkInAutoCheckIn,
      idempotency_key: walkInIdempotencyKey,
    }
    walkInMutation.mutate(payload)
  }

  const filteredReservations = reservations.filter((r) => {
    const q = searchQuery.toLowerCase()
    const matchesQuery =
      r.guest.firstName.toLowerCase().includes(q) ||
      r.guest.lastName.toLowerCase().includes(q) ||
      r.code.toLowerCase().includes(q) ||
      (r.roomNumber && r.roomNumber.toLowerCase().includes(q))

    if (!matchesQuery) return false

    if (activeTab === 'arrivals') {
      return r.status === 'confirmed' || r.status === 'pending' || r.status === 'checked_in'
    }
    return r.status === 'in_house'
  })

  const arrivalsCount = reservations.filter(
    (r) => r.status === 'confirmed' || r.status === 'pending' || r.status === 'checked_in'
  ).length
  const inHouseCount = reservations.filter((r) => r.status === 'in_house').length
  const departuresCount = inHouseCount
  const availableRoomsCount = availableRooms.length
  const cleaningRoomsCount = rooms.filter((r) => r.status === 'cleaning' || r.status === 'dirty').length
  const maintenanceRoomsCount = rooms.filter((r) => r.status === 'maintenance' || r.status === 'out_of_order').length
  const totalRevenue = fromCents(sumCents(reservations.map((r) => r.totalAmount)))

  const selectedDestRoom = availableRooms.find((rm) => rm.id === targetRoomId)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Front Desk Operations</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Live occupancy, arrivals and room dispatch{' '}
            {activeProperty.name ? (
              <>
                for <span className="font-semibold text-foreground">{activeProperty.name}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSyncPMS}
            isLoading={reservationsQuery.isFetching || roomsQuery.isFetching}
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            Sync PMS Roster
          </Button>
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setManualWalkInRoomId(null)
              setWalkInCheckInTime(getCurrentHHmm())
              setWalkInCheckOutTime(activeProperty.checkOutTime || '11:00')
              setWalkInFormError(null)
              setWalkInIdempotencyKey(generateWalkInIdempotencyKey())
              setIsWalkInOpen(true)
            }}
          >
            <CalendarPlus className="h-4 w-4" />
            New Walk-in Booking
          </Button>
        </div>
      </div>

      {reservationsQuery.isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
          Unable to load front desk reservations from backend. Please check connectivity and try Sync PMS Roster.
        </div>
      )}

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        <StatCard title="Today Arrivals" value={arrivalsCount.toString()} subtitle="VIP & Standard" icon={<LogIn className="h-4 w-4" />} />
        <StatCard title="Today Departures" value={departuresCount.toString()} subtitle="Pending Checkout" icon={<LogOut className="h-4 w-4" />} />
        <StatCard title="In-House Guests" value={inHouseCount.toString()} subtitle="Active Roster" icon={<Users className="h-4 w-4" />} />
        <StatCard title="Available Rooms" value={availableRoomsCount.toString()} subtitle="Clean & Ready" icon={<BedDouble className="h-4 w-4" />} />
        <StatCard title="Cleaning Queue" value={cleaningRoomsCount.toString()} subtitle="Attendants On-Floor" icon={<Sparkles className="h-4 w-4" />} />
        <StatCard title="Maintenance" value={maintenanceRoomsCount.toString()} subtitle="HVAC / Plumbing" icon={<Wrench className="h-4 w-4" />} />
        <StatCard title="Active Revenue" value={formatMoney(totalRevenue)} subtitle="From active bookings" icon={<DollarSign className="h-4 w-4" />} />
      </div>

      {/* Main Operational Table Container */}
      <Card>
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-1 rounded-lg bg-muted p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('arrivals')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                  activeTab === 'arrivals' ? 'bg-card text-foreground font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Today's Arrivals</span>
                <span className="rounded-full bg-primary/10 px-1.5 py-0.2 text-[10px] font-bold text-primary">{arrivalsCount}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('departures')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                  activeTab === 'departures' ? 'bg-card text-foreground font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Today's Departures</span>
                <span className="rounded-full bg-muted-foreground/20 px-1.5 py-0.2 text-[10px] font-bold text-foreground">{departuresCount}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('in_house')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                  activeTab === 'in_house' ? 'bg-card text-foreground font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>In-House Guests</span>
                <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.2 text-[10px] font-bold text-emerald-600">{inHouseCount}</span>
              </button>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guest, reservation code, room #..."
                className="w-full rounded-lg border border-border bg-background py-1.5 pl-8 pr-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reservation</TableHead>
                <TableHead>Guest Profile</TableHead>
                <TableHead>Room Allocation</TableHead>
                <TableHead>Dates & Stay</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Folio Balance</TableHead>
                <TableHead className="text-right">Front Desk Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reservationsQuery.isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground text-xs">
                    Loading front desk reservations...
                  </TableCell>
                </TableRow>
              ) : filteredReservations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground text-xs">
                    No active reservations matching this operational filter.
                  </TableCell>
                </TableRow>
              ) : (
                filteredReservations.map((res) => (
                  <TableRow key={res.id}>
                    <TableCell className="font-mono text-xs font-semibold text-primary">
                      {res.code}
                      <div className="text-[10px] text-muted-foreground uppercase font-sans font-medium">
                        {res.channel.replace(/_/g, ' ')}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted font-bold text-xs">
                          {res.guest.firstName[0]}
                          {res.guest.lastName[0]}
                        </div>
                        <div>
                          <p className="font-semibold text-xs text-foreground">
                            {res.guest.firstName} {res.guest.lastName}
                          </p>
                          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                            <span>{res.guest.country}</span>
                            {res.guest.vipStatus && res.guest.vipStatus !== 'standard' && (
                              <span className="rounded-sm bg-amber-500/10 px-1 py-0.2 font-bold text-amber-600 dark:text-amber-400 uppercase">
                                {res.guest.vipStatus}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-semibold text-foreground">
                        Room {res.roomNumber || <span className="text-amber-600">Unassigned</span>}
                      </div>
                      <div className="text-[10px] text-muted-foreground truncate max-w-[150px]">
                        {res.roomTypeName}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div>
                        {res.checkInDate} → {res.checkOutDate}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {res.nightsCount} Nights • {res.adultsCount} Adults
                        {(res.checkInTime || res.checkOutTime) && (
                          <> • {res.checkInTime || '15:00'} in / {res.checkOutTime || '11:00'} out</>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <ReservationStatusBadge status={res.status} />
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-semibold text-foreground">
                        {formatMoney(res.totalAmount)}
                      </div>
                      {res.balanceAmount > 0 ? (
                        <div className="text-[10px] font-semibold text-rose-600">
                          Due: {formatMoney(res.balanceAmount)}
                        </div>
                      ) : (
                        <div className="text-[10px] font-semibold text-emerald-600">Paid in Full</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-1.5">
                      {res.status === 'confirmed' && (
                        <Button
                          size="sm"
                          className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700"
                          onClick={() => {
                            setSelectedRes(res)
                            setIsCheckInOpen(true)
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                          Check-In
                        </Button>
                      )}

                      {res.status === 'in_house' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            disabled={!res.roomId}
                            onClick={() => {
                              setSelectedRes(res)
                              setTargetRoomId('')
                              setIsTransferOpen(true)
                            }}
                          >
                            <ArrowRightLeft className="h-3 w-3 mr-1" />
                            Transfer
                          </Button>
                          <Button
                            size="sm"
                            variant="default"
                            className="h-7 text-xs"
                            disabled={checkOutMutation.isPending}
                            onClick={() => checkOutMutation.mutate(res.id)}
                          >
                            <LogOut className="h-3 w-3 mr-1" />
                            Check-Out
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Check-In Modal Flow */}
      {selectedRes && (
        <Modal
          isOpen={isCheckInOpen}
          onClose={() => setIsCheckInOpen(false)}
          title={`Check-In Guest: ${selectedRes.guest.firstName} ${selectedRes.guest.lastName}`}
          description={`Reservation Ref: ${selectedRes.code} • ${selectedRes.roomTypeName}`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-border p-4 bg-muted/30">
              <div>
                <span className="text-muted-foreground font-semibold">Identification Verified:</span>
                <p className="font-mono text-foreground font-bold mt-0.5">
                  {selectedRes.guest.idType.toUpperCase()}: {selectedRes.guest.idNumber || 'On File'}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground font-semibold">Assigned Room:</span>
                <p className="font-bold text-foreground mt-0.5 text-sm">Room {selectedRes.roomNumber || 'Assigned at Desk'}</p>
              </div>
              <div>
                <span className="text-muted-foreground font-semibold">Payment Status:</span>
                <p className="font-semibold text-foreground mt-0.5">
                  {selectedRes.balanceAmount === 0 ? 'Prepaid (Settled)' : `${formatMoney(selectedRes.balanceAmount)} balance due`}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground font-semibold">Keycard Station:</span>
                <p className="text-emerald-600 font-bold mt-0.5">Ready for Encoder</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setIsCheckInOpen(false)}>
                Cancel
              </Button>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700"
                isLoading={checkInMutation.isPending}
                onClick={() => checkInMutation.mutate({ resId: selectedRes.id, roomId: selectedRes.roomId })}
              >
                <UserCheck className="h-4 w-4 mr-1.5" />
                Issue Keys & Confirm Check-In
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Room Transfer Prompt Modal */}
      {selectedRes && (
        <Modal
          isOpen={isTransferOpen}
          onClose={() => setIsTransferOpen(false)}
          title="Room Transfer Request"
          description={`Current: Room ${selectedRes.roomNumber} (${selectedRes.guest.lastName})`}
          maxWidth="md"
        >
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Select Destination Room (Available & Clean)
              </label>
              <select
                value={targetRoomId}
                onChange={(e) => setTargetRoomId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Select destination room...</option>
                {availableRooms.map((rm) => (
                  <option key={rm.id} value={rm.id}>
                    Room {rm.roomNumber} - {rm.roomTypeName || 'Standard Room'} (Floor {rm.floorNumber || 1})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setIsTransferOpen(false)}>
                Cancel
              </Button>
              <Button disabled={!targetRoomId} onClick={() => setConfirmTransferOpen(true)}>
                Proceed to Transfer Authorization
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* High-Impact Action Confirmation Dialog for Room Transfer */}
      <ConfirmationDialog
        isOpen={confirmTransferOpen}
        onClose={() => setConfirmTransferOpen(false)}
        onConfirm={(reason) => {
          if (!selectedRes?.roomId || !targetRoomId) return
          transferMutation.mutate({
            currentRoomId: selectedRes.roomId,
            destRoomId: targetRoomId,
            reason: reason || 'Operational adjustment',
          })
        }}
        title="Authorize Room Transfer"
        message={`Transferring guest ${selectedRes?.guest.lastName} from Room ${selectedRes?.roomNumber} to Room ${selectedDestRoom?.roomNumber || targetRoomId} will update the active stay audit trail.`}
        confirmText="Execute Transfer"
        requireReason={true}
        reasonLabel="Mandatory Audit Reason (e.g. Guest Upgrade, Maintenance Issue)"
      />

      {/* New Walk-In Guest Booking Wizard Modal */}
      <Modal
        isOpen={isWalkInOpen}
        onClose={() => setIsWalkInOpen(false)}
        title="New Walk-In Guest Registration"
        description="Verify live room availability, capture guest identity and create master folio"
        maxWidth="md"
      >
        <form onSubmit={handleCreateWalkIn} className="space-y-4 text-xs">
          {walkInFormError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {walkInFormError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">First Name *</label>
              <input
                type="text"
                required
                value={walkInFirstName}
                onChange={(e) => setWalkInFirstName(e.target.value)}
                placeholder="e.g. Alexander"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={walkInLastName}
                onChange={(e) => setWalkInLastName(e.target.value)}
                placeholder="e.g. Wright"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Email Address</label>
              <input
                type="email"
                value={walkInEmail}
                onChange={(e) => setWalkInEmail(e.target.value)}
                placeholder="alexander.w@example.com"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Phone Number</label>
              <input
                type="tel"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                placeholder="+1 (555) 0192"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Check-In Date *</label>
              <input
                type="date"
                required
                value={walkInCheckIn}
                onChange={(e) => {
                  setWalkInCheckIn(e.target.value)
                  setManualWalkInRoomId(null)
                  setWalkInFormError(null)
                }}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Check-In Time *</label>
              <input
                type="time"
                aria-label="Check-In Time"
                required
                value={walkInCheckInTime}
                onChange={(e) => setWalkInCheckInTime(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Check-Out Date *</label>
              <input
                type="date"
                required
                value={walkInCheckOut}
                onChange={(e) => {
                  setWalkInCheckOut(e.target.value)
                  setManualWalkInRoomId(null)
                  setWalkInFormError(null)
                }}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Check-Out Time</label>
              <input
                type="time"
                aria-label="Check-Out Time"
                value={walkInCheckOutTime}
                onChange={(e) => setWalkInCheckOutTime(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Adults *</label>
              <input
                type="number"
                min={1}
                required
                value={walkInAdults}
                onChange={(e) => setWalkInAdults(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          {!hasValidWalkInDates && (
            <p className="text-[11px] text-destructive font-medium">
              Check-out date must be strictly after check-in date.
            </p>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block font-semibold text-foreground">Assign Available Room *</label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 text-[11px]"
                isLoading={availabilityQuery.isFetching}
                onClick={() => void handleCheckAvailability()}
              >
                Check Live Availability
              </Button>
            </div>
            <select
              required
              aria-label="Assign Available Room"
              value={walkInRoomId}
              onChange={(e) => {
                setManualWalkInRoomId(e.target.value)
              }}
              disabled={availabilityQuery.isLoading || walkInRoomOptions.length === 0}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none disabled:opacity-60"
            >
              {availabilityQuery.isLoading ? (
                <option value="">Checking live availability...</option>
              ) : walkInRoomOptions.length === 0 ? (
                <option value="">No available rooms returned</option>
              ) : (
                <>
                  <option value="">Select an available room</option>
                  {walkInRoomOptions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {`Room ${r.room_number} — ${r.room_type_name} ($${r.nightly_rate}/night)${r.is_default ? ' (Default)' : ''}`}
                    </option>
                  ))}
                </>
              )}
            </select>
            {availabilityQuery.isError && (
              <p className="text-[11px] text-destructive">
                {(availabilityQuery.error as { error?: { message?: string } })?.error?.message ||
                  extractApiErrorMessage(availabilityQuery.error, 'Unable to load live room availability.')}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="walkInAutoCheckIn"
              checked={walkInAutoCheckIn}
              onChange={(e) => setWalkInAutoCheckIn(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
            />
            <label htmlFor="walkInAutoCheckIn" className="text-xs text-foreground select-none cursor-pointer">
              Immediate Front Desk Physical Check-In (Set status to IN-HOUSE & issue room keycard)
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsWalkInOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={walkInMutation.isPending}
              disabled={
                walkInMutation.isPending ||
                availabilityQuery.isFetching ||
                !hasValidWalkInDates ||
                walkInRoomOptions.length === 0 ||
                !walkInRoomId
              }
            >
              Complete Walk-In Booking
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
