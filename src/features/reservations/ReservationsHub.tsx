import React, { useContext, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { AuthContext } from '@/auth/AuthContext'
import { useTenant } from '@/context/useTenant'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge, ReservationStatusBadge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { useToast } from '@/components/ui/toast'
import { Reservation, Room } from '@/types'
import { reservationsApi, ModifyReservationPayload } from '@/api/endpoints/reservations.api'
import { roomsApi } from '@/api/endpoints/rooms.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { formatMoney } from '@/utils/money'
import { extractApiErrorMessage } from '@/utils/errors'
import { Search, Plus, Calendar, Edit3, Ban, Eye, LogIn, LogOut, Receipt } from 'lucide-react'

export const ReservationsHub: React.FC = () => {
  const navigate = useNavigate()
  const auth = useContext(AuthContext)
  const isStaff = auth?.user?.role !== 'guest'
  const queryClient = useQueryClient()
  const { activeProperty } = useTenant()
  const propertyId = activeProperty.id || ''
  const { success, error: toastError } = useToast()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  // Create Reservation Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [guestFirstName, setGuestFirstName] = useState('')
  const [guestLastName, setGuestLastName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [selectedRoomId, setSelectedRoomId] = useState('')
  const [checkInDate, setCheckInDate] = useState(() => new Date().toISOString().split('T')[0])
  const [checkOutDate, setCheckOutDate] = useState(
    () => new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0]
  )
  const [createCheckInTime, setCreateCheckInTime] = useState(() => activeProperty.checkInTime || '15:00')
  const [createCheckOutTime, setCreateCheckOutTime] = useState(() => activeProperty.checkOutTime || '11:00')
  const [createAdults, setCreateAdults] = useState(1)
  const [createChildren, setCreateChildren] = useState(0)
  const [createNotes, setCreateNotes] = useState('')
  const [channel, setChannel] = useState<string>('direct')
  const [totalAmount, setTotalAmount] = useState('750')
  const [availableResult, setAvailableResult] = useState<Room[] | null>(null)

  // Modify / Cancel State
  const [editingRes, setEditingRes] = useState<Reservation | null>(null)
  const [modCheckIn, setModCheckIn] = useState('')
  const [modCheckOut, setModCheckOut] = useState('')
  const [modCheckInTime, setModCheckInTime] = useState('15:00')
  const [modCheckOutTime, setModCheckOutTime] = useState('11:00')
  const [modRoomTypeId, setModRoomTypeId] = useState('')
  const [modRoomId, setModRoomId] = useState('')
  const [modAdults, setModAdults] = useState(1)
  const [modChildren, setModChildren] = useState(0)
  const [modChannel, setModChannel] = useState('direct')
  const [modSpecialRequests, setModSpecialRequests] = useState('')
  const [cancelingRes, setCancelingRes] = useState<Reservation | null>(null)
  const [viewingRes, setViewingRes] = useState<Reservation | null>(null)
  const [checkingInRes, setCheckingInRes] = useState<Reservation | null>(null)
  const [checkInRoomId, setCheckInRoomId] = useState('')
  const [checkingOutRes, setCheckingOutRes] = useState<Reservation | null>(null)

  const reservationsQuery = useQuery({
    queryKey: QUERY_KEYS.reservations(propertyId),
    queryFn: () => reservationsApi.getReservations(),
  })

  const roomsQuery = useQuery({
    queryKey: QUERY_KEYS.rooms(propertyId),
    queryFn: () => roomsApi.getRooms(),
  })

  const roomTypesQuery = useQuery({
    queryKey: QUERY_KEYS.roomTypes(propertyId),
    queryFn: () => roomsApi.getRoomTypes(),
  })

  const reservations = reservationsQuery.data || []
  const rooms = roomsQuery.data || []
  const roomTypes = roomTypesQuery.data || []
  const roomChoices = availableResult !== null ? availableResult : rooms

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reservations(propertyId) })
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.rooms(propertyId) })
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.folios(propertyId) })
  }

  const openModifyModal = (r: Reservation) => {
    setEditingRes(r)
    setModCheckIn(r.checkInDate)
    setModCheckOut(r.checkOutDate)
    setModCheckInTime(r.checkInTime || activeProperty.checkInTime || '15:00')
    setModCheckOutTime(r.checkOutTime || activeProperty.checkOutTime || '11:00')
    setModRoomTypeId(r.roomTypeId || '')
    setModRoomId(r.roomId || '')
    setModAdults(r.adultsCount || 1)
    setModChildren(r.childrenCount || 0)
    setModChannel((r.channel || 'direct').toLowerCase())
    setModSpecialRequests(r.specialRequests || r.sourceNotes || '')
  }

  const createMutation = useMutation({
    mutationFn: (payload: Parameters<typeof reservationsApi.createWalkInBooking>[0]) =>
      reservationsApi.createWalkInBooking(payload),
    onSuccess: (created) => {
      invalidateAll()
      success(
        'Reservation Created',
        `Booking ${created.code || 'confirmed'} registered for ${guestFirstName} ${guestLastName}.`
      )
      setIsCreateOpen(false)
      setGuestFirstName('')
      setGuestLastName('')
      setGuestEmail('')
      setGuestPhone('')
      setCreateNotes('')
      setCreateAdults(1)
      setCreateChildren(0)
      setAvailableResult(null)
    },
    onError: (err: unknown) => {
      toastError('Reservation Failed', extractApiErrorMessage(err, 'Could not create reservation on backend.'))
    },
  })

  const modifyMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ModifyReservationPayload }) =>
      reservationsApi.modifyReservation(id, payload),
    onSuccess: () => {
      invalidateAll()
      setEditingRes(null)
      success('Reservation Modified', 'Reservation stay dates, times, and booking details updated.')
    },
    onError: (err: unknown) => {
      toastError('Modification Failed', extractApiErrorMessage(err, 'Unable to modify reservation.'))
    },
  })

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      reservationsApi.cancelReservation(id, reason),
    onSuccess: () => {
      invalidateAll()
      setCancelingRes(null)
      success('Reservation Cancelled', 'Booking cancelled with audit reason recorded.')
    },
    onError: (err: unknown) => {
      toastError('Cancellation Failed', extractApiErrorMessage(err, 'Unable to cancel reservation.'))
    },
  })

  const checkInMutation = useMutation({
    mutationFn: ({ id, roomId }: { id: string; roomId: string }) =>
      reservationsApi.checkIn(id, { assignedRoomId: roomId }),
    onSuccess: (updated) => {
      invalidateAll()
      setCheckingInRes(null)
      setCheckInRoomId('')
      success('Guest Checked In', `${updated.code || 'Reservation'} is now In-House.`)
    },
    onError: (err: unknown) => {
      toastError('Check-In Failed', extractApiErrorMessage(err, 'Unable to check in reservation.'))
    },
  })

  const checkOutMutation = useMutation({
    mutationFn: (id: string) =>
      reservationsApi.checkOut(id, { settlementMethod: 'CARD' }),
    onSuccess: (_updated, id) => {
      const target = reservations.find((r) => r.id === id)
      invalidateAll()
      setCheckingOutRes(null)
      success(
        'Guest Checked Out',
        `${target?.code || 'Reservation'} checked out and folio settled.`
      )
    },
    onError: (err: unknown) => {
      toastError('Check-Out Failed', extractApiErrorMessage(err, 'Unable to check out reservation.'))
    },
  })

  const handleCheckAvailability = async () => {
    try {
      const list = await reservationsApi.searchAvailability({
        check_in: checkInDate,
        check_out: checkOutDate,
        ...(propertyId ? { property_id: propertyId } : {}),
      })
      const mapped = Array.isArray(list) ? (list as Room[]) : []
      setAvailableResult(mapped)
      if (mapped.length > 0) {
        setSelectedRoomId(mapped[0].id)
      }
      success('Availability Loaded', `${mapped.length} available room(s) found for dates.`)
    } catch {
      toastError('Availability Search Failed', 'Could not verify room availability with backend.')
    }
  }

  const handleCreateReservation = (e: React.FormEvent) => {
    e.preventDefault()
    if (!guestFirstName || !guestLastName || createMutation.isPending) return
    const resolvedRoomId = selectedRoomId || roomChoices[0]?.id || ''
    const selectedRoom = roomChoices.find((r) => r.id === resolvedRoomId)
    createMutation.mutate({
      guest: {
        firstName: guestFirstName,
        lastName: guestLastName,
        email: guestEmail || undefined,
        phone: guestPhone || undefined,
      },
      roomId: resolvedRoomId,
      roomNumber: selectedRoom?.roomNumber,
      checkInDate,
      checkOutDate,
      ...(createCheckInTime ? { check_in_time: createCheckInTime } : {}),
      ...(createCheckOutTime ? { check_out_time: createCheckOutTime } : {}),
      total_adults: Math.max(1, createAdults),
      total_children: Math.max(0, createChildren),
      ...(createNotes.trim() ? { special_requests: createNotes.trim() } : {}),
      channel,
      totalAmount: Number(totalAmount) || 0,
    } as Parameters<typeof reservationsApi.createWalkInBooking>[0])
  }

  const filtered = reservations.filter((r) => {
    const q = search.toLowerCase()
    const matchesSearch =
      r.guest.lastName.toLowerCase().includes(q) ||
      r.guest.firstName?.toLowerCase().includes(q) ||
      r.code.toLowerCase().includes(q) ||
      (r.roomNumber && r.roomNumber.toLowerCase().includes(q))
    if (!matchesSearch) return false
    if (statusFilter !== 'all' && r.status !== statusFilter) return false
    return true
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Reservations Management</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Individual, group, corporate, and OTA reservation master manifest
          </p>
        </div>
        <Button
          size="sm"
          className="gap-1.5"
          onClick={() => {
            setSelectedRoomId(rooms[0]?.id || '')
            setCreateCheckInTime(activeProperty.checkInTime || '15:00')
            setCreateCheckOutTime(activeProperty.checkOutTime || '11:00')
            setIsCreateOpen(true)
          }}
        >
          <Plus className="h-4 w-4" />
          Create Reservation
        </Button>
      </div>

      {reservationsQuery.isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
          Failed to fetch reservations from backend. Please retry or check tenant/property scope.
        </div>
      )}

      <Card>
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-base">Master Booking Records ({filtered.length})</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="in_house">In-House</option>
                <option value="checked_out">Checked Out</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search reservation code, guest..."
                  className="w-full rounded-lg border border-border bg-background py-1.5 pl-8 pr-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Booking Ref</TableHead>
                <TableHead>Primary Guest</TableHead>
                <TableHead>Room Category</TableHead>
                <TableHead>Check-In → Check-Out</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Total & Balance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reservationsQuery.isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                    Loading master reservations...
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                    No reservations found matching filters.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono font-bold text-xs text-primary">{r.code}</TableCell>
                    <TableCell>
                      <div className="font-semibold text-xs text-foreground">
                        {r.guest.firstName} {r.guest.lastName}
                      </div>
                      <div className="text-[10px] text-muted-foreground">{r.guest.email}</div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <span className="font-medium text-foreground">{r.roomTypeName}</span>
                      <span className="text-[10px] text-muted-foreground block font-mono">
                        Room {r.roomNumber || 'Unassigned'}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      <div>
                        {r.checkInDate} → {r.checkOutDate} ({r.nightsCount}N)
                      </div>
                      {(r.checkInTime || r.checkOutTime) && (
                        <div className="text-[10px] text-muted-foreground/80">
                          {r.checkInTime || '15:00'} in &bull; {r.checkOutTime || '11:00'} out
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{r.channel.replace(/_/g, ' ')}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-bold text-foreground font-mono">{formatMoney(r.totalAmount)}</div>
                      {r.balanceAmount > 0 && (
                        <span className="text-[10px] text-rose-600 font-bold font-mono">
                          Due: {formatMoney(r.balanceAmount)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <ReservationStatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                        {(r.status === 'confirmed' || r.status === 'pending') && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              title="Modify Reservation"
                              aria-label="Modify Reservation"
                              onClick={() => openModifyModal(r)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            {isStaff && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs gap-1"
                                title="Check In Guest"
                                onClick={() => {
                                  const firstAssignableRoom =
                                    r.roomId ||
                                    rooms.find(
                                      (rm) =>
                                        rm.status === 'available' &&
                                        (!r.roomTypeId || !rm.roomTypeId || rm.roomTypeId === r.roomTypeId)
                                    )?.id ||
                                    ''
                                  setCheckInRoomId(firstAssignableRoom)
                                  setCheckingInRes(r)
                                }}
                              >
                                <LogIn className="h-3.5 w-3.5" />
                                Check-In
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              title="View Reservation Details"
                              aria-label="View Reservation Details"
                              onClick={() => setViewingRes(r)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-rose-600 hover:bg-rose-500/10"
                              title="Cancel Reservation"
                              aria-label="Cancel Reservation"
                              onClick={() => setCancelingRes(r)}
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}

                        {(r.status === 'in_house' || r.status === 'checked_in') && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1"
                              title="View Reservation Details"
                              onClick={() => setViewingRes(r)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </Button>
                            {isStaff && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs gap-1"
                                title="Open Guest Folio"
                                onClick={() =>
                                  navigate(
                                    `/app/folios?reservationId=${encodeURIComponent(r.id)}&code=${encodeURIComponent(r.code)}`
                                  )
                                }
                              >
                                <Receipt className="h-3.5 w-3.5" />
                                Folio
                              </Button>
                            )}
                            {isStaff && (
                              <Button
                                size="sm"
                                variant="default"
                                className="h-7 px-2 text-xs gap-1"
                                title="Check Out Guest"
                                onClick={() => setCheckingOutRes(r)}
                              >
                                <LogOut className="h-3.5 w-3.5" />
                                Check-Out
                              </Button>
                            )}
                          </>
                        )}

                        {(r.status === 'checked_out' || r.status === 'completed') && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs gap-1"
                              title="View Reservation Details"
                              onClick={() => setViewingRes(r)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </Button>
                            {isStaff && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs gap-1"
                                title="View Guest Folio"
                                onClick={() =>
                                  navigate(
                                    `/app/folios?reservationId=${encodeURIComponent(r.id)}&code=${encodeURIComponent(r.code)}`
                                  )
                                }
                              >
                                <Receipt className="h-3.5 w-3.5" />
                                Folio
                              </Button>
                            )}
                          </>
                        )}

                        {(r.status === 'cancelled' || r.status === 'no_show') && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs gap-1"
                            title="View Reservation Details"
                            onClick={() => setViewingRes(r)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Interactive Reservation Creation Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create New Reservation"
        description="Search real availability, assign room category, and confirm booking"
        maxWidth="md"
      >
        <form onSubmit={handleCreateReservation} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">First Name *</label>
              <input
                type="text"
                required
                value={guestFirstName}
                onChange={(e) => setGuestFirstName(e.target.value)}
                placeholder="e.g. Victoria"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={guestLastName}
                onChange={(e) => setGuestLastName(e.target.value)}
                placeholder="e.g. Sterling"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Email</label>
              <input
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="guest@example.com"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Phone</label>
              <input
                type="tel"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder="+1 (555) 0140"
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
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Check-In Time</label>
              <input
                type="time"
                value={createCheckInTime}
                onChange={(e) => setCreateCheckInTime(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Check-Out Date *</label>
              <input
                type="date"
                required
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Check-Out Time</label>
              <input
                type="time"
                value={createCheckOutTime}
                onChange={(e) => setCreateCheckOutTime(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Adults *</label>
              <input
                type="number"
                min={1}
                value={createAdults}
                onChange={(e) => setCreateAdults(Math.max(1, Number(e.target.value) || 1))}
                required
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Children</label>
              <input
                type="number"
                min={0}
                value={createChildren}
                onChange={(e) => setCreateChildren(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-foreground mb-1">Special Requests</label>
            <textarea
              rows={2}
              value={createNotes}
              onChange={(e) => setCreateNotes(e.target.value)}
              placeholder="Early check-in preference, airport pickup, high floor..."
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Booking Source</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as 'direct' | 'ota' | 'corporate' | 'walk_in')}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              >
                <option value="direct">Direct Web / Phone</option>
                <option value="ota">OTA Channel</option>
                <option value="corporate">Corporate Account</option>
                <option value="walk_in">Walk-In</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Estimated Stay Total ($)</label>
              <input
                type="number"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                required
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block font-semibold text-foreground">Assign Room *</label>
              <Button type="button" variant="outline" size="sm" className="h-6 text-[11px]" onClick={handleCheckAvailability}>
                Check Availability
              </Button>
            </div>
            <select
              required
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
            >
              {roomChoices.length === 0 ? (
                <option value="">No available rooms</option>
              ) : (
                roomChoices.map((rm) => (
                  <option key={rm.id} value={rm.id}>
                    Room {rm.roomNumber} - {rm.roomTypeName || 'Standard Room'}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={createMutation.isPending} className="gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Confirm Booking
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modify Reservation Modal */}
      {editingRes && (
        <Modal
          isOpen={!!editingRes}
          onClose={() => setEditingRes(null)}
          title={`Modify Reservation (${editingRes.code})`}
          description={`${editingRes.guest.firstName} ${editingRes.guest.lastName} • ${editingRes.propertyName || activeProperty.name}`}
          maxWidth="md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const payload: ModifyReservationPayload = {
                check_in_date: modCheckIn,
                check_out_date: modCheckOut,
                check_in_time: modCheckInTime || undefined,
                check_out_time: modCheckOutTime || undefined,
                room_type_id: modRoomTypeId || undefined,
                room_id: modRoomId ? modRoomId : null,
                total_adults: Math.max(1, modAdults),
                total_children: Math.max(0, modChildren),
                source: modChannel.toUpperCase(),
                special_requests: modSpecialRequests,
              }
              modifyMutation.mutate({
                id: editingRes.id,
                payload,
              })
            }}
            className="space-y-4 text-xs"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-foreground mb-1">Check-In Date *</label>
                <input
                  type="date"
                  value={modCheckIn}
                  onChange={(e) => setModCheckIn(e.target.value)}
                  required
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-foreground mb-1">Check-In Time</label>
                <input
                  type="time"
                  value={modCheckInTime}
                  onChange={(e) => setModCheckInTime(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-foreground mb-1">Check-Out Date *</label>
                <input
                  type="date"
                  value={modCheckOut}
                  onChange={(e) => setModCheckOut(e.target.value)}
                  required
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-foreground mb-1">Check-Out Time</label>
                <input
                  type="time"
                  value={modCheckOutTime}
                  onChange={(e) => setModCheckOutTime(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-foreground mb-1">Room Category / Type</label>
                <select
                  value={modRoomTypeId}
                  onChange={(e) => {
                    const nextTypeId = e.target.value
                    setModRoomTypeId(nextTypeId)
                    const currentRoom = rooms.find((rm) => rm.id === modRoomId)
                    if (currentRoom && nextTypeId && currentRoom.roomTypeId !== nextTypeId) {
                      setModRoomId('')
                    }
                  }}
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                >
                  {editingRes.roomTypeName && !roomTypes.some((rt) => rt.id === modRoomTypeId) && (
                    <option value={modRoomTypeId}>{editingRes.roomTypeName}</option>
                  )}
                  {roomTypes.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.name} ({formatMoney(rt.basePrice)}/night)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-foreground mb-1">Assigned Room Unit</label>
                <select
                  value={modRoomId}
                  onChange={(e) => setModRoomId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                >
                  <option value="">Unassigned (Allocate at Check-In)</option>
                  {rooms
                    .filter((rm) => !modRoomTypeId || !rm.roomTypeId || rm.roomTypeId === modRoomTypeId)
                    .map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        Room {rm.roomNumber} - {rm.roomTypeName || 'Room'}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-foreground mb-1">Adults *</label>
                <input
                  type="number"
                  min={1}
                  value={modAdults}
                  onChange={(e) => setModAdults(Math.max(1, Number(e.target.value) || 1))}
                  required
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-foreground mb-1">Children</label>
                <input
                  type="number"
                  min={0}
                  value={modChildren}
                  onChange={(e) => setModChildren(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-foreground mb-1">Booking Source</label>
                <select
                  value={modChannel}
                  onChange={(e) => setModChannel(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                >
                  <option value="direct">Direct Website</option>
                  <option value="walk_in">Walk-In</option>
                  <option value="phone">Phone Booking</option>
                  <option value="email">Email Booking</option>
                  <option value="guest_app">Guest Mobile App</option>
                  <option value="ota_booking_com">Booking.com</option>
                  <option value="ota_agoda">Agoda</option>
                  <option value="ota_expedia">Expedia</option>
                  <option value="corporate">Corporate Partner</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-foreground mb-1">Special Requests & Notes</label>
              <textarea
                rows={2}
                value={modSpecialRequests}
                onChange={(e) => setModSpecialRequests(e.target.value)}
                placeholder="Late check-in arrival, bed preferences, dietary/VIP notes..."
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingRes(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" isLoading={modifyMutation.isPending}>
                Save Changes
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Cancel Reservation Confirmation */}
      <ConfirmationDialog
        isOpen={!!cancelingRes}
        onClose={() => setCancelingRes(null)}
        onConfirm={(reason) => {
          if (!cancelingRes) return
          cancelMutation.mutate({
            id: cancelingRes.id,
            reason: reason || 'Cancelled at reservations desk',
          })
        }}
        title="Cancel Reservation"
        message={`Are you sure you want to cancel booking ${cancelingRes?.code} for ${cancelingRes?.guest.firstName} ${cancelingRes?.guest.lastName}?`}
        confirmText="Confirm Cancellation"
        requireReason={true}
        reasonLabel="Mandatory Cancellation Audit Reason"
        isLoading={cancelMutation.isPending}
      />

      {/* Check-In Modal */}
      {checkingInRes && (
        <Modal
          isOpen={!!checkingInRes}
          onClose={() => setCheckingInRes(null)}
          title={`Check In Guest (${checkingInRes.code})`}
          description={`${checkingInRes.guest.firstName} ${checkingInRes.guest.lastName} • ${checkingInRes.roomTypeName}`}
          maxWidth="md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              checkInMutation.mutate({
                id: checkingInRes.id,
                roomId: checkInRoomId,
              })
            }}
            className="space-y-4 text-xs"
          >
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Stay Dates</span>
                <span className="font-mono font-semibold text-foreground">
                  {checkingInRes.checkInDate} → {checkingInRes.checkOutDate} ({checkingInRes.nightsCount}N)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Guests</span>
                <span className="font-medium text-foreground">
                  {checkingInRes.adultsCount} Adult(s), {checkingInRes.childrenCount} Child(ren)
                </span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-foreground mb-1">Assign Physical Room</label>
              <select
                value={checkInRoomId}
                onChange={(e) => setCheckInRoomId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary focus:outline-none"
              >
                <option value="">Auto-assign Clean Available Room</option>
                {rooms
                  .filter(
                    (rm) =>
                      rm.id === checkingInRes.roomId ||
                      ((rm.status === 'available' || rm.status === 'reserved') &&
                        (!checkingInRes.roomTypeId || !rm.roomTypeId || rm.roomTypeId === checkingInRes.roomTypeId))
                  )
                  .map((rm) => (
                    <option key={rm.id} value={rm.id}>
                      Room {rm.roomNumber} - {rm.roomTypeName || 'Room'} ({rm.status})
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => setCheckingInRes(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" isLoading={checkInMutation.isPending} className="gap-1.5">
                <LogIn className="h-3.5 w-3.5" />
                Confirm Check-In
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Check-Out Confirmation */}
      <ConfirmationDialog
        isOpen={!!checkingOutRes}
        onClose={() => setCheckingOutRes(null)}
        onConfirm={() => {
          if (!checkingOutRes) return
          checkOutMutation.mutate(checkingOutRes.id)
        }}
        title="Confirm Guest Check-Out"
        message={`Check out ${checkingOutRes?.guest.firstName} ${checkingOutRes?.guest.lastName} (${checkingOutRes?.code}) from Room ${checkingOutRes?.roomNumber || 'Assigned'}?${
          checkingOutRes && checkingOutRes.balanceAmount > 0
            ? ` Outstanding balance: ${formatMoney(checkingOutRes.balanceAmount)}.`
            : ''
        }`}
        confirmText="Complete Check-Out"
        isDestructive={false}
        isLoading={checkOutMutation.isPending}
      />

      {/* Reservation Details Modal */}
      {viewingRes && (
        <Modal
          isOpen={!!viewingRes}
          onClose={() => setViewingRes(null)}
          title={`Reservation ${viewingRes.code}`}
          description={`${viewingRes.guest.firstName} ${viewingRes.guest.lastName} • ${viewingRes.propertyName || activeProperty.name}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
              <div>
                <div className="text-muted-foreground">Status</div>
                <div className="mt-1">
                  <ReservationStatusBadge status={viewingRes.status} />
                </div>
              </div>
              <div className="text-right">
                <div className="text-muted-foreground">Channel</div>
                <div className="mt-1">
                  <Badge variant="outline">{viewingRes.channel.replace(/_/g, ' ')}</Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3">
              <div>
                <div className="text-muted-foreground">Guest Email</div>
                <div className="font-medium text-foreground mt-0.5">{viewingRes.guest.email || '—'}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Guest Phone</div>
                <div className="font-medium text-foreground mt-0.5">{viewingRes.guest.phone || '—'}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Room Category</div>
                <div className="font-medium text-foreground mt-0.5">{viewingRes.roomTypeName || '—'}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Assigned Room</div>
                <div className="font-mono font-semibold text-foreground mt-0.5">
                  Room {viewingRes.roomNumber || 'Unassigned'}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Check-In</div>
                <div className="font-mono text-foreground mt-0.5">
                  {viewingRes.checkInDate} ({viewingRes.checkInTime || '15:00'})
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Check-Out</div>
                <div className="font-mono text-foreground mt-0.5">
                  {viewingRes.checkOutDate} ({viewingRes.checkOutTime || '11:00'})
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Occupancy</div>
                <div className="text-foreground mt-0.5">
                  {viewingRes.adultsCount} Adult(s), {viewingRes.childrenCount} Child(ren) • {viewingRes.nightsCount} Night(s)
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Total / Due</div>
                <div className="font-mono font-semibold text-foreground mt-0.5">
                  {formatMoney(viewingRes.totalAmount)} /{' '}
                  <span className={viewingRes.balanceAmount > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                    {formatMoney(viewingRes.balanceAmount)}
                  </span>
                </div>
              </div>
            </div>

            {(viewingRes.specialRequests || viewingRes.sourceNotes) && (
              <div className="rounded-lg border border-border p-3">
                <div className="text-muted-foreground font-semibold mb-1">Special Requests & Notes</div>
                <p className="text-foreground">{viewingRes.specialRequests || viewingRes.sourceNotes}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => setViewingRes(null)}>
                Close
              </Button>
              {(viewingRes.status === 'confirmed' || viewingRes.status === 'pending') && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const target = viewingRes
                    setViewingRes(null)
                    openModifyModal(target)
                  }}
                >
                  Modify Reservation
                </Button>
              )}
              {isStaff &&
                (viewingRes.status === 'in_house' ||
                  viewingRes.status === 'checked_in' ||
                  viewingRes.status === 'checked_out' ||
                  viewingRes.status === 'completed') && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => {
                      const target = viewingRes
                      setViewingRes(null)
                      navigate(
                        `/app/folios?reservationId=${encodeURIComponent(target.id)}&code=${encodeURIComponent(target.code)}`
                      )
                    }}
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    Open Folio
                  </Button>
                )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
