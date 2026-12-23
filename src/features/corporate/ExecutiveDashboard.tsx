import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { StatCard } from '@/components/ui/stat-card'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/auth/useAuth'
import { useTenant } from '@/context/useTenant'
import { useToast } from '@/components/ui/toast'
import { executiveApi } from '@/api/endpoints/executive.api'
import { QUERY_KEYS } from '@/api/query-keys'
import { formatMoney } from '@/utils/money'
import {
  TrendingUp,
  DollarSign,
  PieChart,
  Building2,
  Download,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts'

interface DashboardPropertyMetric {
  id: string
  name: string
  rooms: number
  occupancy: string
  adr: string
  revpar: string
  revenue: string
  margin: string
}

export const ExecutiveDashboard: React.FC = () => {
  const { user } = useAuth()
  const { activeOrg } = useTenant()
  const orgId = activeOrg.id || 'default'
  const { success, error } = useToast()

  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'quarter' | 'year'>('month')
  const [executivePerspective, setExecutivePerspective] = useState<'President' | 'CEO' | 'VP' | 'Ops'>('President')
  const [isExporting, setIsExporting] = useState(false)

  const kpisQuery = useQuery({
    queryKey: QUERY_KEYS.executiveKPIs(orgId, period),
    queryFn: () => executiveApi.getKPIs(period),
  })

  const comparisonQuery = useQuery({
    queryKey: QUERY_KEYS.executiveComparison(orgId),
    queryFn: () => executiveApi.getPropertyComparison(),
  })

  const trendQuery = useQuery({
    queryKey: QUERY_KEYS.executiveTrend(orgId, 6),
    queryFn: () => executiveApi.getOccupancyTrends(6),
  })

  const mixQuery = useQuery({
    queryKey: QUERY_KEYS.executiveRevenueMix(orgId),
    queryFn: () => executiveApi.getRevenueMix(),
  })

  const kpis = kpisQuery.data || null
  const occupancyTrend = trendQuery.data || []
  const revenueMix = mixQuery.data || []

  const propertyMetrics: DashboardPropertyMetric[] = Array.isArray(comparisonQuery.data)
    ? comparisonQuery.data.map((p: any) => ({
        id: p.propertyId || p.id || String(p.name || 'prop'),
        name: p.propertyName || p.name || 'Hotel Property',
        rooms: p.rooms || 0,
        occupancy: typeof p.occupancyRate === 'number' ? `${p.occupancyRate}%` : (p.occupancy || '0%'),
        adr: typeof p.adr === 'number' ? formatMoney(p.adr) : (p.adr || '$0.00'),
        revpar: typeof p.revpar === 'number' ? formatMoney(p.revpar) : (p.revpar || '$0.00'),
        revenue: typeof p.revenue === 'number' ? formatMoney(p.revenue) : (p.revenue || '$0.00'),
        margin: typeof p.margin === 'number' ? `${p.margin}%` : (p.margin || '0%'),
      }))
    : []

  const handleExportBoardPack = async () => {
    setIsExporting(true)
    try {
      await executiveApi.exportBoardPackPdf()
      success('Executive Board Pack Exported', 'Certified board pack PDF generated and downloaded.')
    } catch {
      error('Export Failed', 'Unable to generate Executive Board Pack PDF.')
    } finally {
      setIsExporting(false)
    }
  }

  const totalRevenueDisplay = kpis?.totalRevenue !== undefined ? formatMoney(kpis.totalRevenue) : '$0.00'
  const blendedOccupancyDisplay = kpis?.occupancyRate !== undefined ? `${kpis.occupancyRate}%` : '0%'
  const blendedRevparDisplay = kpis?.revpar !== undefined ? formatMoney(kpis.revpar) : '$0.00'
  const ebitdaMarginDisplay = kpis?.profitMarginPercent !== undefined ? `${kpis.profitMarginPercent}%` : '0%'
  const totalRoomsCount = propertyMetrics.reduce((acc, p) => acc + (p.rooms || 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Corporate Executive Governance</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Consolidated enterprise intelligence across authorized properties • Role: <span className="font-semibold text-foreground capitalize">{user?.role?.replace(/_/g, ' ') || 'Executive'}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as 'today' | 'week' | 'month' | 'quarter' | 'year')}
            className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground"
          >
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">Month-to-Date</option>
            <option value="quarter">Quarter-to-Date</option>
            <option value="year">Year-to-Date</option>
          </select>

          <div className="flex rounded-lg border border-border bg-card p-1 text-xs">
            {(['President', 'CEO', 'VP', 'Ops'] as const).map((roleView) => (
              <button
                key={roleView}
                type="button"
                onClick={() => setExecutivePerspective(roleView)}
                className={`rounded-md px-3 py-1 font-semibold transition-colors cursor-pointer ${
                  executivePerspective === roleView ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {roleView} View
              </button>
            ))}
          </div>

          <Button variant="outline" size="sm" onClick={handleExportBoardPack} isLoading={isExporting}>
            <Download className="h-3.5 w-3.5 mr-1.5" />
            Export Board Pack
          </Button>
        </div>
      </div>

      {kpisQuery.isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
          Unable to load executive analytics from backend. Verify permissions or active tenant scope.
        </div>
      )}

      {/* Strategic KPI Stat Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Consolidated Group Revenue"
          value={totalRevenueDisplay}
          subtitle={`Period: ${period}`}
          icon={<DollarSign className="h-4 w-4" />}
        />
        <StatCard
          title="Group Blended Occupancy"
          value={blendedOccupancyDisplay}
          subtitle={`${totalRoomsCount} Total Keys`}
          icon={<TrendingUp className="h-4 w-4 text-emerald-600" />}
        />
        <StatCard
          title="Group Blended RevPAR"
          value={blendedRevparDisplay}
          subtitle={`Average Daily Rate: ${kpis?.adr ? formatMoney(kpis.adr) : '$0.00'}`}
          icon={<PieChart className="h-4 w-4 text-purple-600" />}
        />
        <StatCard
          title="Consolidated EBITDA Margin"
          value={ebitdaMarginDisplay}
          subtitle="Net Operating Margin"
          icon={<Building2 className="h-4 w-4 text-amber-600" />}
        />
      </div>

      {/* Recharts Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Occupancy Velocity Trend Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Occupancy Trends by Property (Last 6 Months)</span>
              <Badge variant="outline">Trailing H1</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-64 w-full">
              {occupancyTrend.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  No occupancy trend data available.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={occupancyTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="palaceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#d97706" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#d97706" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="azureGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284c7" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '11px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    <Area
                      type="monotone"
                      dataKey="palace"
                      name="Primary Property"
                      stroke="#d97706"
                      fillOpacity={1}
                      fill="url(#palaceGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="azure"
                      name="Secondary Property"
                      stroke="#0284c7"
                      fillOpacity={1}
                      fill="url(#azureGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Departmental Revenue Mix Comparison */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Departmental Revenue Mix</span>
              <Badge variant="outline">Breakdown</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-64 w-full">
              {revenueMix.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  No departmental revenue mix data available.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={revenueMix as any}
                    margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '11px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                    <Bar dataKey="amount" name="Revenue ($)" fill="#d97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Property Comparative Ledger Table */}
      <Card>
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Portfolio Asset Performance Breakdown</span>
            <span className="text-xs font-normal text-muted-foreground font-mono">Consolidated Group Reporting</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Property Asset Name</TableHead>
                <TableHead>Total Keys</TableHead>
                <TableHead>Occupancy</TableHead>
                <TableHead>Average Daily Rate (ADR)</TableHead>
                <TableHead>RevPAR</TableHead>
                <TableHead>Gross Revenue</TableHead>
                <TableHead className="text-right">Operating Margin</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {propertyMetrics.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground text-xs">
                    No property performance records loaded.
                  </TableCell>
                </TableRow>
              ) : (
                propertyMetrics.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-bold text-xs text-foreground">{p.name}</TableCell>
                    <TableCell className="text-xs font-mono">{p.rooms} Keys</TableCell>
                    <TableCell>
                      <Badge variant="success">{p.occupancy}</Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{p.adr}</TableCell>
                    <TableCell className="font-mono font-bold text-xs text-foreground">{p.revpar}</TableCell>
                    <TableCell className="font-mono font-semibold text-xs text-emerald-600">{p.revenue}</TableCell>
                    <TableCell className="text-right">
                      <span className="font-mono font-bold text-xs text-foreground">{p.margin}</span>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
