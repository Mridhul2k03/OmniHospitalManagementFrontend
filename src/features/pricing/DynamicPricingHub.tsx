import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTenant } from '@/context/useTenant'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { useToast } from '@/components/ui/toast'
import { Sliders, RotateCcw, Plus, Tag } from 'lucide-react'
import { roomsApi } from '@/api/endpoints/rooms.api'
import { dynamicPricingApi, PricingRule } from '@/api/endpoints/pricing.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { formatMoney } from '@/utils/money'
import { generateSlug, sanitizeSlugInput } from '@/utils/slug'

export const DynamicPricingHub: React.FC = () => {
  const queryClient = useQueryClient()
  const { activeProperty } = useTenant()
  const propertyId = activeProperty.id || ''
  const { success, error: toastError } = useToast()

  const [activeTab, setActiveTab] = useState<'pricing' | 'rate-plans'>('pricing')
  const [selectedRule, setSelectedRule] = useState<PricingRule | null>(null)
  const [overrideInput, setOverrideInput] = useState('')
  const [isRateInputOpen, setIsRateInputOpen] = useState(false)
  const [isOverrideConfirmOpen, setIsOverrideConfirmOpen] = useState(false)

  // Rate Plan modal
  const [isPlanOpen, setIsPlanOpen] = useState(false)
  const [planName, setPlanName] = useState('')
  const [planCode, setPlanCode] = useState('')
  const [isPlanCodeManual, setIsPlanCodeManual] = useState(false)
  const [planDesc, setPlanDesc] = useState('')

  const rulesQuery = useQuery({
    queryKey: QUERY_KEYS.pricingRules(propertyId),
    queryFn: async () => {
      const serverRules = await dynamicPricingApi.getRules()
      if (Array.isArray(serverRules) && serverRules.length > 0) return serverRules
      const effective = await dynamicPricingApi.getEffectiveRates().catch(() => [])
      return Array.isArray(effective) ? effective : []
    },
  })

  const demandQuery = useQuery({
    queryKey: QUERY_KEYS.demandBands(propertyId),
    queryFn: () => dynamicPricingApi.getDemandBands(),
  })

  const ratePlansQuery = useQuery({
    queryKey: QUERY_KEYS.ratePlans(propertyId),
    queryFn: () => roomsApi.getRatePlans(),
  })

  const rules = rulesQuery.data || []
  const demandBand = demandQuery.data
  const ratePlans = ratePlansQuery.data || []

  const overrideMutation = useMutation({
    mutationFn: ({ rule, rate, reason }: { rule: PricingRule; rate: number; reason: string }) =>
      dynamicPricingApi.setRateOverride({
        ruleId: rule.id,
        roomTypeId: rule.id,
        overrideRate: rate,
        reason,
      }),
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.pricingRules(propertyId) })
      setIsOverrideConfirmOpen(false)
      setSelectedRule(null)
      setOverrideInput('')
      success(
        'Manual Rate Override Enforced',
        `${vars.rule.roomTypeName} rate locked at ${formatMoney(vars.rate)}/night on backend.`
      )
    },
    onError: (err: unknown) => {
      toastError('Override Failed', (err as { message?: string })?.message || 'Could not persist manual rate override.')
    },
  })

  const revokeMutation = useMutation({
    mutationFn: (ruleId: string) => dynamicPricingApi.revokeOverride(ruleId),
    onSuccess: (_res, ruleId) => {
      const target = rules.find((r) => r.id === ruleId)
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.pricingRules(propertyId) })
      success('Override Revoked', `${target?.roomTypeName || 'Room type'} returned to automated dynamic pricing.`)
    },
    onError: (err: unknown) => {
      toastError('Revoke Failed', (err as { message?: string })?.message || 'Could not revoke rate override.')
    },
  })

  const createPlanMutation = useMutation({
    mutationFn: () => {
      const resolvedCode =
        generateSlug(planCode || planName, { uppercase: true, maxLength: 32 }) || 'RATE-PLAN'
      return roomsApi.createRatePlan({
        name: planName.trim(),
        code: resolvedCode,
        description: planDesc.trim(),
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ratePlans(propertyId) })
      setIsPlanOpen(false)
      setPlanName('')
      setPlanCode('')
      setIsPlanCodeManual(false)
      setPlanDesc('')
      success('Rate Plan Created', 'Rate plan persisted on backend.')
    },
    onError: (err: unknown) => {
      toastError('Creation Failed', (err as { message?: string })?.message || 'Could not create rate plan.')
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Dynamic Pricing & Revenue Engine</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Backend-evaluated demand surges, effective room rates, rate plans, and authorized overrides
          </p>
        </div>
        <div className="flex items-center gap-2">
          {demandBand && (
            <Badge variant="outline" className="text-xs px-3 py-1">
              Demand Band: {String(demandBand.currentBand || 'normal').toUpperCase()}
              {demandBand.occupancyPace ? ` • ${demandBand.occupancyPace}` : ''}
            </Badge>
          )}
          {activeTab === 'rate-plans' && (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setPlanName('')
                setPlanCode('')
                setIsPlanCodeManual(false)
                setPlanDesc('')
                setIsPlanOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              New Rate Plan
            </Button>
          )}
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('pricing')}
          className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
            activeTab === 'pricing' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Dynamic Rules & Overrides ({rules.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('rate-plans')}
          className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'rate-plans' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Tag className="h-3.5 w-3.5" />
          Rate Plans ({ratePlans.length})
        </button>
      </div>

      {activeTab === 'pricing' ? (
        <Card>
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Room Type Rate Plan Calculations</span>
              <span className="text-xs font-normal text-muted-foreground">Authoritative Backend Rules</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Room Type Category</TableHead>
                  <TableHead>Occupancy Velocity & Pace</TableHead>
                  <TableHead>Demand Band</TableHead>
                  <TableHead>Base Rate</TableHead>
                  <TableHead>Algorithm Rate</TableHead>
                  <TableHead>Live Published Rate</TableHead>
                  <TableHead className="text-right">Overrides</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rulesQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground text-xs">
                      Loading dynamic pricing rules from backend...
                    </TableCell>
                  </TableRow>
                ) : rules.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground text-xs">
                      No dynamic pricing rules configured on backend for this property.
                    </TableCell>
                  </TableRow>
                ) : (
                  rules.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-bold text-xs text-foreground">{r.roomTypeName}</TableCell>
                      <TableCell className="text-xs font-medium text-muted-foreground">{r.occupancyPace || '—'}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            r.demandBand === 'surge'
                              ? 'destructive'
                              : r.demandBand === 'high'
                              ? 'warning'
                              : r.demandBand === 'normal'
                              ? 'info'
                              : 'secondary'
                          }
                        >
                          {String(r.demandBand || 'normal').toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{formatMoney(r.baseRate)}</TableCell>
                      <TableCell className="font-mono font-semibold text-xs text-foreground">
                        {formatMoney(r.calculatedRate)}
                      </TableCell>
                      <TableCell>
                        {r.isManualOverride && r.manualOverrideRate !== null ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400">
                              {formatMoney(r.manualOverrideRate)}
                            </span>
                            <Badge variant="warning">Manual Lock</Badge>
                          </div>
                        ) : (
                          <span className="font-mono font-bold text-sm text-emerald-600">
                            {formatMoney(r.calculatedRate)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {r.isManualOverride && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs text-muted-foreground hover:text-foreground"
                              disabled={revokeMutation.isPending}
                              onClick={() => revokeMutation.mutate(r.id)}
                              title="Revoke override and restore algorithm"
                            >
                              <RotateCcw className="h-3 w-3 mr-1" />
                              Auto
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => {
                              setSelectedRule(r)
                              setOverrideInput(String(r.manualOverrideRate || r.calculatedRate))
                              setIsRateInputOpen(true)
                            }}
                          >
                            <Sliders className="h-3 w-3 mr-1" />
                            Override
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-base">Configured Room Rate Plans</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Plan Name</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ratePlans.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-8 text-xs text-muted-foreground">
                      {ratePlansQuery.isLoading ? 'Loading rate plans...' : 'No rate plans created yet.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  ratePlans.map((plan: any) => (
                    <TableRow key={plan.id}>
                      <TableCell className="font-mono font-bold text-xs text-primary">{plan.code}</TableCell>
                      <TableCell className="font-semibold text-xs text-foreground">{plan.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{plan.description || '—'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Step 1: Enter Custom Rate */}
      {selectedRule && (
        <Modal
          isOpen={isRateInputOpen}
          onClose={() => setIsRateInputOpen(false)}
          title={`Set Rate Override: ${selectedRule.roomTypeName}`}
          description={`Algorithm rate: ${formatMoney(selectedRule.calculatedRate)}`}
          maxWidth="sm"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const rate = parseFloat(overrideInput)
              if (!rate || rate <= 0) return
              setIsRateInputOpen(false)
              setIsOverrideConfirmOpen(true)
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="block font-semibold mb-1">Override Nightly Rate ($ USD)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={overrideInput}
                onChange={(e) => setOverrideInput(e.target.value)}
                required
                className="w-full rounded-lg border border-border bg-background p-2 text-sm font-bold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsRateInputOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Continue to Authorization
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Step 2: Audit Reason Confirmation */}
      <ConfirmationDialog
        isOpen={isOverrideConfirmOpen}
        onClose={() => setIsOverrideConfirmOpen(false)}
        onConfirm={(reason) => {
          if (!selectedRule) return
          const customRate = parseFloat(overrideInput)
          if (!customRate || customRate <= 0) return
          overrideMutation.mutate({
            rule: selectedRule,
            rate: customRate,
            reason: reason || 'Revenue manager strategy override',
          })
        }}
        title={`Authorize Override: ${selectedRule?.roomTypeName}`}
        message={`Lock published rate for ${selectedRule?.roomTypeName} at ${formatMoney(overrideInput)}/night on backend?`}
        confirmText="Enforce Rate Override"
        isDestructive={true}
        requireReason={true}
        reasonLabel="Mandatory Revenue Management Strategy Reason"
      />

      {/* Create Rate Plan Modal */}
      <Modal
        isOpen={isPlanOpen}
        onClose={() => setIsPlanOpen(false)}
        title="Create Room Rate Plan"
        description="Define BAR, Corporate, or Seasonal rate plans"
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            createPlanMutation.mutate()
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold mb-1">Plan Name *</label>
            <input
              type="text"
              required
              value={planName}
              onChange={(e) => {
                const nextName = e.target.value
                setPlanName(nextName)
                if (!isPlanCodeManual) {
                  setPlanCode(generateSlug(nextName, { uppercase: true, maxLength: 32 }))
                }
              }}
              placeholder="Best Available Rate (BAR)"
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-semibold">Plan Code *</label>
              {isPlanCodeManual && planName.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPlanCodeManual(false)
                    setPlanCode(generateSlug(planName, { uppercase: true, maxLength: 32 }))
                  }}
                  className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  Auto
                </button>
              )}
            </div>
            <input
              type="text"
              required
              value={planCode}
              onChange={(e) => {
                setIsPlanCodeManual(true)
                setPlanCode(sanitizeSlugInput(e.target.value, { uppercase: true, maxLength: 32 }))
              }}
              placeholder="auto-generated-code"
              className="w-full rounded-lg border border-border bg-background p-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Description</label>
            <input
              type="text"
              value={planDesc}
              onChange={(e) => setPlanDesc(e.target.value)}
              placeholder="Flexible cancellation policy"
              className="w-full rounded-lg border border-border bg-background p-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsPlanOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={createPlanMutation.isPending}>
              Create Rate Plan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
