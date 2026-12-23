import React from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowRight, Lock } from 'lucide-react'
import { CLIENT_NAVIGATION_GROUPS } from '@/constants/navigation'
import { useAuth } from '@/auth/useAuth'
import { useSubscription } from '@/context/SubscriptionContext'
import { UserRole } from '@/types'

export const OperationalQueuesSection: React.FC = () => {
  const { user } = useAuth()
  const { isFeatureAllowed, openUpgradeModal } = useSubscription()
  const userRole = (user?.role || 'guest').toLowerCase() as UserRole

  const authorizedModules = CLIENT_NAVIGATION_GROUPS.filter((group) => group.title !== 'Overview')
    .flatMap((group) =>
      group.items
        .filter((item) => item.roles.includes(userRole))
        .map((item) => ({ ...item, groupTitle: group.title }))
    )
    .slice(0, 8)

  if (authorizedModules.length === 0) {
    return null
  }

  return (
    <Card>
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-base">Authorized Operational Modules</CardTitle>
      </CardHeader>
      <CardContent className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {authorizedModules.map((mod) => {
            const Icon = mod.icon
            const unlocked = isFeatureAllowed(mod.minPlan)

            if (!unlocked) {
              return (
                <button
                  key={mod.path}
                  type="button"
                  onClick={() => openUpgradeModal(mod.label, mod.minPlan)}
                  className="flex flex-col justify-between rounded-xl border border-border/70 bg-muted/20 p-4 text-left hover:border-amber-500/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Icon className="h-4 w-4" />
                    </div>
                    <Badge variant="warning" className="gap-1 text-[10px]">
                      <Lock className="h-2.5 w-2.5" />
                      {mod.minPlan?.toUpperCase()}
                    </Badge>
                  </div>
                  <div className="mt-3">
                    <p className="text-xs font-semibold text-foreground">{mod.label}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{mod.groupTitle}</p>
                  </div>
                </button>
              )
            }

            return (
              <Link
                key={mod.path}
                to={mod.path}
                className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 hover:border-primary/50 hover:shadow-xs transition-all"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                </div>
                <div className="mt-3">
                  <p className="text-xs font-semibold text-foreground">{mod.label}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{mod.groupTitle}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
