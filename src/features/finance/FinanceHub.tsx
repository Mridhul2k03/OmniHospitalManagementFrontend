import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTenant } from '@/context/useTenant'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { StatCard } from '@/components/ui/stat-card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { useToast } from '@/components/ui/toast'
import { DollarSign, ShieldAlert, ArrowDownRight, ArrowUpRight, Lock, FileSpreadsheet, RotateCcw } from 'lucide-react'
import { foliosApi } from '@/api/endpoints/folios.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { sumCents, fromCents, formatMoney } from '@/utils/money'

export const FinanceHub: React.FC = () => {
  const queryClient = useQueryClient()
  const { activeProperty } = useTenant()
  const propertyId = activeProperty.id || ''
  const { success, error: toastError } = useToast()

  const [isNightAuditOpen, setIsNightAuditOpen] = useState(false)
  const [isExportingGL, setIsExportingGL] = useState(false)
  const [refundTarget, setRefundTarget] = useState<{ id: string; amount: number; ref: string } | null>(null)
  const [auditReport, setAuditReport] = useState<{
    dailyRevenue: number
    receivables: number
    paymentsReconciled: number
    vaultCash: number | null
  } | null>(null)

  const paymentsQuery = useQuery({
    queryKey: QUERY_KEYS.payments(propertyId),
    queryFn: () => foliosApi.getPayments(),
  })

  const chargeEventsQuery = useQuery({
    queryKey: QUERY_KEYS.chargeEvents(propertyId),
    queryFn: () => foliosApi.getChargeEvents(),
  })

  const transactions = paymentsQuery.data || []
  const chargeEvents = chargeEventsQuery.data || []
  const totalPaid = fromCents(sumCents(transactions.map((p: any) => p.amount)))

  const nightAuditMutation = useMutation({
    mutationFn: () => foliosApi.runNightAudit(),
    onSuccess: (res) => {
      setAuditReport({
        dailyRevenue: res?.total_daily_revenue ?? 0,
        receivables: res?.total_outstanding_receivables ?? 0,
        paymentsReconciled: res?.total_payments_reconciled ?? totalPaid,
        vaultCash: res?.vault_cash ?? null,
      })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.payments(propertyId) })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.folios(propertyId) })
      setIsNightAuditOpen(false)
      success('Daily Ledger Closed & Reconciled', res?.message || 'Night audit executed successfully.')
    },
    onError: (err: unknown) => {
      toastError('Night Audit Failed', (err as { message?: string })?.message || 'Could not reach backend night audit service.')
    },
  })

  const refundMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      foliosApi.refundPayment(id, { reason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.payments(propertyId) })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.folios(propertyId) })
      setRefundTarget(null)
      success('Payment Refund Processed', 'Refund transaction recorded on backend ledger.')
    },
    onError: (err: unknown) => {
      toastError('Refund Failed', (err as { message?: string })?.message || 'Backend refused refund request.')
    },
  })

  const handleExportGLCsv = async () => {
    setIsExportingGL(true)
    try {
      await foliosApi.exportGeneralLedgerCsv()
      success('General Ledger Exported', 'GL transactions CSV downloaded successfully.')
    } catch {
      toastError('Export Failed', 'Unable to export General Ledger CSV from backend.')
    } finally {
      setIsExportingGL(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Accounting & Night Audit</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Cashier reconciliation, charge events, daily closing and general ledger synchronizer
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportGLCsv} isLoading={isExportingGL}>
            <FileSpreadsheet className="h-3.5 w-3.5 mr-1.5" />
            Export GL CSV
          </Button>
          <Button size="sm" className="bg-purple-600 hover:bg-purple-700 gap-1.5" onClick={() => setIsNightAuditOpen(true)}>
            <Lock className="h-3.5 w-3.5" />
            Execute Night Audit & Day Close
          </Button>
        </div>
      </div>

      {paymentsQuery.isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
          Unable to load payments ledger from backend.
        </div>
      )}

      {/* Finance KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Gross Daily Revenue"
          value={auditReport ? formatMoney(auditReport.dailyRevenue) : 'Pending Audit'}
          subtitle="Night Audit Snapshot"
          icon={<DollarSign className="h-4 w-4" />}
        />
        <StatCard
          title="Accounts Receivable"
          value={auditReport ? formatMoney(auditReport.receivables) : `${chargeEvents.length} Events`}
          subtitle={auditReport ? 'Outstanding Balances' : 'Live Charge Events'}
          icon={<ArrowUpRight className="h-4 w-4 text-emerald-600" />}
        />
        <StatCard
          title="Settlements Reconciled"
          value={formatMoney(auditReport?.paymentsReconciled ?? totalPaid)}
          subtitle="Verified Gateway Receipts"
          icon={<ArrowDownRight className="h-4 w-4 text-emerald-600" />}
        />
        <StatCard
          title="Cash Drawer Reconciliation"
          value={auditReport?.vaultCash !== null && auditReport?.vaultCash !== undefined ? formatMoney(auditReport.vaultCash) : 'Pending Close'}
          subtitle="Night Audit Drawer"
          icon={<ShieldAlert className="h-4 w-4 text-amber-600" />}
        />
      </div>

      {/* Recent Settlements */}
      <Card>
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-base">Recent Settlements & Gateway Payments ({transactions.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Transaction Ref</TableHead>
                <TableHead>Folio / Account</TableHead>
                <TableHead>Channel / Gateway</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Timestamp</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paymentsQuery.isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-xs">
                    Loading payment settlements...
                  </TableCell>
                </TableRow>
              ) : transactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-xs">
                    No payment transactions recorded.
                  </TableCell>
                </TableRow>
              ) : (
                transactions.map((t: any) => {
                  const txRef = t.transaction_id || `TXN-${String(t.id).substring(0, 8)}`
                  const status = String(t.status || 'paid').toLowerCase()
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="font-mono font-bold text-xs text-primary">{txRef}</TableCell>
                      <TableCell className="font-semibold text-xs text-foreground">{t.folio_number || t.folio || 'Folio Check'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{t.gateway || 'Front Desk Gateway'}</TableCell>
                      <TableCell className="font-bold text-xs font-mono text-foreground">{formatMoney(t.amount)}</TableCell>
                      <TableCell className="text-xs font-mono">{t.payment_method || 'CREDIT_CARD'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {t.paid_at ? String(t.paid_at).slice(0, 16).replace('T', ' ') : 'Recent'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={status === 'refunded' ? 'warning' : 'success'}>
                          {status === 'refunded' ? 'Refunded' : 'Settled & Verified'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {status !== 'refunded' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs text-rose-600 hover:bg-rose-500/10"
                            onClick={() => setRefundTarget({ id: t.id, amount: Number(t.amount || 0), ref: txRef })}
                          >
                            <RotateCcw className="h-3 w-3 mr-1" />
                            Refund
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

      {/* Night Audit Modal */}
      <Modal
        isOpen={isNightAuditOpen}
        onClose={() => setIsNightAuditOpen(false)}
        title="Automated Night Audit & Day Closing Wizard"
        description={`Execute daily reconciliation for business day ${new Date().toISOString().split('T')[0]}`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <div className="space-y-2">
            {[
              { label: 'Automatic Room Charge Posting for In-House Guests', status: 'Included' },
              { label: 'POS Terminal Cashier Drawer Settlement', status: 'Included' },
              { label: 'Payment Gateway Reconciliation Check', status: 'Included' },
              { label: 'Accounts Receivable & Ledger Snapshot', status: 'Included' },
            ].map((step, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30">
                <span className="font-medium text-foreground">{step.label}</span>
                <Badge variant="outline">{step.status}</Badge>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button variant="outline" onClick={() => setIsNightAuditOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-purple-600 hover:bg-purple-700"
              isLoading={nightAuditMutation.isPending}
              onClick={() => nightAuditMutation.mutate()}
            >
              Finalize Night Audit & Roll Date
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmationDialog
        isOpen={!!refundTarget}
        onClose={() => setRefundTarget(null)}
        onConfirm={(reason) => {
          if (!refundTarget) return
          refundMutation.mutate({
            id: refundTarget.id,
            reason: reason || 'Authorized cashier refund',
          })
        }}
        title="Authorize Payment Refund"
        message={`Process refund for transaction ${refundTarget?.ref} (${formatMoney(refundTarget?.amount)})?`}
        confirmText="Confirm Refund"
        requireReason={true}
        reasonLabel="Mandatory Refund Audit Reason"
      />
    </div>
  )
}
