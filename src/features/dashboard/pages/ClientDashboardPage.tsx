import React, { useContext } from 'react'
import { useAuth } from '@/auth/useAuth'
import { TenantContext } from '@/context/TenantContext'
import { useSubscription } from '@/context/SubscriptionContext'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Building2, RefreshCw, AlertCircle } from 'lucide-react'
import { useClientDashboard } from '../hooks/useClientDashboard'
import { PropertyMetricsGrid } from '../components/PropertyMetricsGrid'
import { OperationalQueuesSection } from '../components/OperationalQueuesSection'

export const ClientDashboardPage: React.FC = () => {
  const { user, hasRole } = useAuth()
  const tenantContext = useContext(TenantContext)
  const activeOrg = tenantContext?.activeOrg
  const activeProperty = tenantContext?.activeProperty
  const { planDetails } = useSubscription()
  const { metrics, hasAnyData, hasErrors, isLoading, refetch } = useClientDashboard()

  const isManagementRole = hasRole([
    'org_admin',
    'property_manager',
    'president',
    'vice_president',
    'ceo',
    'operations_director',
  ])

  const showFinancialMetrics = hasRole([
    'org_admin',
    'property_manager',
    'accountant',
    'president',
    'vice_president',
    'ceo',
    'operations_director',
  ])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {isManagementRole ? 'Property Operations Dashboard' : 'Operational Workspace'}
            </h1>
            <Badge variant="outline" className="text-[10px] uppercase tracking-wider">
              {planDetails.name}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5 flex-wrap">
            <Building2 className="h-3.5 w-3.5 text-amber-600" />
            <span>
              {activeProperty?.name || activeOrg?.name || user?.organizationName || 'Authorized Property'}
            </span>
            <span>&bull;</span>
            <span className="capitalize">
              Signed in as {user ? `${user.firstName} ${user.lastName}` : 'Staff'} ({user?.role?.replace(/_/g, ' ')})
            </span>
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={refetch} isLoading={isLoading} className="gap-1.5 self-start sm:self-auto">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Metrics
        </Button>
      </div>

      {/* Partial Connectivity Notice */}
      {hasErrors && !isLoading && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Some property endpoints did not respond. Displayed figures reflect only live responses received.</span>
        </div>
      )}

      {/* Role-Scoped Property Metrics */}
      {!isLoading && !hasAnyData ? (
        <EmptyState
          title="No Property Activity Recorded Yet"
          description="Rooms, reservations, housekeeping, maintenance, and folio metrics will appear here once backend records exist for the selected property."
          actionLabel="Retry Sync"
          onAction={refetch}
        />
      ) : (
        <PropertyMetricsGrid
          metrics={metrics}
          isLoading={isLoading}
          showFinancialMetrics={showFinancialMetrics}
        />
      )}

      {/* Role & Plan Filtered Quick Access Modules */}
      <OperationalQueuesSection />
    </div>
  )
}

export default ClientDashboardPage
