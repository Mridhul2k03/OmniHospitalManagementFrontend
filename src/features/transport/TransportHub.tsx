import React, { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { StatCard } from '@/components/ui/stat-card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { useToast } from '@/components/ui/toast'
import { TransportTrip, TransportVehicle, TransportVehicleStatus, TripStatus } from '@/types'
import {
  CreateVehiclePayload,
  transportApi,
  UpdateVehiclePayload,
} from '@/api/endpoints/transport.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { useTenant } from '@/context/useTenant'
import { formatMoney, fromCents, sumCents } from '@/utils/money'
import { extractApiErrorMessage } from '@/utils/errors'
import {
  MapPin,
  Plus,
  Hotel,
  ChevronRight,
  Car,
  Users,
  Wrench,
  Trash2,
  Edit3,
  Search,
  DollarSign,
  Receipt,
} from 'lucide-react'

const VEHICLE_CATEGORY_LABELS: Record<string, string> = {
  sedan: 'Sedan',
  suv: 'Luxury SUV',
  van: 'Van / Minibus',
  bus: 'Executive Coach / Bus',
  limousine: 'Limousine',
  golf_cart: 'Golf Cart / Buggy',
  other: 'Custom / Other',
}

const STANDARD_CATEGORIES = ['sedan', 'suv', 'van', 'bus', 'limousine', 'golf_cart'] as const

const TRIP_NEXT_STATUS: Partial<Record<TripStatus, TripStatus>> = {
  requested: 'assigned',
  quoted: 'assigned',
  assigned: 'en_route_pickup',
  en_route_pickup: 'arrived_pickup',
  arrived_pickup: 'in_transit',
  in_transit: 'arrived_dropoff',
  arrived_dropoff: 'completed',
  en_route: 'arrived',
  arrived: 'picked_up',
  picked_up: 'completed',
}

function formatCategoryLabel(category: string): string {
  const key = (category || '').toLowerCase()
  return VEHICLE_CATEGORY_LABELS[key] || category.replace(/_/g, ' ')
}

export const TransportHub: React.FC = () => {
  const queryClient = useQueryClient()
  const { activeProperty } = useTenant()
  const propertyId = activeProperty.id || ''
  const { success, error: toastError } = useToast()

  const [activeTab, setActiveTab] = useState<'trips' | 'vehicles'>('trips')
  const [tripSearch, setTripSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  // Schedule Trip Modal State
  const [isBookOpen, setIsBookOpen] = useState(false)
  const [pName, setPName] = useState('')
  const [pRoom, setPRoom] = useState('')
  const [pPickup, setPPickup] = useState('')
  const [pDrop, setPDrop] = useState('')
  const [pPassengers, setPPassengers] = useState('1')
  const [selectedVehicleId, setSelectedVehicleId] = useState('')
  const [customVehicleName, setCustomVehicleName] = useState('')
  const [pFare, setPFare] = useState('')

  // Add / Edit Custom Vehicle Modal State
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false)
  const [editingVehicle, setEditingVehicle] = useState<TransportVehicle | null>(null)
  const [vName, setVName] = useState('')
  const [vPlate, setVPlate] = useState('')
  const [vCategorySelect, setVCategorySelect] = useState<string>('suv')
  const [vCustomCategory, setVCustomCategory] = useState('')
  const [vCapacity, setVCapacity] = useState('4')
  const [vMake, setVMake] = useState('')
  const [vModel, setVModel] = useState('')
  const [vVendor, setVVendor] = useState('')
  const [vStatus, setVStatus] = useState<TransportVehicleStatus>('active')
  const [vehicleToDelete, setVehicleToDelete] = useState<TransportVehicle | null>(null)

  const tripsQuery = useQuery({
    queryKey: QUERY_KEYS.transport(propertyId),
    queryFn: () => transportApi.getTrips(propertyId ? { propertyId } : undefined),
  })

  const vehiclesQuery = useQuery({
    queryKey: QUERY_KEYS.transportVehicles(propertyId),
    queryFn: () => transportApi.getVehicles(propertyId || undefined),
  })

  const vehicles = useMemo(() => vehiclesQuery.data || [], [vehiclesQuery.data])
  const activeVehicles = useMemo(
    () => vehicles.filter((v) => v.status === 'active'),
    [vehicles]
  )

  const trips: TransportTrip[] = useMemo(() => {
    const raw = tripsQuery.data || []
    return raw.map((tr: any) => ({
      id: tr.id,
      bookingCode: tr.bookingCode || tr.tripNumber || `TRP-${String(tr.id).slice(0, 6).toUpperCase()}`,
      propertyId: tr.propertyId || propertyId,
      passengerName: tr.passengerName || tr.guestName || 'Guest',
      passengerPhone: tr.passengerPhone || '',
      roomNumber: tr.roomNumber || '',
      tripType: tr.tripType || 'airport_transfer',
      pickupLocation: tr.pickupLocation || '',
      dropoffLocation: tr.dropoffLocation || '',
      scheduledTime:
        tr.scheduledTime || (tr.pickupTime ? String(tr.pickupTime).slice(0, 16).replace('T', ' ') : ''),
      vehicleId: tr.vehicleId ?? null,
      vehicleName: tr.vehicleName || '',
      vehicleType:
        tr.vehicleType ||
        (tr.vehicleName && tr.vehicleName !== 'Unassigned' ? tr.vehicleName : '') ||
        tr.vehicleTypeRequested ||
        'Fleet Transfer',
      vehiclePlate: tr.vehiclePlate || '',
      driverId: tr.driverId ?? null,
      driverName: tr.driverName || 'Unassigned',
      fare: Number(tr.fare ?? 0),
      billedChargeEventId: tr.billedChargeEventId ?? null,
      status: (tr.status || 'requested') as TripStatus,
    }))
  }, [tripsQuery.data, propertyId])

  const invalidateTransport = () => {
    void queryClient.invalidateQueries({ queryKey: ['transport'] })
    void queryClient.invalidateQueries({ queryKey: ['transport-vehicles'] })
    void queryClient.invalidateQueries({ queryKey: ['folios'] })
  }

  const createTripMutation = useMutation({
    mutationFn: async (vars: {
      payload: Parameters<typeof transportApi.createTrip>[0]
      chosenVehicleId?: string
    }) => {
      const created: any = await transportApi.createTrip(vars.payload)
      if (vars.chosenVehicleId && !created?.vehicleId && created?.id) {
        try {
          return await transportApi.dispatchTrip(created.id, vars.chosenVehicleId)
        } catch {
          return created
        }
      }
      return created
    },
    onSuccess: (created: any) => {
      invalidateTransport()
      const code = created?.bookingCode || created?.tripNumber || 'Confirmed'
      success('Transport Dispatch Scheduled', `Transfer ${code} registered for ${pName}.`)
      setIsBookOpen(false)
      setPName('')
      setPRoom('')
      setPPickup('')
      setPDrop('')
      setPPassengers('1')
      setPFare('')
      setSelectedVehicleId('')
      setCustomVehicleName('')
    },
    onError: (err: unknown) => {
      toastError(
        'Booking Failed',
        extractApiErrorMessage(err, 'Unable to schedule transport transfer on backend.')
      )
    },
  })

  const advanceTripMutation = useMutation({
    mutationFn: ({ tripId, nextStatus }: { tripId: string; nextStatus: TripStatus }) =>
      transportApi.updateTripStatus(tripId, nextStatus),
    onSuccess: (_updated, vars) => {
      invalidateTransport()
      success(
        'Trip Status Progressed',
        `Transfer updated to ${vars.nextStatus.replace(/_/g, ' ').toUpperCase()}.`
      )
    },
    onError: (err: unknown) => {
      toastError('Status Update Failed', extractApiErrorMessage(err, 'Unable to update trip status.'))
    },
  })

  const billTripMutation = useMutation({
    mutationFn: (trip: TransportTrip) =>
      transportApi.postTripToFolio(trip.id, {
        ...(trip.roomNumber ? { roomNumber: trip.roomNumber } : {}),
        ...(trip.fare > 0 ? { amount: trip.fare } : {}),
      }),
    onSuccess: (_res, trip) => {
      invalidateTransport()
      success('Posted to Folio', `Transfer ${trip.bookingCode} billed to Room ${trip.roomNumber || 'folio'}.`)
    },
    onError: (err: unknown) => {
      toastError('Folio Posting Failed', extractApiErrorMessage(err, 'Unable to post trip charge to folio.'))
    },
  })

  const saveVehicleMutation = useMutation({
    mutationFn: async (vars: {
      editId?: string
      createPayload?: CreateVehiclePayload
      updatePayload?: UpdateVehiclePayload
    }) => {
      if (vars.editId && vars.updatePayload) {
        return transportApi.updateVehicle(vars.editId, vars.updatePayload)
      }
      return transportApi.createVehicle(vars.createPayload!)
    },
    onSuccess: (saved, vars) => {
      invalidateTransport()
      success(
        vars.editId ? 'Vehicle Updated' : 'Custom Vehicle Added',
        `${saved.name} (${saved.licensePlate}) saved to fleet.`
      )
      setIsVehicleModalOpen(false)
      setEditingVehicle(null)
    },
    onError: (err: unknown) => {
      toastError(
        'Vehicle Save Failed',
        extractApiErrorMessage(err, 'Unable to save vehicle to backend fleet.')
      )
    },
  })

  const deleteVehicleMutation = useMutation({
    mutationFn: (id: string) => transportApi.deleteVehicle(id),
    onSuccess: () => {
      invalidateTransport()
      success('Vehicle Removed', 'Vehicle deleted from property fleet.')
      setVehicleToDelete(null)
    },
    onError: (err: unknown) => {
      toastError(
        'Delete Failed',
        extractApiErrorMessage(err, 'Backend does not support deleting this vehicle or vehicle is in use.')
      )
    },
  })

  const openScheduleModal = (preselectedVehicle?: TransportVehicle) => {
    if (preselectedVehicle) {
      setSelectedVehicleId(preselectedVehicle.id)
      setCustomVehicleName('')
    } else if (activeVehicles.length > 0) {
      setSelectedVehicleId(activeVehicles[0].id)
      setCustomVehicleName('')
    } else {
      setSelectedVehicleId('__custom__')
    }
    setIsBookOpen(true)
  }

  const openCreateVehicleModal = () => {
    setEditingVehicle(null)
    setVName('')
    setVPlate('')
    setVCategorySelect('suv')
    setVCustomCategory('')
    setVCapacity('4')
    setVMake('')
    setVModel('')
    setVVendor('')
    setVStatus('active')
    setIsVehicleModalOpen(true)
  }

  const openEditVehicleModal = (v: TransportVehicle) => {
    setEditingVehicle(v)
    setVName(v.name)
    setVPlate(v.licensePlate)
    const isStd = (STANDARD_CATEGORIES as readonly string[]).includes((v.category || '').toLowerCase())
    if (isStd) {
      setVCategorySelect(v.category.toLowerCase())
      setVCustomCategory('')
    } else {
      setVCategorySelect('__custom__')
      setVCustomCategory(v.category || 'other')
    }
    setVCapacity(String(v.capacity || 4))
    setVMake(v.make || '')
    setVModel(v.model || '')
    setVVendor(v.vendorName || '')
    setVStatus((v.status as TransportVehicleStatus) || 'active')
    setIsVehicleModalOpen(true)
  }

  const handleBookTrip = (e: React.FormEvent) => {
    e.preventDefault()
    if (createTripMutation.isPending) return
    const chosenVehicle =
      selectedVehicleId && selectedVehicleId !== '__custom__'
        ? activeVehicles.find((v) => v.id === selectedVehicleId)
        : undefined
    const requestedLabel = chosenVehicle
      ? `${chosenVehicle.name} (${chosenVehicle.licensePlate})`
      : customVehicleName.trim()

    if (!requestedLabel) {
      toastError('Vehicle Required', 'Select an active fleet vehicle or enter a custom vehicle name.')
      return
    }

    const fareNum = parseFloat(pFare) || 0
    createTripMutation.mutate({
      chosenVehicleId: chosenVehicle?.id,
      payload: {
        ...(propertyId ? { propertyId } : {}),
        guestName: pName.trim(),
        roomNumber: pRoom.trim() || undefined,
        pickupLocation: pPickup.trim(),
        dropoffLocation: pDrop.trim(),
        pickupTime: new Date().toISOString(),
        passengerCount: Math.max(1, parseInt(pPassengers, 10) || 1),
        ...(chosenVehicle ? { vehicleId: chosenVehicle.id } : {}),
        vehicleTypeRequested: requestedLabel,
        fare: fareNum,
        amount: fareNum,
      },
    })
  }

  const handleSaveVehicle = (e: React.FormEvent) => {
    e.preventDefault()
    if (saveVehicleMutation.isPending) return
    if (!propertyId && !editingVehicle) {
      toastError('Active Property Required', 'Select an active property before adding a vehicle.')
      return
    }
    const resolvedCategory =
      vCategorySelect === '__custom__'
        ? (vCustomCategory.trim().toLowerCase().replace(/\s+/g, '_') || 'other')
        : vCategorySelect

    if (!vName.trim() || !vPlate.trim()) {
      toastError('Incomplete Form', 'Vehicle name and license plate are required.')
      return
    }

    if (editingVehicle) {
      saveVehicleMutation.mutate({
        editId: editingVehicle.id,
        updatePayload: {
          name: vName.trim(),
          licensePlate: vPlate.trim().toUpperCase(),
          category: resolvedCategory,
          capacity: Math.max(1, parseInt(vCapacity, 10) || 4),
          status: vStatus,
          make: vMake.trim(),
          model: vModel.trim(),
          vendorName: vVendor.trim(),
        },
      })
    } else {
      saveVehicleMutation.mutate({
        createPayload: {
          propertyId,
          name: vName.trim(),
          licensePlate: vPlate.trim().toUpperCase(),
          category: resolvedCategory,
          capacity: Math.max(1, parseInt(vCapacity, 10) || 4),
          status: vStatus,
          make: vMake.trim(),
          model: vModel.trim(),
          vendorName: vVendor.trim(),
        },
      })
    }
  }

  const filteredTrips = trips.filter((tr) => {
    const q = tripSearch.toLowerCase()
    return (
      tr.bookingCode.toLowerCase().includes(q) ||
      tr.passengerName.toLowerCase().includes(q) ||
      (tr.roomNumber && tr.roomNumber.toLowerCase().includes(q)) ||
      tr.pickupLocation.toLowerCase().includes(q) ||
      tr.dropoffLocation.toLowerCase().includes(q) ||
      tr.vehicleType.toLowerCase().includes(q)
    )
  })

  const availableCategories = useMemo(() => {
    const set = new Set<string>(vehicles.map((v) => (v.category || 'other').toLowerCase()))
    return Array.from(set)
  }, [vehicles])

  const filteredVehicles =
    categoryFilter === 'all'
      ? vehicles
      : vehicles.filter((v) => (v.category || 'other').toLowerCase() === categoryFilter)

  const activeTripsCount = trips.filter(
    (t) => !['completed', 'billed', 'cancelled', 'no_show'].includes(t.status)
  ).length
  const totalScheduledFare = fromCents(sumCents(trips.map((t) => t.fare || 0)))

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Fleet & Chauffeur Dispatch</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Airport limousine bookings, custom fleet vehicle registry, and live chauffeur dispatch
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setActiveTab('vehicles')
              openCreateVehicleModal()
            }}
          >
            <Car className="h-4 w-4" />
            Add Custom Vehicle
          </Button>
          <Button size="sm" className="gap-1.5" onClick={() => openScheduleModal()}>
            <Plus className="h-4 w-4" />
            Schedule Chauffeur Transfer
          </Button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Active Dispatches"
          value={activeTripsCount.toString()}
          subtitle={`${trips.length} total trips`}
          icon={<MapPin className="h-4 w-4" />}
        />
        <StatCard
          title="Fleet Vehicles"
          value={vehicles.length.toString()}
          subtitle="Registered in property"
          icon={<Car className="h-4 w-4" />}
        />
        <StatCard
          title="Active & Ready"
          value={activeVehicles.length.toString()}
          subtitle="Available for dispatch"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          title="Scheduled Fare Volume"
          value={formatMoney(totalScheduledFare)}
          subtitle="Across loaded trips"
          icon={<DollarSign className="h-4 w-4" />}
        />
      </div>

      {/* Module Section Switcher */}
      <div className="flex items-center gap-1 rounded-lg bg-muted p-1 text-xs w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('trips')}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
            activeTab === 'trips'
              ? 'bg-card text-foreground font-semibold shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
          <span>Dispatch Operations ({filteredTrips.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('vehicles')}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
            activeTab === 'vehicles'
              ? 'bg-card text-foreground font-semibold shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Car className="h-3.5 w-3.5" />
          <span>Fleet Vehicles & Custom Types ({vehicles.length})</span>
        </button>
      </div>

      {activeTab === 'trips' ? (
        <Card>
          <CardHeader className="pb-3 border-b border-border">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle className="text-base">Active Fleet Dispatch Operations</CardTitle>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  value={tripSearch}
                  onChange={(e) => setTripSearch(e.target.value)}
                  placeholder="Search trip, guest, route, vehicle..."
                  className="w-full rounded-lg border border-border bg-background py-1.5 pl-8 pr-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Booking Code</TableHead>
                  <TableHead>Passenger / Room</TableHead>
                  <TableHead>Route (Pickup → Drop)</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Vehicle & Driver</TableHead>
                  <TableHead>Fare</TableHead>
                  <TableHead>Dispatch State</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tripsQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                      Loading fleet dispatch operations...
                    </TableCell>
                  </TableRow>
                ) : filteredTrips.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                      No transport transfers scheduled yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTrips.map((tr) => {
                    const nextStatus = TRIP_NEXT_STATUS[tr.status]
                    return (
                      <TableRow key={tr.id}>
                        <TableCell className="font-mono font-bold text-xs text-primary">{tr.bookingCode}</TableCell>
                        <TableCell>
                          <div className="font-bold text-xs text-foreground">{tr.passengerName}</div>
                          <div className="text-[10px] text-muted-foreground font-mono flex items-center gap-1">
                            <Hotel className="h-3 w-3" /> {tr.roomNumber ? `Room ${tr.roomNumber}` : 'External Guest'}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="flex items-center gap-1 text-foreground font-medium">
                            <MapPin className="h-3 w-3 text-emerald-600" />
                            <span>{tr.pickupLocation}</span>
                          </div>
                          <div className="flex items-center gap-1 text-muted-foreground mt-0.5">
                            <MapPin className="h-3 w-3 text-rose-600" />
                            <span>{tr.dropoffLocation}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground font-mono">{tr.scheduledTime}</TableCell>
                        <TableCell className="text-xs">
                          <div className="font-semibold text-foreground">{tr.driverName || 'Awaiting Driver'}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {tr.vehicleType}
                            {tr.vehiclePlate ? ` • ${tr.vehiclePlate}` : ''}
                          </div>
                        </TableCell>
                        <TableCell className="font-bold font-mono text-xs text-foreground">
                          {formatMoney(tr.fare)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              tr.status === 'completed' || tr.status === 'billed'
                                ? 'success'
                                : tr.status === 'en_route_pickup' ||
                                  tr.status === 'in_transit' ||
                                  tr.status === 'en_route'
                                ? 'info'
                                : tr.status === 'cancelled' || tr.status === 'no_show'
                                ? 'neutral'
                                : 'warning'
                            }
                          >
                            {tr.status.replace(/_/g, ' ').toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          {nextStatus && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              isLoading={advanceTripMutation.isPending}
                              onClick={() =>
                                advanceTripMutation.mutate({ tripId: tr.id, nextStatus })
                              }
                            >
                              <span>Advance</span>
                              <ChevronRight className="h-3 w-3 ml-1" />
                            </Button>
                          )}
                          {tr.status === 'completed' && !tr.billedChargeEventId && tr.fare > 0 && (
                            <Button
                              size="sm"
                              variant="default"
                              className="h-7 text-xs gap-1"
                              isLoading={billTripMutation.isPending}
                              onClick={() => billTripMutation.mutate(tr)}
                            >
                              <Receipt className="h-3 w-3" />
                              Bill Folio
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-foreground">Property Fleet & Custom Vehicle Registry</h2>
              <p className="text-xs text-muted-foreground">
                Add custom vehicles (sedans, SUVs, vans, buggies, or custom categories) and assign them directly to transfers
              </p>
            </div>
            <Button size="sm" className="gap-1.5" onClick={openCreateVehicleModal}>
              <Plus className="h-3.5 w-3.5" />
              Add Custom Vehicle
            </Button>
          </div>

          {availableCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`rounded-full px-3 py-1 font-medium border cursor-pointer transition-colors ${
                  categoryFilter === 'all'
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                All ({vehicles.length})
              </button>
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full px-3 py-1 font-medium border cursor-pointer transition-colors ${
                    categoryFilter === cat
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {formatCategoryLabel(cat)}
                </button>
              ))}
            </div>
          )}

          {vehiclesQuery.isLoading ? (
            <Card className="p-8 text-center text-xs text-muted-foreground">
              Loading property fleet vehicles...
            </Card>
          ) : filteredVehicles.length === 0 ? (
            <Card className="p-10 text-center space-y-3 border-dashed">
              <div className="h-11 w-11 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center">
                <Car className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-foreground">No Fleet Vehicles Configured</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Add custom vehicles with plate numbers, categories, and passenger capacity so bell & concierge staff can assign real vehicles to chauffeur transfers.
              </p>
              <Button size="sm" className="gap-1.5" onClick={openCreateVehicleModal}>
                <Plus className="h-3.5 w-3.5" />
                Add Custom Vehicle
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredVehicles.map((v) => {
                const isActive = v.status === 'active'
                const isMaint = v.status === 'maintenance'
                return (
                  <Card
                    key={v.id}
                    className={`border transition-all ${
                      isActive
                        ? 'border-emerald-500/40 bg-emerald-500/[0.03]'
                        : isMaint
                        ? 'border-amber-500/40 bg-amber-500/[0.04]'
                        : 'border-border opacity-80'
                    }`}
                  >
                    <CardContent className="p-4 space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-sm text-foreground">{v.name}</h3>
                          <div className="flex items-center gap-1.5 mt-1">
                            <Badge variant="outline" className="font-mono">
                              {v.licensePlate}
                            </Badge>
                            <Badge variant="neutral">{formatCategoryLabel(v.category)}</Badge>
                          </div>
                        </div>
                        <Badge variant={isActive ? 'success' : isMaint ? 'warning' : 'neutral'}>
                          {v.status.replace(/_/g, ' ').toUpperCase()}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background/60 p-2.5 text-[11px]">
                        <div>
                          <span className="text-muted-foreground block">Capacity</span>
                          <span className="font-semibold text-foreground">{v.capacity} Pax</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">Make / Model</span>
                          <span className="font-semibold text-foreground truncate block">
                            {[v.make, v.model].filter(Boolean).join(' ') || '—'}
                          </span>
                        </div>
                        {v.vendorName && (
                          <div className="col-span-2">
                            <span className="text-muted-foreground block">Partner / Vendor</span>
                            <span className="font-medium text-foreground">{v.vendorName}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        {isActive ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1"
                            onClick={() => openScheduleModal(v)}
                          >
                            <Plus className="h-3 w-3" />
                            Dispatch
                          </Button>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Unavailable for dispatch</span>
                        )}
                        <div className="flex items-center gap-1 ml-auto">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2"
                            title={isActive ? 'Mark Maintenance' : 'Mark Active'}
                            onClick={() =>
                              saveVehicleMutation.mutate({
                                editId: v.id,
                                updatePayload: { status: isActive ? 'maintenance' : 'active' },
                              })
                            }
                          >
                            <Wrench className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2"
                            title="Edit Vehicle"
                            onClick={() => openEditVehicleModal(v)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-rose-600 hover:bg-rose-500/10"
                            title="Delete Vehicle"
                            onClick={() => setVehicleToDelete(v)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Book Chauffeur Modal */}
      <Modal
        isOpen={isBookOpen}
        onClose={() => setIsBookOpen(false)}
        title="Schedule Chauffeur Transfer"
        description="Book executive transport and assign a fleet vehicle"
        maxWidth="md"
      >
        <form onSubmit={handleBookTrip} className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-semibold text-foreground mb-1">Passenger Full Name *</label>
              <input
                type="text"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="e.g. Lord Sterling Crawford"
                required
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Bill to Room #</label>
              <input
                type="text"
                value={pRoom}
                onChange={(e) => setPRoom(e.target.value)}
                placeholder="e.g. 501"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Pickup Location *</label>
              <input
                type="text"
                value={pPickup}
                onChange={(e) => setPPickup(e.target.value)}
                placeholder="e.g. Airport Terminal 4"
                required
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Drop-off Destination *</label>
              <input
                type="text"
                value={pDrop}
                onChange={(e) => setPDrop(e.target.value)}
                placeholder="e.g. Hotel Main Lobby"
                required
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block font-semibold text-foreground">Assign Fleet Vehicle *</label>
              <button
                type="button"
                className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                onClick={() => {
                  setIsBookOpen(false)
                  setActiveTab('vehicles')
                  openCreateVehicleModal()
                }}
              >
                + Add Custom Vehicle
              </button>
            </div>
            <select
              aria-label="Fleet Vehicle Selection"
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
            >
              {activeVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {`${v.name} (${v.licensePlate}) — ${formatCategoryLabel(v.category)} • ${v.capacity} Pax`}
                </option>
              ))}
              <option value="__custom__">Custom / External Vehicle...</option>
            </select>

            {(selectedVehicleId === '__custom__' || activeVehicles.length === 0) && (
              <input
                type="text"
                required
                value={customVehicleName}
                onChange={(e) => setCustomVehicleName(e.target.value)}
                placeholder="Enter custom vehicle / category (e.g. Rolls-Royce Ghost, Partner Van)"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Passengers *</label>
              <input
                type="number"
                min="1"
                value={pPassengers}
                onChange={(e) => setPPassengers(e.target.value)}
                required
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Agreed Fare ($ USD) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={pFare}
                onChange={(e) => setPFare(e.target.value)}
                required
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setIsBookOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createTripMutation.isPending}>
              Dispatch Chauffeur
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Custom Vehicle Modal */}
      <Modal
        isOpen={isVehicleModalOpen}
        onClose={() => setIsVehicleModalOpen(false)}
        title={editingVehicle ? `Edit Vehicle (${editingVehicle.licensePlate})` : 'Add Custom Fleet Vehicle'}
        description="Register a custom vehicle, plate number, category, and seating capacity for dispatch"
        maxWidth="md"
      >
        <form onSubmit={handleSaveVehicle} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Vehicle Name *</label>
              <input
                type="text"
                required
                value={vName}
                onChange={(e) => setVName(e.target.value)}
                placeholder="e.g. Mercedes-Benz S-Class #1"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">License Plate *</label>
              <input
                type="text"
                required
                value={vPlate}
                onChange={(e) => setVPlate(e.target.value.toUpperCase())}
                placeholder="e.g. MH-01-VIP-001"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground font-mono focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-semibold text-foreground mb-1">Vehicle Category *</label>
              <select
                value={vCategorySelect}
                onChange={(e) => setVCategorySelect(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              >
                <option value="sedan">Sedan</option>
                <option value="suv">Luxury SUV</option>
                <option value="van">Van / Minibus</option>
                <option value="bus">Executive Coach / Bus</option>
                <option value="limousine">Limousine</option>
                <option value="golf_cart">Golf Cart / Buggy</option>
                <option value="__custom__">Custom Category...</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Capacity (Pax) *</label>
              <input
                type="number"
                min={1}
                required
                value={vCapacity}
                onChange={(e) => setVCapacity(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground font-mono focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {vCategorySelect === '__custom__' && (
            <div>
              <label className="block font-semibold text-foreground mb-1">Custom Category Name *</label>
              <input
                type="text"
                required
                maxLength={32}
                value={vCustomCategory}
                onChange={(e) => setVCustomCategory(e.target.value)}
                placeholder="e.g. Electric Buggy, Helipad Shuttle, Vintage Classic"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Make</label>
              <input
                type="text"
                value={vMake}
                onChange={(e) => setVMake(e.target.value)}
                placeholder="e.g. Mercedes"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Model</label>
              <input
                type="text"
                value={vModel}
                onChange={(e) => setVModel(e.target.value)}
                placeholder="e.g. S580"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Status</label>
              <select
                value={vStatus}
                onChange={(e) => setVStatus(e.target.value as TransportVehicleStatus)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              >
                <option value="active">Active</option>
                <option value="maintenance">Maintenance</option>
                <option value="out_of_service">Out of Service</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-foreground mb-1">Vendor / Fleet Partner (Optional)</label>
            <input
              type="text"
              value={vVendor}
              onChange={(e) => setVVendor(e.target.value)}
              placeholder="e.g. In-House Fleet or Royal Chauffeurs"
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsVehicleModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={saveVehicleMutation.isPending}>
              {editingVehicle ? 'Save Vehicle' : 'Create Custom Vehicle'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Vehicle Confirmation */}
      <ConfirmationDialog
        isOpen={!!vehicleToDelete}
        onClose={() => setVehicleToDelete(null)}
        onConfirm={() => {
          if (!vehicleToDelete) return
          deleteVehicleMutation.mutate(vehicleToDelete.id)
        }}
        title="Delete Fleet Vehicle"
        message={`Remove ${vehicleToDelete?.name} (${vehicleToDelete?.licensePlate}) from the property fleet?`}
        confirmText="Delete Vehicle"
        isLoading={deleteVehicleMutation.isPending}
      />
    </div>
  )
}
