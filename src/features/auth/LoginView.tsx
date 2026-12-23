import React, { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'
import { useSubscription } from '@/context/SubscriptionContext'
import { getDefaultRouteForRole } from '@/constants/permissions'
import { Button } from '@/components/ui/button'
import { ShieldCheck, Lock, Mail, Eye, EyeOff, AlertCircle, Building } from 'lucide-react'

export const LoginView: React.FC = () => {
  const { login, isLoading, error: authContextError, clearError } = useAuth()
  const { isFeatureAllowed } = useSubscription()
  const navigate = useNavigate()
  const location = useLocation()

  // Requested client route if user was redirected here by RequireAuth
  const requestedFrom = (location.state as { from?: { pathname?: string } })?.from?.pathname

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tenantSlug, setTenantSlug] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    clearError?.()
    setLocalError(null)

    try {
      const loggedInUser = await login({
        email,
        password,
        tenantId: tenantSlug,
      })

      const roleDefaultRoute = getDefaultRouteForRole(loggedInUser.role, isFeatureAllowed)
      const isSafeClientDeepLink =
        typeof requestedFrom === 'string' &&
        requestedFrom.startsWith('/app/') &&
        requestedFrom !== '/app/access-denied' &&
        requestedFrom !== '/app/dashboard' &&
        loggedInUser.role !== 'shareholder'

      navigate(isSafeClientDeepLink ? requestedFrom : roleDefaultRoute, { replace: true })
    } catch (err: unknown) {
      const errObj = err as { message?: string }
      setLocalError(errObj?.message || 'Authentication failed. Please verify credentials.')
    }
  }

  const activeError = localError || authContextError

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">Sign in to Enterprise Console</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Authenticate using authorized institutional or operational credentials.
        </p>
      </div>

      {/* Cookie Auth Security Badge */}
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-[11px] text-emerald-700 dark:text-emerald-400">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>HttpOnly Cookie Authentication Active &bull; Multi-Tenant Scoped</span>
      </div>

      {/* Error Alert Box */}
      {activeError && (
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive animate-in fade-in slide-in-from-top-1">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">Authentication Error</p>
            <p className="mt-0.5 text-[11px] opacity-90">{activeError}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Email Input */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            Corporate / Institutional Email
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="name@company.com"
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>

        {/* Password Input with Show/Hide */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••••••"
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-9 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Institutional Tenant Identifier */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            Tenant Context (<code className="text-[10px] text-primary">X-Tenant-ID</code>)
          </label>
          <div className="relative">
            <Building className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={tenantSlug}
              onChange={(e) => setTenantSlug(e.target.value)}
              required
              placeholder="tenant-slug"
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground font-mono focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Slug or UUID for tenant data isolation.
          </p>
        </div>

        <Button type="submit" className="w-full mt-3 py-2 font-semibold shadow-md" isLoading={isLoading}>
          Authenticate & Enter Portal
        </Button>
      </form>

      <div className="text-center pt-3 border-t border-border/60">
        <p className="text-xs text-muted-foreground">
          New hospitality client or property?{' '}
          <Link
            to="/auth/register"
            className="font-bold text-amber-500 hover:text-amber-400 hover:underline transition-colors"
          >
            Register & Onboard your property
          </Link>
        </p>
      </div>
    </div>
  )
}
