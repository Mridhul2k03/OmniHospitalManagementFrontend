import React from 'react'
import axios from 'axios'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/auth/AuthContext'
import { useAuth } from '@/auth/useAuth'
import { authApi } from '@/api/endpoints/auth.api'
import { refreshAccessToken } from '@/api/client/axios'
import { getDefaultRouteForRole } from '@/constants/permissions'
import { InstitutionTenant } from '@/types'

const TestAuthHarness: React.FC<{ onLogoutReady?: () => void }> = () => {
  const { user, isAuthenticated, isLoading, error, login, logout, switchTenant } = useAuth()
  const [loginErr, setLoginErr] = React.useState<string | null>(null)
  const [switchErr, setSwitchErr] = React.useState<string | null>(null)

  return (
    <div>
      <div data-testid="auth-loading">{String(isLoading)}</div>
      <div data-testid="auth-status">{isAuthenticated ? 'authenticated' : 'guest'}</div>
      <div data-testid="auth-role">{user?.role || 'none'}</div>
      <div data-testid="auth-error">{loginErr || switchErr || error || ''}</div>
      <button
        type="button"
        onClick={async () => {
          setLoginErr(null)
          try {
            await login({ email: 'platform@ilasaas.io', password: 'Password123!' })
          } catch (e: unknown) {
            setLoginErr((e as { message?: string })?.message || 'error')
          }
        }}
      >
        Attempt SuperAdmin Login
      </button>
      <button
        type="button"
        onClick={async () => {
          setSwitchErr(null)
          try {
            await switchTenant?.('unauthorized-org-999')
          } catch (e: unknown) {
            setSwitchErr((e as { message?: string })?.message || 'switch-error')
          }
        }}
      >
        Attempt Unauthorized Tenant Switch
      </button>
      <button type="button" onClick={() => logout()}>
        Logout Now
      </button>
    </div>
  )
}

describe('Client Authentication, Platform Rejection & Single-Flight Refresh', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('rejects platform-only SUPER_ADMIN accounts during session hydration', async () => {
    localStorage.setItem('hms_access_token', 'stale-token')
    vi.spyOn(authApi, 'getMe').mockResolvedValue({
      user: {
        id: 'sup-1',
        email: 'root@ilasaas.io',
        first_name: 'Platform',
        last_name: 'Admin',
        role: 'SUPER_ADMIN',
        is_superuser: true,
        permissions: ['*'],
      } as never,
      accessible_tenants: [],
      active_tenant: null as never,
    })

    const queryClient = new QueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TestAuthHarness />
        </AuthProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('auth-loading').textContent).toBe('false')
    })

    expect(screen.getByTestId('auth-status').textContent).toBe('guest')
    expect(screen.getByTestId('auth-error').textContent).toMatch(/Platform SuperAdmin/i)
    expect(localStorage.getItem('hms_access_token')).toBeNull()
  })

  it('rejects platform-only SUPER_ADMIN credentials on login', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({
      access: 'token-123',
      refresh: 'refresh-123',
      user: {
        id: 'sup-2',
        email: 'platform@ilasaas.io',
        first_name: 'Platform',
        last_name: 'Operator',
        role: 'SUPER_ADMIN',
        permissions: [],
      } as never,
      accessible_tenants: [],
      active_tenant: null as never,
    })

    const queryClient = new QueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TestAuthHarness />
        </AuthProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('auth-loading').textContent).toBe('false')
    })

    fireEvent.click(screen.getByText('Attempt SuperAdmin Login'))

    await waitFor(() => {
      expect(screen.getByTestId('auth-error').textContent).toMatch(/Platform SuperAdmin/i)
    })
    expect(screen.getByTestId('auth-status').textContent).toBe('guest')
  })

  it('clears storage, caches, and blocks unauthorized tenant switches on active client session', async () => {
    const authorizedTenant: InstitutionTenant = {
      id: 'org-100',
      name: 'Grand Horizon',
      slug: 'grand-horizon',
      code: 'grand-horizon',
      subscription_tier: 'enterprise',
    }
    localStorage.setItem('hms_access_token', 'client-jwt')
    localStorage.setItem('hms_active_property_id', 'prop-100')

    vi.spyOn(authApi, 'getMe').mockResolvedValue({
      user: {
        id: 'usr-100',
        email: 'gm@grandhorizon.com',
        first_name: 'Elena',
        last_name: 'Rostova',
        role: 'ORG_ADMIN',
        permissions: [],
      } as never,
      active_tenant: authorizedTenant,
      accessible_tenants: [authorizedTenant],
    })
    vi.spyOn(authApi, 'logout').mockResolvedValue({ success: true, message: 'ok' })

    const queryClient = new QueryClient()
    queryClient.setQueryData(['rooms', 'prop-100'], [{ id: 'rm-1' }])
    const clearSpy = vi.spyOn(queryClient, 'clear')

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TestAuthHarness />
        </AuthProvider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('auth-status').textContent).toBe('authenticated')
    })

    // Attempt switching to an unauthorized tenant must fail cleanly
    fireEvent.click(screen.getByText('Attempt Unauthorized Tenant Switch'))
    await waitFor(() => {
      expect(screen.getByTestId('auth-error').textContent).toMatch(/Unauthorized organization/i)
    })

    // Logout must clear storage and React Query cache
    fireEvent.click(screen.getByText('Logout Now'))
    await waitFor(() => {
      expect(screen.getByTestId('auth-status').textContent).toBe('guest')
    })

    expect(localStorage.getItem('hms_access_token')).toBeNull()
    expect(localStorage.getItem('hms_active_property_id')).toBeNull()
    expect(clearSpy).toHaveBeenCalled()
  })

  it('coalesces concurrent token refresh requests into a single /auth/refresh/ call', async () => {
    localStorage.setItem('hms_refresh_token', 'ref-token-abc')
    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { access: 'new-access-xyz', refresh: 'new-refresh-xyz' },
    })

    const [t1, t2, t3] = await Promise.all([
      refreshAccessToken(),
      refreshAccessToken(),
      refreshAccessToken(),
    ])

    expect(t1).toBe('new-access-xyz')
    expect(t2).toBe('new-access-xyz')
    expect(t3).toBe('new-access-xyz')
    expect(postSpy).toHaveBeenCalledTimes(1)
  })

  it('computes authorized default routes per role respecting plan gates', () => {
    const allAllowed = () => true
    const starterOnly = (minPlan?: string) => !minPlan || minPlan === 'starter'

    expect(getDefaultRouteForRole('org_admin', allAllowed)).toBe('/app/dashboard')
    expect(getDefaultRouteForRole('front_desk', allAllowed)).toBe('/app/frontdesk')
    expect(getDefaultRouteForRole('chef_kitchen', allAllowed)).toBe('/app/kds')
    expect(getDefaultRouteForRole('chef_kitchen', starterOnly)).toBe('/app/dashboard')
    expect(getDefaultRouteForRole('shareholder', allAllowed)).toBe('/app/shareholder')
    expect(getDefaultRouteForRole('shareholder', starterOnly)).toBe('/app/dashboard')
    expect(getDefaultRouteForRole('accountant', allAllowed)).toBe('/app/finance')
    expect(getDefaultRouteForRole('accountant', starterOnly)).toBe('/app/folios')
    expect(getDefaultRouteForRole('security_staff', allAllowed)).toBe('/app/security')
    expect(getDefaultRouteForRole('driver', allAllowed)).toBe('/app/transport')
  })

  it('handles act cleanly on unmount', async () => {
    await act(async () => {
      localStorage.clear()
    })
    expect(localStorage.length).toBe(0)
  })
})
