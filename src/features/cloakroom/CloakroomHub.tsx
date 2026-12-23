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
import { CloakroomSection, CloakroomSlot, CloakroomTicket } from '@/types'
import { cloakroomApi } from '@/api/endpoints/operations.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { useTenant } from '@/context/useTenant'
import { extractApiErrorMessage } from '@/utils/errors'
import {
  QrCode,
  Plus,
  CheckCircle2,
  Luggage,
  Layers,
  Grid3X3,
  Wrench,
  Trash2,
  Search,
  AlertCircle,
} from 'lucide-react'

const CATEGORY_LABELS: Record<string, string> = {
  general: 'General Bell Vault',
  vip: 'VIP High Security Vault',
  cold_storage: 'Cold Room Storage',
  oversized: 'Oversized & Golf Bags',
}

function formatSlotPreview(prefix: string, start: number, count: number): string {
  const safePrefix = (prefix || 'A').trim().toUpperCase()
  const safeStart = Math.max(1, start)
  const safeCount = Math.max(1, Math.min(100, count))
  const pad = (n: number) => `${safePrefix}-${String(n).padStart(2, '0')}`
  if (safeCount === 1) return pad(safeStart)
  return `${pad(safeStart)} → ${pad(safeStart + safeCount - 1)}`
}

