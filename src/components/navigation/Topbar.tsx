import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTenant } from '@/context/useTenant'
import { useAuth } from '@/auth/useAuth'
import { AppNotificationItem, UserRole } from '@/types'
import { QUICK_JUMP_ROUTES } from '@/constants/navigation'
import {
  Building2,
  ChevronDown,
  Bell,
  Search,
  Wifi,
  WifiOff,
  LogOut,
  Menu,
  Check,
  CheckCheck,
  Crown,
  Settings,
  User,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSubscription } from '@/context/SubscriptionContext'

export const Topbar: React.FC<{ onToggleSidebar?: () => void }> = ({ onToggleSidebar }) => {
  const navigate = useNavigate()
  const { activeOrg, activeProperty, propertiesList, setActivePropertyById } = useTenant()
  const { user, activeTenant, logout } = useAuth()
  const { currentPlan } = useSubscription()

  const headerRef = useRef<HTMLElement | null>(null)
  const [showPropertyMenu, setShowPropertyMenu] = useState(false)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [isWsConnected, setIsWsConnected] = useState(true)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setShowPropertyMenu(false)
        setShowProfileMenu(false)
        setShowNotifications(false)
        setShowSearchResults(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPropertyMenu(false)
        setShowProfileMenu(false)
        setShowNotifications(false)
        setShowSearchResults(false)
      }
    }
    const handleWsStatus = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail
      setIsWsConnected(detail === 'connected')
    }

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    window.addEventListener('hms_ws_status', handleWsStatus)

    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
      window.removeEventListener('hms_ws_status', handleWsStatus)
    }
  }, [])

  const closeAllMenus = () => {
    setShowPropertyMenu(false)
    setShowProfileMenu(false)
    setShowNotifications(false)
    setShowSearchResults(false)
  }

  const userRole = (user?.role || 'guest').toLowerCase() as UserRole
  const matchingRoutes = searchQuery.trim()
    ? QUICK_JUMP_ROUTES.filter(
        (r) =>
          r.roles.includes(userRole) &&
          (r.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
            r.keywords.includes(searchQuery.toLowerCase()))
      )
    : []

  const [notifications, setNotifications] = useState<AppNotificationItem[]>([])

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
  }

  const handleMarkRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
  }

  const unreadCount = notifications.filter((n) => !n?.is_read).length

  const handleLogout = async () => {
    closeAllMenus()
    await logout()
    navigate('/auth/login', { replace: true })
  }

  const orgName = activeTenant?.name || activeOrg.name || user?.organizationName || 'Hospitality Organization'
  const currentDisplayName = activeProperty.name || orgName
  const currentDisplayCode = activeProperty.code || activeTenant?.slug || '—'

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-20 flex h-16 w-full shrink-0 items-center justify-between gap-3 border-b border-border bg-card/85 px-4 sm:px-6 backdrop-blur-md"
    >
      {/* Left Section: Sidebar Toggle & Organization / Property Switcher */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleSidebar && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleSidebar}
            aria-label="Toggle navigation sidebar"
          >
            <Menu className="h-5 w-5 text-muted-foreground" />
          </Button>
        )}

        <div className="relative min-w-0">
          <button
            type="button"
            onClick={() => {
              setShowPropertyMenu((prev) => !prev)
              setShowProfileMenu(false)
              setShowNotifications(false)
            }}
            aria-expanded={showPropertyMenu}
            className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer max-w-[240px] sm:max-w-xs"
          >
            <Building2 className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-500" />
            <div className="flex flex-col text-left min-w-0">
              <span className="font-semibold text-xs leading-none truncate">{currentDisplayName}</span>
              <span className="text-[10px] text-muted-foreground font-mono truncate mt-0.5">
                {orgName} &bull; {currentDisplayCode}
              </span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground ml-1" />
          </button>

          {showPropertyMenu && (
            <div className="absolute left-0 mt-2 w-72 rounded-xl border border-border bg-card p-1.5 shadow-xl animate-in fade-in zoom-in-95 z-50">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Authorized Properties
              </div>

              {propertiesList.length === 0 ? (
                <div className="px-2.5 py-3 text-xs text-muted-foreground">
                  No properties assigned to this account yet.
                </div>
              ) : (
                propertiesList.map((prop) => (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => {
                      setActivePropertyById(prop.id)
                      setShowPropertyMenu(false)
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-lg p-2 text-left text-xs transition-colors cursor-pointer ${
                      prop.id === activeProperty.id
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'hover:bg-muted text-foreground'
                    }`}
                  >
                    <Building2 className="h-4 w-4 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium leading-none">{prop.name}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground font-mono">
                        {prop.code} &bull; {prop.totalRooms} Units
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Center: Global Quick Jump Search */}
      <div className="hidden md:flex items-center w-72 max-w-sm">
        <div className="relative w-full">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setShowSearchResults(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setShowSearchResults(true)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matchingRoutes.length > 0) {
                navigate(matchingRoutes[0].path)
                setSearchQuery('')
                setShowSearchResults(false)
              }
            }}
            placeholder="Quick jump (Dashboard, Rooms, Folio)..."
            aria-label="Quick jump navigation"
            className="w-full rounded-lg border border-border bg-background/80 py-1.5 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
          {showSearchResults && matchingRoutes.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-border bg-card p-1.5 shadow-xl z-50 max-h-64 overflow-y-auto">
              {matchingRoutes.map((route) => (
                <button
                  key={route.path}
                  type="button"
                  onClick={() => {
                    navigate(route.path)
                    setSearchQuery('')
                    setShowSearchResults(false)
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <span className="font-medium">{route.label}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{route.path}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Section: Realtime Status, Subscription Plan, Notifications, User Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Real-time WS Status Pill */}
        <div
          className={`hidden sm:flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            isWsConnected
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400'
          }`}
        >
          {isWsConnected ? <Wifi className="h-3 w-3 animate-pulse" /> : <WifiOff className="h-3 w-3" />}
          <span>{isWsConnected ? 'Connected' : 'Offline'}</span>
        </div>

        {/* Client Subscription Tier Badge */}
        <button
          type="button"
          onClick={() => navigate('/app/settings')}
          className={`hidden sm:flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
            currentPlan === 'enterprise'
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20'
              : currentPlan === 'professional'
              ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
          }`}
          title="View Organization Subscription Plan"
        >
          <Crown className="h-3.5 w-3.5" />
          <span className="uppercase tracking-wider">{currentPlan}</span>
        </button>

        {/* Notifications Popover */}
        <div className="relative">
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative cursor-pointer"
            onClick={() => {
              setShowNotifications((prev) => !prev)
              setShowPropertyMenu(false)
              setShowProfileMenu(false)
            }}
            aria-label="Notifications"
            title="Notifications"
          >
            <Bell className="h-4 w-4 text-muted-foreground" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-600"></span>
              </span>
            )}
          </Button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-border bg-card p-3 shadow-2xl animate-in fade-in zoom-in-95 z-50">
              <div className="flex items-center justify-between border-b border-border pb-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-foreground">Property & System Alerts</span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-primary/10 px-1.5 py-0.2 text-[10px] font-bold text-primary">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    No new notifications.
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`rounded-lg p-2 text-xs transition-colors ${
                        notif.is_read ? 'bg-muted/30 text-muted-foreground' : 'bg-muted/70 text-foreground font-medium'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <p className="font-semibold text-xs leading-tight">{notif.title}</p>
                        {!notif.is_read && (
                          <button
                            type="button"
                            onClick={() => handleMarkRead(notif.id)}
                            title="Mark read"
                            className="text-muted-foreground hover:text-primary cursor-pointer"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] leading-snug opacity-90">{notif.message}</p>
                      <span className="mt-1 block text-[9px] text-muted-foreground font-mono">
                        {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowProfileMenu((prev) => !prev)
              setShowPropertyMenu(false)
              setShowNotifications(false)
            }}
            aria-expanded={showProfileMenu}
            className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs hover:bg-muted transition-colors cursor-pointer"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-primary font-bold uppercase text-[11px]">
              {user?.firstName?.[0] || <User className="h-3.5 w-3.5" />}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="font-semibold text-xs leading-none text-foreground">
                {user ? `${user.firstName} ${user.lastName}`.trim() : 'Account'}
              </span>
              <span className="text-[10px] text-muted-foreground capitalize leading-none mt-0.5">
                {user?.role?.replace(/_/g, ' ') || 'Staff'}
              </span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl border border-border bg-card p-1.5 shadow-xl animate-in fade-in zoom-in-95 z-50">
              <div className="px-2.5 py-2 border-b border-border/60">
                <p className="text-xs font-bold text-foreground truncate">
                  {user ? `${user.firstName} ${user.lastName}`.trim() : 'Authenticated User'}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">{user?.email || '—'}</p>
                <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold uppercase mt-1">
                  {user?.role?.replace(/_/g, ' ') || 'Staff'} &bull; {currentPlan}
                </p>
              </div>

              <div className="py-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    closeAllMenus()
                    navigate('/app/settings')
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Organization & Property Settings</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
