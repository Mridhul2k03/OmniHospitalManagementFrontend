import React from 'react'
import { StatCard } from '@/components/ui/stat-card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  BedDouble,
  DollarSign,
  LogIn,
  LogOut,
  Receipt,
  Sparkles,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react'
import { ClientDashboardMetrics } from '../types'

interface PropertyMetricsGridProps {
  metrics: ClientDashboardMetrics
  isLoading: boolean
  showFinancialMetrics: boolean
}

export const PropertyMetricsGrid: React.FC<PropertyMetricsGridProps> = ({
  metrics,
  isLoading,
  showFinancialMetrics,
}) => {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: showFinancialMetrics ? 8 : 6 }).map((_, idx) => (
          <div key={idx} className="rounded-xl border border-border bg-card p-5 space-y-3">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3 w-36" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="Occupancy Rate"
        value={metrics.occupancyPercent !== null ? `${metrics.occupancyPercent}%` : '—'}
        subtitle={`${metrics.occupiedRooms} of ${metrics.totalRooms} rooms occupied`}
        icon={<TrendingUp className="h-4 w-4 text-emerald-600" />}
      />
      <StatCard
        title="Available Rooms"
        value={metrics.availableRooms.toLocaleString()}
        subtitle="Clean & ready for assignment"
        icon={<BedDouble className="h-4 w-4 text-sky-600" />}
      />
      <StatCard
        title="Today's Arrivals"
        value={metrics.arrivalsCount.toLocaleString()}
        subtitle="Pending & confirmed check-ins"
        icon={<LogIn className="h-4 w-4 text-primary" />}
      />
      <StatCard
        title="Today's Departures"
        value={metrics.departuresCount.toLocaleString()}
        subtitle={`${metrics.inHouseCount} guests currently in-house`}
        icon={<LogOut className="h-4 w-4 text-amber-600" />}
      />
      <StatCard
        title="In-House Guests"
        value={metrics.inHouseCount.toLocaleString()}
        subtitle="Active property stays"
        icon={<Users className="h-4 w-4 text-indigo-600" />}
      />
      <StatCard
        title="Housekeeping Queue"
        value={metrics.housekeepingPending.toLocaleString()}
        subtitle={`${metrics.housekeepingInProgress} active or in inspection`}
        icon={<Sparkles className="h-4 w-4 text-amber-500" />}
      />
      <StatCard
        title="Maintenance Orders"
        value={metrics.maintenanceOpen.toLocaleString()}
        subtitle={`${metrics.maintenanceUrgent} high/urgent priority`}
        icon={<Wrench className="h-4 w-4 text-purple-600" />}
      />
      {showFinancialMetrics && (
        <>
          <StatCard
            title="Active Revenue"
            value={`$${metrics.totalRevenue.toLocaleString()}`}
            subtitle="From active property folios"
            icon={<DollarSign className="h-4 w-4 text-emerald-600" />}
          />
          <StatCard
            title="Outstanding Balances"
            value={`$${metrics.outstandingBalance.toLocaleString()}`}
            subtitle="Open folio receivables"
            icon={<Receipt className="h-4 w-4 text-rose-600" />}
          />
        </>
      )}
    </div>
  )
}