export const CloakroomHub: React.FC = () => {
  const queryClient = useQueryClient()
  const { activeProperty } = useTenant()
  const propertyId = activeProperty.id || ''
  const { success, error: toastError } = useToast()

  const [activeTab, setActiveTab] = useState<'tickets' | 'sections'>('tickets')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'stored' | 'released'>('all')

  // Issue ticket modal state
  const [isIssueOpen, setIsIssueOpen] = useState(false)
  const [ticketToRelease, setTicketToRelease] = useState<CloakroomTicket | null>(null)
  const [owner, setOwner] = useState('')
  const [room, setRoom] = useState('')
  const [phone, setPhone] = useState('')
  const [count, setCount] = useState('2')
  const [desc, setDesc] = useState('')
  const [selectedSlotId, setSelectedSlotId] = useState('')
  const [manualRack, setManualRack] = useState('')

  // Add Cloakroom Section modal state
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false)
  const [secName, setSecName] = useState('')
  const [secCode, setSecCode] = useState('A')
  const [secCategory, setSecCategory] = useState('general')
  const [secStartNumber, setSecStartNumber] = useState(1)
  const [secSlotCount, setSecSlotCount] = useState(10)
  const [secDescription, setSecDescription] = useState('')

  // Add Individual Slot modal state
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false)
  const [slotSectionId, setSlotSectionId] = useState('')
  const [newSlotNumber, setNewSlotNumber] = useState('')
  const [slotNotes, setSlotNotes] = useState('')

  // Delete confirmation state
  const [sectionToDelete, setSectionToDelete] = useState<CloakroomSection | null>(null)

  const ticketsQuery = useQuery({
    queryKey: QUERY_KEYS.cloakroomTickets(propertyId),
    queryFn: () => cloakroomApi.getTickets(propertyId ? { propertyId } : undefined),
  })

  const sectionsQuery = useQuery({
    queryKey: QUERY_KEYS.cloakroomSections(propertyId),
    queryFn: () => cloakroomApi.getSections(propertyId || undefined),
    retry: false,
  })

  const tickets = useMemo(() => ticketsQuery.data || [], [ticketsQuery.data])
  const sections = useMemo(() => sectionsQuery.data || [], [sectionsQuery.data])

  const allSlots = useMemo(
    () => sections.flatMap((sec) => sec.slots || []),
    [sections]
  )
  const availableSlots = useMemo(
    () => allSlots.filter((sl) => sl.status === 'available'),
    [allSlots]
  )

  const invalidateCloakroom = () => {
    void queryClient.invalidateQueries({ queryKey: ['cloakroom-tickets'] })
    void queryClient.invalidateQueries({ queryKey: ['cloakroom-sections'] })
  }

  const issueMutation = useMutation({
    mutationFn: (payload: Partial<CloakroomTicket> & { slotId?: string }) =>
      cloakroomApi.issueTicket(payload),
    onSuccess: (created) => {
      invalidateCloakroom()
      success(
        'Cloakroom Baggage Tag Generated',
        `Ticket ${created.ticketNumber} registered to ${created.ownerName}. Assigned: ${created.storageRackLocation}`
      )
      setIsIssueOpen(false)
      setOwner('')
      setRoom('')
      setPhone('')
      setCount('2')
      setDesc('')
      setSelectedSlotId('')
      setManualRack('')
    },
    onError: (err: unknown) => {
      toastError('Tag Generation Failed', extractApiErrorMessage(err, 'Unable to record cloakroom baggage ticket.'))
    },
  })

  const releaseMutation = useMutation({
    mutationFn: (ticketId: string) => cloakroomApi.releaseTicket(ticketId),
    onSuccess: (_updated, _id) => {
      const target = ticketToRelease
      invalidateCloakroom()
      success(
        'Luggage Released & Verified',
        `All ${target?.itemCount || 1} items returned to ${target?.ownerName || 'guest'}. Ticket archived.`
      )
      setTicketToRelease(null)
    },
    onError: (err: unknown) => {
      toastError('Release Failed', extractApiErrorMessage(err, 'Unable to release luggage ticket.'))
    },
  })

  const createSectionMutation = useMutation({
    mutationFn: (payload: Parameters<typeof cloakroomApi.createSection>[0]) =>
      cloakroomApi.createSection(payload),
    onSuccess: (created) => {
      invalidateCloakroom()
      success(
        'Cloakroom Section Created',
        `${created.name} (${created.code}) created with ${created.totalSlots} numbered slot(s).`
      )
      setIsSectionModalOpen(false)
      setSecName('')
      setSecCode('A')
      setSecCategory('general')
      setSecStartNumber(1)
      setSecSlotCount(10)
      setSecDescription('')
    },
    onError: (err: unknown) => {
      toastError('Section Creation Failed', extractApiErrorMessage(err, 'Unable to create cloakroom section.'))
    },
  })

  const deleteSectionMutation = useMutation({
    mutationFn: (sectionId: string) => cloakroomApi.deleteSection(sectionId),
    onSuccess: () => {
      invalidateCloakroom()
      success('Cloakroom Section Removed', 'Section and unused slots removed.')
      setSectionToDelete(null)
    },
    onError: (err: unknown) => {
      toastError('Delete Failed', extractApiErrorMessage(err, 'Cannot remove section with occupied slots.'))
    },
  })

  const createSlotMutation = useMutation({
    mutationFn: (payload: Parameters<typeof cloakroomApi.createSlot>[0]) =>
      cloakroomApi.createSlot(payload),
    onSuccess: (created) => {
      invalidateCloakroom()
      success('Slot Added', `Cloakroom slot ${created.slotNumber} added to ${created.sectionName}.`)
      setIsSlotModalOpen(false)
      setNewSlotNumber('')
      setSlotNotes('')
    },
    onError: (err: unknown) => {
      toastError('Slot Creation Failed', extractApiErrorMessage(err, 'Unable to add cloakroom slot.'))
    },
  })

  const toggleSlotMutation = useMutation({
    mutationFn: ({ slotId, status }: { slotId: string; status: 'available' | 'maintenance' }) =>
      cloakroomApi.updateSlotStatus(slotId, status),
    onSuccess: (updated) => {
      invalidateCloakroom()
      success('Slot Updated', `Slot ${updated.slotNumber} marked ${updated.status.toUpperCase()}.`)
    },
    onError: (err: unknown) => {
      toastError('Slot Update Failed', extractApiErrorMessage(err, 'Unable to update slot status.'))
    },
  })

  const deleteSlotMutation = useMutation({
    mutationFn: (slotId: string) => cloakroomApi.deleteSlot(slotId),
    onSuccess: () => {
      invalidateCloakroom()
      success('Slot Removed', 'Cloakroom slot deleted.')
    },
    onError: (err: unknown) => {
      toastError('Delete Slot Failed', extractApiErrorMessage(err, 'Unable to delete occupied slot.'))
    },
  })

  const openIssueModal = (preselectedSlot?: CloakroomSlot) => {
    if (preselectedSlot) {
      setSelectedSlotId(preselectedSlot.id)
      setManualRack('')
    } else if (availableSlots.length > 0) {
      setSelectedSlotId(availableSlots[0].id)
      setManualRack('')
    } else {
      setSelectedSlotId('__manual__')
    }
    setIsIssueOpen(true)
  }

  const handleIssueTicket = (e: React.FormEvent) => {
    e.preventDefault()
    if (issueMutation.isPending) return
    const chosenSlot =
      selectedSlotId && selectedSlotId !== '__manual__'
        ? availableSlots.find((s) => s.id === selectedSlotId)
        : undefined
    const resolvedLocation = chosenSlot
      ? `${chosenSlot.slotNumber} (${chosenSlot.sectionName})`
      : manualRack.trim()

    if (!resolvedLocation) {
      toastError('Storage Location Required', 'Select an available vault slot or enter a rack location.')
      return
    }

    issueMutation.mutate({
      propertyId,
      ...(chosenSlot ? { slotId: chosenSlot.id } : {}),
      ownerName: owner.trim(),
      roomNumber: room.trim() || undefined,
      contactPhone: phone.trim(),
      itemCount: parseInt(count, 10) || 1,
      itemDescriptions: desc.trim(),
      storageRackLocation: resolvedLocation,
      status: 'stored',
    })
  }

  const handleCreateSection = (e: React.FormEvent) => {
    e.preventDefault()
    if (!propertyId) {
      toastError('Active Property Required', 'Select an active property before creating cloakroom sections.')
      return
    }
    if (!secName.trim() || !secCode.trim() || createSectionMutation.isPending) return
    createSectionMutation.mutate({
      propertyId,
      name: secName.trim(),
      code: secCode.trim().toUpperCase(),
      category: secCategory,
      description: secDescription.trim() || undefined,
      startNumber: Math.max(1, secStartNumber),
      slotCount: Math.max(1, Math.min(100, secSlotCount)),
    })
  }

  const handleCreateSlot = (e: React.FormEvent) => {
    e.preventDefault()
    if (!propertyId || !slotSectionId || !newSlotNumber.trim() || createSlotMutation.isPending) return
    createSlotMutation.mutate({
      propertyId,
      sectionId: slotSectionId,
      slotNumber: newSlotNumber.trim().toUpperCase(),
      notes: slotNotes.trim() || undefined,
    })
  }

  const filteredTickets = tickets.filter((t) => {
    const q = searchQuery.toLowerCase()
    const matchesQuery =
      t.ticketNumber.toLowerCase().includes(q) ||
      t.ownerName.toLowerCase().includes(q) ||
      (t.roomNumber && t.roomNumber.toLowerCase().includes(q)) ||
      t.storageRackLocation.toLowerCase().includes(q)
    if (!matchesQuery) return false
    if (statusFilter !== 'all' && t.status !== statusFilter) return false
    return true
  })

  const storedTicketsCount = tickets.filter((t) => t.status === 'stored').length
  const storedBagsCount = tickets
    .filter((t) => t.status === 'stored')
    .reduce((acc, t) => acc + (t.itemCount || 0), 0)

  const sectionsApiUnavailable =
    sectionsQuery.isError &&
    ((sectionsQuery.error as { status?: number })?.status === 404 ||
      (sectionsQuery.error as { status?: number })?.status === 405)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Cloakroom & Luggage Vault</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Bell desk baggage tickets, configurable vault rack sections & numbered slots, and verified claim release
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setActiveTab('sections')
              setIsSectionModalOpen(true)
            }}
          >
            <Layers className="h-4 w-4" />
            Add Cloakroom Section
          </Button>
          <Button size="sm" className="gap-1.5" onClick={() => openIssueModal()}>
            <Plus className="h-4 w-4" />
            Issue Luggage Tag Ticket
          </Button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Active Custody Tickets"
          value={storedTicketsCount.toString()}
          subtitle="Currently stored"
          icon={<QrCode className="h-4 w-4" />}
        />
        <StatCard
          title="Bags in Vault"
          value={storedBagsCount.toString()}
          subtitle="Pieces under custody"
          icon={<Luggage className="h-4 w-4" />}
        />
        <StatCard
          title="Cloakroom Sections"
          value={sections.length.toString()}
          subtitle={`${allSlots.length} total vault slots`}
          icon={<Layers className="h-4 w-4" />}
        />
        <StatCard
          title="Available Slots"
          value={availableSlots.length.toString()}
          subtitle="Ready for allocation"
          icon={<Grid3X3 className="h-4 w-4" />}
        />
      </div>

      {/* Module Section Switcher */}
      <div className="flex items-center gap-1 rounded-lg bg-muted p-1 text-xs w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('tickets')}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
            activeTab === 'tickets'
              ? 'bg-card text-foreground font-semibold shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <QrCode className="h-3.5 w-3.5" />
          <span>Custody Tickets ({filteredTickets.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sections')}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors cursor-pointer ${
            activeTab === 'sections'
              ? 'bg-card text-foreground font-semibold shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Grid3X3 className="h-3.5 w-3.5" />
          <span>Cloakroom Sections & Numbers ({allSlots.length})</span>
        </button>
      </div>

      {activeTab === 'tickets' ? (
        <Card>
          <CardHeader className="pb-3 border-b border-border">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle className="text-base">Active Luggage Storage Custody</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'stored' | 'released')}
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                >
                  <option value="all">All Statuses</option>
                  <option value="stored">Stored</option>
                  <option value="released">Released</option>
                </select>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ticket, guest, rack..."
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
                  <TableHead>Ticket #</TableHead>
                  <TableHead>Guest Owner</TableHead>
                  <TableHead>Room / Contact</TableHead>
                  <TableHead>Item Count</TableHead>
                  <TableHead>Item Descriptions</TableHead>
                  <TableHead>Vault Rack Location</TableHead>
                  <TableHead>Issued At</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ticketsQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground text-xs">
                      Loading cloakroom custody tickets...
                    </TableCell>
                  </TableRow>
                ) : filteredTickets.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground text-xs">
                      No luggage currently stored in cloakroom custody.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTickets.map((t) => (
                    <TableRow key={t.id} className={t.status === 'released' ? 'opacity-40 bg-muted/20' : ''}>
                      <TableCell className="font-mono font-bold text-xs text-primary flex items-center gap-1.5">
                        <QrCode className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{t.ticketNumber}</span>
                      </TableCell>
                      <TableCell className="font-bold text-xs text-foreground">{t.ownerName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {t.roomNumber ? `Room ${t.roomNumber}` : 'Day Visitor'}
                      </TableCell>
                      <TableCell className="font-mono font-bold text-xs">{t.itemCount} Bags</TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                        {t.itemDescriptions}
                      </TableCell>
                      <TableCell className="font-mono font-semibold text-xs text-amber-600 dark:text-amber-400">
                        {t.storageRackLocation}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">{t.issuedAt}</TableCell>
                      <TableCell>
                        <Badge variant={t.status === 'stored' ? 'warning' : 'neutral'}>
                          {t.status.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {t.status === 'stored' && (
                          <Button
                            size="sm"
                            className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700"
                            onClick={() => setTicketToRelease(t)}
                          >
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Release
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-foreground">Cloakroom Vault Sections & Slot Board</h2>
              <p className="text-xs text-muted-foreground">
                Configure vault zones (like room floors/types) and numbered storage slots for live baggage assignment
              </p>
            </div>
            <div className="flex items-center gap-2">
              {sections.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => {
                    setSlotSectionId(sections[0].id)
                    setIsSlotModalOpen(true)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Slot Number
                </Button>
              )}
              <Button size="sm" className="gap-1.5" onClick={() => setIsSectionModalOpen(true)}>
                <Layers className="h-3.5 w-3.5" />
                Add Cloakroom Section
              </Button>
            </div>
          </div>

          {sectionsApiUnavailable && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Backend Cloakroom Sections Endpoint Pending</p>
                <p className="mt-0.5 text-muted-foreground">
                  The backend endpoint <code className="font-mono">/api/v1/cloakroom/sections/</code> is not yet deployed. You can still issue tickets using manual rack locations in the Issue Ticket modal until the backend update is applied.
                </p>
              </div>
            </div>
          )}

          {sectionsQuery.isLoading ? (
            <Card className="p-8 text-center text-xs text-muted-foreground">
              Loading cloakroom sections and vault slot numbers...
            </Card>
          ) : sections.length === 0 ? (
            <Card className="p-10 text-center space-y-3 border-dashed">
              <div className="h-11 w-11 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center">
                <Grid3X3 className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-foreground">No Cloakroom Sections Configured</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Create your first cloakroom section (e.g. General Bell Vault with slots A-01 to A-10, or VIP Vault B-01 to B-05) so bell staff can assign numbered slots like rooms.
              </p>
              <Button size="sm" className="gap-1.5" onClick={() => setIsSectionModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Create Cloakroom Section
              </Button>
            </Card>
          ) : (
            <div className="space-y-4">
              {sections.map((section) => (
                <Card key={section.id}>
                  <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-base">{section.name}</CardTitle>
                        <Badge variant="outline" className="font-mono">
                          Code: {section.code}
                        </Badge>
                        <Badge variant="neutral">
                          {CATEGORY_LABELS[section.category] || section.category}
                        </Badge>
                      </div>
                      {section.description && (
                        <p className="text-xs text-muted-foreground mt-1">{section.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-muted-foreground">
                        {section.availableSlots}/{section.totalSlots} available
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={() => {
                          setSlotSectionId(section.id)
                          setIsSlotModalOpen(true)
                        }}
                      >
                        <Plus className="h-3 w-3" />
                        Add Slot
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-rose-600 hover:bg-rose-500/10"
                        title="Delete Section"
                        onClick={() => setSectionToDelete(section)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-4">
                    {(!section.slots || section.slots.length === 0) ? (
                      <p className="text-xs text-muted-foreground py-4 text-center">
                        No numbered slots in this section yet. Click &quot;Add Slot&quot; to add numbers.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
                        {section.slots.map((slot) => {
                          const isAvailable = slot.status === 'available'
                          const isOccupied = slot.status === 'occupied'
                          return (
                            <div
                              key={slot.id}
                              className={`rounded-xl border p-3 text-xs transition-all space-y-2 ${
                                isAvailable
                                  ? 'border-emerald-500/40 bg-emerald-500/[0.04]'
                                  : isOccupied
                                  ? 'border-amber-500/40 bg-amber-500/[0.06]'
                                  : 'border-purple-500/40 bg-purple-500/[0.05]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono font-bold text-sm text-foreground">
                                  {slot.slotNumber}
                                </span>
                                <Badge
                                  variant={
                                    isAvailable ? 'success' : isOccupied ? 'warning' : 'neutral'
                                  }
                                >
                                  {slot.status.toUpperCase()}
                                </Badge>
                              </div>

                              {isOccupied && (
                                <div className="text-[11px] text-muted-foreground space-y-0.5">
                                  <div className="font-mono font-semibold text-primary truncate">
                                    {slot.activeTicketNumber || 'Stored Ticket'}
                                  </div>
                                  {slot.activeGuestName && (
                                    <div className="truncate">{slot.activeGuestName}</div>
                                  )}
                                </div>
                              )}

                              <div className="flex items-center justify-between gap-1 pt-1">
                                {isAvailable && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-6 px-2 text-[11px]"
                                    onClick={() => openIssueModal(slot)}
                                  >
                                    Store
                                  </Button>
                                )}
                                {!isOccupied && (
                                  <div className="flex items-center gap-1 ml-auto">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 px-1.5 text-[11px]"
                                      title={isAvailable ? 'Mark Maintenance' : 'Mark Available'}
                                      onClick={() =>
                                        toggleSlotMutation.mutate({
                                          slotId: slot.id,
                                          status: isAvailable ? 'maintenance' : 'available',
                                        })
                                      }
                                    >
                                      <Wrench className="h-3 w-3" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 px-1.5 text-rose-600 hover:bg-rose-500/10"
                                      title="Delete Slot"
                                      onClick={() => deleteSlotMutation.mutate(slot.id)}
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Issue Tag Modal */}
      <Modal
        isOpen={isIssueOpen}
        onClose={() => setIsIssueOpen(false)}
        title="Check Luggage into Cloakroom"
        description="Print luggage tag barcode and assign vault storage slot"
        maxWidth="md"
      >
        <form onSubmit={handleIssueTicket} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-foreground mb-1">Guest Owner Full Name *</label>
            <input
              type="text"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="Guest full name"
              required
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Guest Room # (Optional)</label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="e.g. 501"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Contact Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +1 555 0199"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Total Piece Count *</label>
              <input
                type="number"
                min="1"
                value={count}
                onChange={(e) => setCount(e.target.value)}
                required
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-foreground mb-1">Item Descriptions & Identifiers *</label>
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="e.g. 2 Black Samsonite Hard-cases, 1 Leather Suit Bag"
              required
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block font-semibold text-foreground">Vault Storage Rack / Slot Number *</label>
              <button
                type="button"
                className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                onClick={() => {
                  setIsIssueOpen(false)
                  setActiveTab('sections')
                  setIsSectionModalOpen(true)
                }}
              >
                + Manage Sections
              </button>
            </div>
            <select
              aria-label="Vault Storage Rack Location"
              value={selectedSlotId}
              onChange={(e) => setSelectedSlotId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
            >
              {availableSlots.map((sl) => (
                <option key={sl.id} value={sl.id}>
                  {`${sl.slotNumber} — ${sl.sectionName} (${CATEGORY_LABELS[sl.category] || sl.category})`}
                </option>
              ))}
              <option value="__manual__">Custom / Manual Rack Location...</option>
            </select>

            {(selectedSlotId === '__manual__' || availableSlots.length === 0) && (
              <input
                type="text"
                required
                value={manualRack}
                onChange={(e) => setManualRack(e.target.value)}
                placeholder="Enter rack / slot number (e.g. Rack A-01, VIP B-04)"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setIsIssueOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={issueMutation.isPending}>
              Print Tag & Store
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Cloakroom Section Modal */}
      <Modal
        isOpen={isSectionModalOpen}
        onClose={() => setIsSectionModalOpen(false)}
        title="Add Cloakroom Section & Numbered Slots"
        description="Define a storage zone and automatically generate numbered vault slots"
        maxWidth="md"
      >
        <form onSubmit={handleCreateSection} className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-semibold text-foreground mb-1">Section Name *</label>
              <input
                type="text"
                required
                value={secName}
                onChange={(e) => setSecName(e.target.value)}
                placeholder="e.g. General Bell Vault"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Slot Prefix *</label>
              <input
                type="text"
                required
                maxLength={12}
                value={secCode}
                onChange={(e) => setSecCode(e.target.value.toUpperCase())}
                placeholder="e.g. A"
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground font-mono focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-foreground mb-1">Category *</label>
              <select
                value={secCategory}
                onChange={(e) => setSecCategory(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
              >
                <option value="general">General Bell Vault</option>
                <option value="vip">VIP High Security</option>
                <option value="cold_storage">Cold Room Storage</option>
                <option value="oversized">Oversized / Golf</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Start # *</label>
              <input
                type="number"
                min={1}
                required
                value={secStartNumber}
                onChange={(e) => setSecStartNumber(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground font-mono focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block font-semibold text-foreground mb-1">Slot Count *</label>
              <input
                type="number"
                min={1}
                max={100}
                required
                value={secSlotCount}
                onChange={(e) => setSecSlotCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground font-mono focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-2.5 text-[11px] text-muted-foreground">
            Slot Numbers Preview:{' '}
            <span className="font-mono font-bold text-foreground">
              {formatSlotPreview(secCode, secStartNumber, secSlotCount)}
            </span>
          </div>

          <div>
            <label className="block font-semibold text-foreground mb-1">Description (Optional)</label>
            <input
              type="text"
              value={secDescription}
              onChange={(e) => setSecDescription(e.target.value)}
              placeholder="e.g. Lobby Bell Desk Left Wing"
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsSectionModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={createSectionMutation.isPending}>
              Create Section & Slots
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Individual Slot Number Modal */}
      <Modal
        isOpen={isSlotModalOpen}
        onClose={() => setIsSlotModalOpen(false)}
        title="Add Cloakroom Slot Number"
        description="Add an additional numbered rack or locker slot to an existing section"
        maxWidth="sm"
      >
        <form onSubmit={handleCreateSlot} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-foreground mb-1">Cloakroom Section *</label>
            <select
              required
              value={slotSectionId}
              onChange={(e) => setSlotSectionId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
            >
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name} ({sec.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-foreground mb-1">Slot / Locker Number *</label>
            <input
              type="text"
              required
              value={newSlotNumber}
              onChange={(e) => setNewSlotNumber(e.target.value.toUpperCase())}
              placeholder="e.g. A-11 or VIP-06"
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground font-mono focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block font-semibold text-foreground mb-1">Notes (Optional)</label>
            <input
              type="text"
              value={slotNotes}
              onChange={(e) => setSlotNotes(e.target.value)}
              placeholder="e.g. Top shelf, oversized trunk capacity"
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsSlotModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={createSlotMutation.isPending}>
              Add Slot
            </Button>
          </div>
        </form>
      </Modal>

      {/* Release Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={!!ticketToRelease}
        onClose={() => setTicketToRelease(null)}
        onConfirm={() => {
          if (!ticketToRelease) return
          releaseMutation.mutate(ticketToRelease.id)
        }}
        title="Verify Baggage Claim & Release"
        message={`Verify matching claim receipt ticket ${ticketToRelease?.ticketNumber} before releasing ${ticketToRelease?.itemCount} items to ${ticketToRelease?.ownerName}.`}
        confirmText="Confirm Baggage Release"
        isDestructive={false}
        isLoading={releaseMutation.isPending}
      />

      {/* Delete Section Confirmation */}
      <ConfirmationDialog
        isOpen={!!sectionToDelete}
        onClose={() => setSectionToDelete(null)}
        onConfirm={() => {
          if (!sectionToDelete) return
          deleteSectionMutation.mutate(sectionToDelete.id)
        }}
        title="Delete Cloakroom Section"
        message={`Delete cloakroom section "${sectionToDelete?.name}" and its unoccupied slots?`}
        confirmText="Delete Section"
        isLoading={deleteSectionMutation.isPending}
      />
    </div>
  )
}
