import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTenant } from '@/context/useTenant'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { useToast } from '@/components/ui/toast'
import { UnifiedFolio, FolioChargeItem } from '@/types'
import { foliosApi } from '@/api/endpoints/folios.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { toCents, fromCents, formatMoney, createIdempotencyKey } from '@/utils/money'
import {
  PlusCircle,
  CreditCard,
  Ban,
  Printer,
  FileCheck2,
  Percent,
  Split,
  Lock,
} from 'lucide-react'

const EMPTY_FOLIO: UnifiedFolio = {
  id: '',
  reservationId: '',
  reservationCode: '',
  propertyId: '',
  guestName: 'No Active Guest',
  roomNumber: '-',
  subtotal: 0,
  totalTax: 0,
  totalAmount: 0,
  totalPaid: 0,
  balanceDue: 0,
  status: 'open',
  charges: [],
  payments: [],
}

export const FoliosHub: React.FC = () => {
  const [searchParams] = useSearchParams()
  const requestedReservationId = searchParams.get('reservationId') || ''
  const requestedReservationCode = searchParams.get('code') || ''
  const queryClient = useQueryClient()
  const { activeProperty } = useTenant()
  const propertyId = activeProperty.id || ''
  const { success, error: toastError } = useToast()

  const [selectedFolioId, setSelectedFolioId] = useState<string>('')
  const [isAddChargeOpen, setIsAddChargeOpen] = useState(false)
  const [isPaymentOpen, setIsPaymentOpen] = useState(false)
  const [isSplitOpen, setIsSplitOpen] = useState(false)
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false)
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = useState(false)
  const [chargeToVoid, setChargeToVoid] = useState<FolioChargeItem | null>(null)
  const [isPrinting, setIsPrinting] = useState(false)

  // Charge form state + idempotency key per modal session
  const [newCategory, setNewCategory] = useState<string>('laundry')
  const [newOutlet, setNewOutlet] = useState('Valet Express Laundry')
  const [newDesc, setNewDesc] = useState('Evening Dry Cleaning Service')
  const [newAmount, setNewAmount] = useState('45.00')
  const [chargeIdemKey, setChargeIdemKey] = useState(() => createIdempotencyKey('chg'))

  // Settlement payment state
  const [paymentAmount, setPaymentAmount] = useState('0')
  const [paymentMethod, setPaymentMethod] = useState<'credit_card' | 'cash' | 'corporate_account'>('credit_card')
  const [payIdemKey, setPayIdemKey] = useState(() => createIdempotencyKey('pay'))

  // Split payment state
  const [splitCardAmount, setSplitCardAmount] = useState('0')
  const [splitCashAmount, setSplitCashAmount] = useState('0')
  const [splitIdemKey, setSplitIdemKey] = useState(() => createIdempotencyKey('split'))

  // Adjustment state
  const [adjType, setAdjType] = useState<'DISCOUNT' | 'ADJUSTMENT'>('DISCOUNT')
  const [adjAmount, setAdjAmount] = useState('25.00')
  const [adjReason, setAdjReason] = useState('')
  const [adjIdemKey, setAdjIdemKey] = useState(() => createIdempotencyKey('adj'))

  const foliosQuery = useQuery({
    queryKey: QUERY_KEYS.folios(propertyId),
    queryFn: () => foliosApi.getFolios(),
  })

  const foliosList = foliosQuery.data || []
  const matchedFolio =
    requestedReservationId || requestedReservationCode
      ? foliosList.find(
          (f) =>
            (requestedReservationId && f.reservationId === requestedReservationId) ||
            (requestedReservationCode && f.reservationCode === requestedReservationCode)
        )
      : undefined
  const folio = foliosList.find((f) => f.id === selectedFolioId) || matchedFolio || foliosList[0] || EMPTY_FOLIO

  const invalidateFolios = () => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.folios(propertyId) })
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.payments(propertyId) })
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chargeEvents(propertyId) })
  }

  const postChargeMutation = useMutation({
    mutationFn: () =>
      foliosApi.postCharge(folio.id, {
        department: (newCategory === 'restaurant' || newCategory === 'spa' || newCategory === 'laundry' || newCategory === 'minibar'
          ? newCategory
          : 'room') as string,
        description: newDesc,
        amount: fromCents(toCents(newAmount)),
        referenceNumber: newOutlet,
        idempotencyKey: chargeIdemKey,
      }),
    onSuccess: () => {
      invalidateFolios()
      setIsAddChargeOpen(false)
      setChargeIdemKey(createIdempotencyKey('chg'))
      success('Charge Posted', `${newDesc} billed to Room ${folio.roomNumber}.`)
    },
    onError: (err: unknown) => {
      toastError('Failed to Post Charge', (err as { message?: string })?.message || 'Backend error.')
    },
  })

  const voidChargeMutation = useMutation({
    mutationFn: ({ chargeId, reason }: { chargeId: string; reason: string }) =>
      foliosApi.voidCharge(folio.id, chargeId, reason),
    onSuccess: (_res, vars) => {
      invalidateFolios()
      setChargeToVoid(null)
      success('Charge Voided with Audit Trail', `Audit reason recorded: ${vars.reason}`)
    },
    onError: (err: unknown) => {
      toastError('Void Failed', (err as { message?: string })?.message || 'Unable to void charge.')
    },
  })

  const settlePaymentMutation = useMutation({
    mutationFn: () =>
      foliosApi.settlePayment(folio.id, {
        amount: fromCents(toCents(paymentAmount)),
        paymentMethod,
        idempotencyKey: payIdemKey,
      }),
    onSuccess: () => {
      invalidateFolios()
      setIsPaymentOpen(false)
      setPayIdemKey(createIdempotencyKey('pay'))
      success('Payment Collected', `${formatMoney(paymentAmount)} settled on Folio ${folio.id}.`)
    },
    onError: (err: unknown) => {
      toastError('Payment Failed', (err as { message?: string })?.message || 'Unable to process payment.')
    },
  })

  const splitPaymentMutation = useMutation({
    mutationFn: () => {
      const splits: Array<{ payment_method: string; amount: number }> = []
      if (toCents(splitCardAmount) > 0) {
        splits.push({ payment_method: 'CREDIT_CARD', amount: fromCents(toCents(splitCardAmount)) })
      }
      if (toCents(splitCashAmount) > 0) {
        splits.push({ payment_method: 'CASH', amount: fromCents(toCents(splitCashAmount)) })
      }
      return foliosApi.splitPayment({
        folio_id: folio.id,
        splits,
        idempotencyKey: splitIdemKey,
      })
    },
    onSuccess: () => {
      invalidateFolios()
      setIsSplitOpen(false)
      setSplitIdemKey(createIdempotencyKey('split'))
      success('Split Settlement Completed', 'Split payments recorded against folio.')
    },
    onError: (err: unknown) => {
      toastError('Split Payment Failed', (err as { message?: string })?.message || 'Backend rejected split payment.')
    },
  })

  const adjustmentMutation = useMutation({
    mutationFn: () =>
      foliosApi.postAdjustment(folio.id, {
        type: adjType,
        amount: fromCents(toCents(adjAmount)),
        reason: adjReason,
        idempotencyKey: adjIdemKey,
      }),
    onSuccess: () => {
      invalidateFolios()
      setIsAdjustmentOpen(false)
      setAdjReason('')
      setAdjIdemKey(createIdempotencyKey('adj'))
      success('Adjustment Posted', `${adjType} applied to Folio #${folio.id}.`)
    },
    onError: (err: unknown) => {
      toastError('Adjustment Failed', (err as { message?: string })?.message || 'Unable to post adjustment.')
    },
  })

  const closeFolioMutation = useMutation({
    mutationFn: () => foliosApi.closeFolio(folio.id),
    onSuccess: () => {
      invalidateFolios()
      setIsCloseConfirmOpen(false)
      success('Folio Closed', `Folio #${folio.id} closed cleanly.`)
    },
    onError: (err: unknown) => {
      toastError('Close Folio Failed', (err as { message?: string })?.message || 'Cannot close folio on backend.')
    },
  })

  const handlePrintInvoice = async () => {
    if (!folio.id) return
    setIsPrinting(true)
    try {
      await foliosApi.downloadInvoicePdf(folio.id, `Tax-Invoice-${folio.reservationCode || folio.id}.pdf`)
      success('Folio Invoice Downloaded', `Tax invoice PDF generated for ${folio.guestName}.`)
    } catch {
      toastError('Invoice Download Failed', 'Could not download tax invoice PDF from backend.')
    } finally {
      setIsPrinting(false)
    }
  }

  const handleGenerateInvoice = async () => {
    if (!folio.id) return
    try {
      await foliosApi.generateInvoice(folio.id)
      success('Invoice Generated', `Official invoice record created for ${folio.guestName}.`)
    } catch (err: unknown) {
      toastError('Invoice Generation Failed', (err as { message?: string })?.message || 'Unable to generate invoice.')
    }
  }

  if (!foliosQuery.isLoading && (!folio.id || foliosList.length === 0)) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Unified Master Folio</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Authoritative Guest Billing Ledger</p>
          </div>
        </div>
        <Card className="p-12 text-center bg-card border-dashed">
          <div className="max-w-md mx-auto space-y-3">
            <div className="h-12 w-12 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center">
              <CreditCard className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-foreground">No Open Guest Folios</h3>
            <p className="text-sm text-muted-foreground">
              There are currently no active folios for this property. Master folios are automatically provisioned when reservations check in at the Front Desk.
            </p>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Unified Master Folio</h1>
            <Badge variant={folio.status === 'settled' || folio.status === 'closed' ? 'success' : 'warning'}>
              {folio.status.toUpperCase()}
            </Badge>
            {foliosList.length > 1 && (
              <select
                value={folio.id}
                onChange={(e) => {
                  const target = foliosList.find((f) => f.id === e.target.value)
                  if (target) {
                    setSelectedFolioId(target.id)
                    setPaymentAmount(String(target.balanceDue))
                  }
                }}
                className="text-xs border rounded px-2 py-1 bg-background text-foreground ml-2"
              >
                {foliosList.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.guestName} - Room {f.roomNumber}
                  </option>
                ))}
              </select>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time multi-department charge ledger for <span className="font-bold text-foreground">{folio.guestName}</span> • Room {folio.roomNumber}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePrintInvoice} isLoading={isPrinting}>
            <Printer className="h-3.5 w-3.5 mr-1.5" />
            Print PDF
          </Button>
          <Button variant="outline" size="sm" onClick={handleGenerateInvoice}>
            <FileCheck2 className="h-3.5 w-3.5 mr-1.5" />
            Issue Invoice
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setAdjIdemKey(createIdempotencyKey('adj'))
              setIsAdjustmentOpen(true)
            }}
          >
            <Percent className="h-3.5 w-3.5 mr-1.5" />
            Adjustment
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setChargeIdemKey(createIdempotencyKey('chg'))
              setIsAddChargeOpen(true)
            }}
          >
            <PlusCircle className="h-3.5 w-3.5 mr-1.5 text-primary" />
            Post Charge
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const half = fromCents(Math.round(toCents(folio.balanceDue) / 2))
              const rest = fromCents(toCents(folio.balanceDue) - toCents(half))
              setSplitCardAmount(String(half))
              setSplitCashAmount(String(rest))
              setSplitIdemKey(createIdempotencyKey('split'))
              setIsSplitOpen(true)
            }}
          >
            <Split className="h-3.5 w-3.5 mr-1.5" />
            Split Pay
          </Button>
          <Button
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
            onClick={() => {
              setPaymentAmount(String(folio.balanceDue))
              setPayIdemKey(createIdempotencyKey('pay'))
              setIsPaymentOpen(true)
            }}
          >
            <CreditCard className="h-3.5 w-3.5" />
            Collect Payment
          </Button>
          {folio.status === 'open' && toCents(folio.balanceDue) <= 0 && (
            <Button variant="secondary" size="sm" onClick={() => setIsCloseConfirmOpen(true)}>
              <Lock className="h-3.5 w-3.5 mr-1.5" />
              Close Folio
            </Button>
          )}
        </div>
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="bg-card">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-muted-foreground">Subtotal Before Tax</span>
            <p className="text-xl font-bold text-foreground mt-1">{formatMoney(folio.subtotal)}</p>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-muted-foreground">Taxes & Levies</span>
            <p className="text-xl font-bold text-foreground mt-1">{formatMoney(folio.totalTax)}</p>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-muted-foreground">Total Payments Received</span>
            <p className="text-xl font-bold text-emerald-600 mt-1">{formatMoney(folio.totalPaid)}</p>
          </CardContent>
        </Card>
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-5">
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">Authoritative Balance Due</span>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
              {formatMoney(folio.balanceDue)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Itemized Charges Table */}
      <Card>
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Itemized Guest Folio Charges</span>
            <span className="text-xs font-normal text-muted-foreground font-mono">Folio #{folio.id}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category & Outlet</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Tax</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Timestamp & Audit</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {folio.charges.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">
                    No charges posted to this folio yet.
                  </TableCell>
                </TableRow>
              ) : (
                folio.charges.map((charge) => (
                  <TableRow key={charge.id} className={charge.isVoided ? 'opacity-40 bg-muted/20 line-through' : ''}>
                    <TableCell>
                      <div className="font-semibold text-xs text-foreground uppercase tracking-wide">{charge.category}</div>
                      <div className="text-[10px] text-muted-foreground font-medium">{charge.outletName}</div>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs font-medium text-foreground">{charge.description}</p>
                      {charge.isVoided && (
                        <p className="text-[10px] text-rose-600 font-bold not-italic">
                          VOIDED: "{charge.voidReason}"
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-mono">{charge.quantity}</TableCell>
                    <TableCell className="text-xs font-mono">{formatMoney(charge.unitPrice)}</TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">{formatMoney(charge.taxAmount)}</TableCell>
                    <TableCell className="text-xs font-bold text-foreground font-mono">{formatMoney(charge.totalAmount)}</TableCell>
                    <TableCell className="text-[11px] text-muted-foreground">
                      <div>{charge.postedAt}</div>
                      <div className="text-[10px] text-muted-foreground/80 font-mono">{charge.postedBy}</div>
                    </TableCell>
                    <TableCell className="text-right">
                      {!charge.isVoided && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-500/10"
                          onClick={() => setChargeToVoid(charge)}
                        >
                          <Ban className="h-3.5 w-3.5 mr-1" />
                          Void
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

      {/* Payment Settlement History */}
      <Card>
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-base">Settlement & Payment Receipts</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Payment Method</TableHead>
                <TableHead>Reference / Auth Code</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Processed At</TableHead>
                <TableHead>Cashier</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {folio.payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-xs text-muted-foreground">
                    No payments recorded on this folio.
                  </TableCell>
                </TableRow>
              ) : (
                folio.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-semibold text-xs capitalize">
                      {p.paymentMethod.replace(/_/g, ' ')}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{p.transactionReference}</TableCell>
                    <TableCell className="font-bold text-xs text-emerald-600 font-mono">{formatMoney(p.amount)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{p.timestamp}</TableCell>
                    <TableCell className="text-xs">{p.processedBy}</TableCell>
                    <TableCell>
                      <Badge variant="success">Settled</Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Post Charge Modal */}
      <Modal
        isOpen={isAddChargeOpen}
        onClose={() => setIsAddChargeOpen(false)}
        title="Post Charge to Guest Folio"
        description={`Posting directly to Room ${folio.roomNumber} (${folio.guestName})`}
        maxWidth="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (postChargeMutation.isPending) return
            if (toCents(newAmount) <= 0) {
              toastError('Invalid Amount', 'Charge amount must be greater than zero.')
              return
            }
            postChargeMutation.mutate()
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-foreground mb-1">Outlet / Service Category</label>
            <select
              value={newCategory}
              onChange={(e) => {
                setNewCategory(e.target.value)
                if (e.target.value === 'restaurant') setNewOutlet('The Palm Court Fine Dining')
                if (e.target.value === 'spa') setNewOutlet('Lotus Ayurvedic Wellness')
                if (e.target.value === 'laundry') setNewOutlet('Valet Express Laundry')
                if (e.target.value === 'minibar') setNewOutlet('In-Room Bar Refill')
              }}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground"
            >
              <option value="laundry">Laundry & Valet Service</option>
              <option value="restaurant">Restaurant & Dining</option>
              <option value="spa">Spa & Wellness Center</option>
              <option value="minibar">Minibar Consumption</option>
              <option value="transport">Chauffeur / Airport Transfer</option>
              <option value="other">Miscellaneous Concierge Service</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-foreground mb-1">Charge Description</label>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            />
          </div>
          <div>
            <label className="block font-semibold text-foreground mb-1">Base Amount ($ USD)</label>
            <input
              type="number"
              step="0.01"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-3">
            <Button variant="outline" type="button" onClick={() => setIsAddChargeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={postChargeMutation.isPending}>
              Post to Folio
            </Button>
          </div>
        </form>
      </Modal>

      {/* Settle Payment Modal */}
      <Modal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        title="Collect & Settle Folio Balance"
        description={`Master Folio #${folio.id} • Room ${folio.roomNumber}`}
        maxWidth="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (settlePaymentMutation.isPending) return
            const amtCents = toCents(paymentAmount)
            const balCents = toCents(folio.balanceDue)
            if (amtCents <= 0) {
              toastError('Invalid Amount', 'Payment amount must be greater than zero.')
              return
            }
            if (amtCents > balCents + 1) {
              toastError('Invalid Amount', `Payment cannot exceed balance due (${formatMoney(folio.balanceDue)}).`)
              return
            }
            settlePaymentMutation.mutate()
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-foreground mb-1">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as 'credit_card' | 'cash' | 'corporate_account')}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            >
              <option value="credit_card">Credit Card (AMEX / Visa / Mastercard)</option>
              <option value="cash">Cash Settlement (Front Desk Drawer)</option>
              <option value="corporate_account">Direct Corporate Billing Account</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-foreground mb-1">Settlement Amount ($ USD)</label>
            <input
              type="number"
              step="0.01"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-background p-2 text-sm font-bold"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-3">
            <Button variant="outline" type="button" onClick={() => setIsPaymentOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700" isLoading={settlePaymentMutation.isPending}>
              Process Settlement
            </Button>
          </div>
        </form>
      </Modal>

      {/* Split Payment Modal */}
      <Modal
        isOpen={isSplitOpen}
        onClose={() => setIsSplitOpen(false)}
        title="Split Payment Across Tenders"
        description={`Balance Due: ${formatMoney(folio.balanceDue)}`}
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (splitPaymentMutation.isPending) return
            const sum = toCents(splitCardAmount) + toCents(splitCashAmount)
            if (sum <= 0 || sum > toCents(folio.balanceDue) + 1) {
              toastError('Invalid Split Total', 'Combined tenders must be > $0 and <= balance due.')
              return
            }
            splitPaymentMutation.mutate()
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold mb-1">Credit Card Portion ($ USD)</label>
            <input
              type="number"
              step="0.01"
              value={splitCardAmount}
              onChange={(e) => setSplitCardAmount(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Cash Portion ($ USD)</label>
            <input
              type="number"
              step="0.01"
              value={splitCashAmount}
              onChange={(e) => setSplitCashAmount(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsSplitOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={splitPaymentMutation.isPending}>
              Submit Split Payment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Adjustment / Discount Modal */}
      <Modal
        isOpen={isAdjustmentOpen}
        onClose={() => setIsAdjustmentOpen(false)}
        title="Post Folio Adjustment / Allowance"
        description={`Master Folio #${folio.id}`}
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (adjustmentMutation.isPending || !adjReason.trim()) return
            adjustmentMutation.mutate()
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold mb-1">Adjustment Type</label>
            <select
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as 'DISCOUNT' | 'ADJUSTMENT')}
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            >
              <option value="DISCOUNT">Discount / Rebate</option>
              <option value="ADJUSTMENT">Rate / Ledger Adjustment</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Amount ($ USD)</label>
            <input
              type="number"
              step="0.01"
              value={adjAmount}
              onChange={(e) => setAdjAmount(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Audit Reason *</label>
            <input
              type="text"
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="e.g. Service recovery credit"
              required
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsAdjustmentOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={adjustmentMutation.isPending}>
              Post Adjustment
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        isOpen={!!chargeToVoid}
        onClose={() => setChargeToVoid(null)}
        onConfirm={(reason) => {
          if (!chargeToVoid || !reason?.trim()) {
            toastError('Reason Required', 'A mandatory audit reason is required to void charges.')
            return
          }
          voidChargeMutation.mutate({ chargeId: chargeToVoid.id, reason })
        }}
        title="Void Folio Charge Line"
        message={`Void "${chargeToVoid?.description}" (${formatMoney(chargeToVoid?.totalAmount)}) from Master Folio #${folio.id}?`}
        confirmText="Void Charge"
        requireReason={true}
        reasonLabel="Mandatory Reason for Voiding (Auditor Inspected)"
      />

      <ConfirmationDialog
        isOpen={isCloseConfirmOpen}
        onClose={() => setIsCloseConfirmOpen(false)}
        onConfirm={() => closeFolioMutation.mutate()}
        title="Close Settled Folio"
        message={`Close Master Folio #${folio.id} for ${folio.guestName}? Closed folios become read-only audit records.`}
        confirmText="Close Folio"
      />
    </div>
  )
}
