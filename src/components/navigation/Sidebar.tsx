import React, { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'
import { useTenant } from '@/context/useTenant'
import { useSubscription } from '@/context/SubscriptionContext'
import { SubscriptionUpgradeModal } from '@/components/subscription/SubscriptionUpgradeModal'
import { CLIENT_NAVIGATION_GROUPS, ClientNavGroup } from '@/constants/navigation'
import { UserRole } from '@/types'
import {
  Building2,
  ChevronDown,
  Lock,
  Search,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface SidebarProps {
  isCollapsed?: boolean
  isMobileOpen?: boolean
  onCloseMobile?: () => void
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed = false,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const { user, hasPermission } = useAuth()
  const { activeProperty, propertiesList } = useTenant()
  const { isFeatureAllowed, openUpgradeModal } = useSubscription()
  const location = useLocation()
  const [navSearch, setNavSearch] = useState('')
  const [toggledSections, setToggledSections] = useState<Record<string, boolean>>({
    Overview: true,
    'Front Office and PMS': true,
    'Hotel Operations': true,
  })

  const userRole: UserRole = ((user?.role || 'guest').toLowerCase() as UserRole)
  const hasPropertyAccess =
    propertiesList.length > 0 ||
    Boolean(activeProperty?.id) ||
    Boolean(user?.assignedPropertyId) ||
    (user?.propertyIds?.length ?? 0) > 0

  const activeSectionTitle =
    CLIENT_NAVIGATION_GROUPS.find((group) =>
      group.items.some((item) => location.pathname.startsWith(item.path))
    )?.title || null

  const toggleSection = (title: string) => {
    setToggledSections((prev) => ({
      ...prev,
      [title]: !(prev[title] ?? title === activeSectionTitle),
    }))
  }

  const query = navSearch.trim().toLowerCase()

  const visibleSections = CLIENT_NAVIGATION_GROUPS.map((group) => {
    if (!group.roles.includes(userRole)) {
      return null
    }

    const visibleItems = group.items.filter((item) => {
      const roleMatch = item.roles.includes(userRole)
      const permMatch = !item.requiredPermission || hasPermission(item.requiredPermission)
      const propertyMatch = !item.requiresProperty || hasPropertyAccess
      const searchMatch =
        !query ||
        item.label.toLowerCase().includes(query) ||
        group.title.toLowerCase().includes(query) ||
        (item.keywords && item.keywords.includes(query))
      return roleMatch && permMatch && propertyMatch && searchMatch
    })

    if (visibleItems.length === 0) {
      return null
    }

    return {
      ...group,
      items: visibleItems,
    }
  }).filter(Boolean) as ClientNavGroup[]

  const sidebarContent = (
    <aside
      aria-label="Primary navigation"
      className={cn(
        'flex h-screen flex-col border-r border-border bg-card text-card-foreground transition-all duration-200 shrink-0',
        isCollapsed ? 'w-20' : 'w-64'
      )}
    >
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-600 to-amber-800 text-white shadow-md">
            <Building2 className="h-5 w-5" />
          </div>
          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold tracking-tight text-foreground truncate">OMNI HMOS</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-500">
                Hospitality OS
              </span>
            </div>
          )}
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Quick Module Filter */}
      {!isCollapsed && (
        <div className="px-3 pt-3 pb-1">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Filter modules..."
              aria-label="Filter navigation modules"
              className="w-full rounded-lg border border-border/80 bg-muted/40 py-1.5 pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:bg-background focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {navSearch && (
              <button
                type="button"
                onClick={() => setNavSearch('')}
                aria-label="Clear filter"
                className="absolute right-2 top-2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {visibleSections.length === 0 ? (
          <div className="p-4 text-center text-xs text-muted-foreground">
            {query ? 'No matching modules.' : 'No navigation areas allocated to this role profile.'}
          </div>
        ) : (
          visibleSections.map((section) => {
            const isSectionOpen =
              isCollapsed ||
              Boolean(query) ||
              (toggledSections[section.title] ?? section.title === activeSectionTitle)

            return (
              <div key={section.title} className="space-y-1">
                {!isCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleSection(section.title)}
                    aria-expanded={isSectionOpen}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="truncate">{section.title}</span>
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 shrink-0 transition-transform duration-200',
                        isSectionOpen ? 'rotate-0' : '-rotate-90'
                      )}
                    />
                  </button>
                )}
                {isSectionOpen &&
                  section.items.map((item) => {
                    const isPlanUnlocked = isFeatureAllowed(item.minPlan)
                    const Icon = item.icon

                    if (!isPlanUnlocked) {
                      return (
                        <button
                          key={item.path}
                          type="button"
                          onClick={() => openUpgradeModal(item.label, item.minPlan)}
                          className="group flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors text-muted-foreground/60 hover:bg-muted/40 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          title={`Requires ${item.minPlan?.toUpperCase()} plan`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon className="h-4 w-4 shrink-0 text-muted-foreground/50" />
                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                          </div>
                          {!isCollapsed && (
                            <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                              <Lock className="h-2.5 w-2.5" />
                              {item.minPlan === 'enterprise' ? 'ENT' : 'PRO'}
                            </span>
                          )}
                        </button>
                      )
                    }

                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={onCloseMobile}
                        title={isCollapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                            isActive
                              ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                          )
                        }
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                        </div>
                        {!isCollapsed && item.badge && (
                          <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </NavLink>
                    )
                  })}
              </div>
            )
          })
        )}
      </nav>

      {/* Footer / User Profile snippet */}
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-lg p-2 bg-muted/40">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold uppercase bg-primary/20 text-primary">
            {user?.firstName?.[0] || 'U'}
          </div>
          {!isCollapsed && (
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-xs font-semibold text-foreground truncate">
                {user?.firstName} {user?.lastName}
              </span>
              <span className="text-[10px] text-muted-foreground capitalize truncate">
                {user?.role?.replace(/_/g, ' ') || 'Staff'}
              </span>
            </div>
          )}
        </div>
      </div>
    </aside>
  )

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <div className="hidden lg:block sticky top-0 h-screen z-30">{sidebarContent}</div>

      {/* Mobile / Tablet Slide-over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}

      <SubscriptionUpgradeModal />
    </>
  )
}
