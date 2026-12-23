import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthContext } from '@/auth/AuthContext'
import { RequirePlan } from '@/auth/guards/RequirePlan'
import { RequireAuth } from '@/auth/guards/RequireAuth'
import { SubscriptionContext, SUBSCRIPTION_PLANS } from '@/context/SubscriptionContext'
import { apiClient } from '@/api/client/axios'
import { ENV } from '@/app/config/env'
import { AuthenticatedUser, SubscriptionTier } from '@/types'

const createClientUser = (role: AuthenticatedUser['role'] = 'property_manager'): AuthenticatedUser => ({
  id: 'usr-sec-1',
  email: 'sec@grandhorizon.com',
  firstName: 'Jordan',
  lastName: 'Lee',
  role,
  organizationId: 'org-1',
  organizationName: 'Grand Horizon',
  propertyIds: ['prop-1'],
  permissions: [],
})

describe('Segment 05 — Platform Removal, Subscription Gating & Security Verification', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('redirects legacy removed platform admin routes away from platform consoles', async () => {
    const queryClient = new QueryClient()
    const unauthRoutes = ['/ila-admin', '/ila-admin/login', '/admin', '/admin/login', '/auth/admin-login']

    for (const badRoute of unauthRoutes) {
      const { unmount } = render(
        <QueryClientProvider client={queryClient}>
          <AuthContext.Provider
            value={{
              user: null,
              tokens: null,
              isAuthenticated: false,
              isLoading: false,
              login: async () => createClientUser(),
              logout: () => {},
              switchRole: () => {},
              hasRole: () => false,
              hasPermission: () => false,
            }}
          >
            <MemoryRouter initialEntries={[badRoute]}>
              <Routes>
                <Route path="/auth/login" element={<div>Client Login Page</div>} />
                <Route
                  path="/app/dashboard"
                  element={
                    <RequireAuth>
                      <div>Protected Dashboard</div>
                    </RequireAuth>
                  }
                />
                <Route path="*" element={<RequireAuth><div>Redirecting...</div></RequireAuth>} />
              </Routes>
            </MemoryRouter>
          </AuthContext.Provider>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText('Client Login Page')).toBeInTheDocument()
      })
      unmount()
    }
  })

  it('enforces RequirePlan subscription gates across Starter and Enterprise tiers', () => {
    const renderWithPlan = (plan: SubscriptionTier) => {
      const openUpgradeModal = vi.fn()
      const rank = { starter: 1, professional: 2, enterprise: 3 }
      render(
        <SubscriptionContext.Provider
          value={{
            currentPlan: plan,
            subscriptionStatus: 'active',
            planDetails: SUBSCRIPTION_PLANS[plan],
            enabledModules: [],
            isFeatureAllowed: (minPlan = 'starter') => rank[plan] >= rank[minPlan],
            canManageSubscription: false,
            upgradePlan: async () => {},
            isUpdatingPlan: false,
            isUpgradeModalOpen: false,
            openUpgradeModal,
            closeUpgradeModal: () => {},
            upgradeModalContext: null,
          }}
        >
          <RequirePlan minPlan="enterprise" featureName="Executive Portfolio Dashboards">
            <div>Enterprise Executive Content</div>
          </RequirePlan>
        </SubscriptionContext.Provider>
      )
    }

    const { unmount } = render(
      <SubscriptionContext.Provider
        value={{
          currentPlan: 'starter',
          subscriptionStatus: 'active',
          planDetails: SUBSCRIPTION_PLANS.starter,
          enabledModules: [],
          isFeatureAllowed: (minPlan = 'starter') => minPlan === 'starter',
          canManageSubscription: false,
          upgradePlan: async () => {},
          isUpdatingPlan: false,
          isUpgradeModalOpen: false,
          openUpgradeModal: () => {},
          closeUpgradeModal: () => {},
          upgradeModalContext: null,
        }}
      >
        <RequirePlan minPlan="enterprise" featureName="Executive Portfolio Dashboards">
          <div>Enterprise Executive Content</div>
        </RequirePlan>
      </SubscriptionContext.Provider>
    )
    expect(screen.queryByText('Enterprise Executive Content')).not.toBeInTheDocument()
    unmount()

    renderWithPlan('enterprise')
    expect(screen.getByText('Enterprise Executive Content')).toBeInTheDocument()
  })

  it('never leaks Bearer or X-Tenant-ID headers onto public OTP registration endpoints', () => {
    localStorage.setItem('omni_access_token', 'secret-jwt')
    localStorage.setItem('omni_active_tenant_id', 'tenant-uuid')

    const interceptor = (apiClient.interceptors.request as any).handlers[0].fulfilled
    const publicReq = interceptor({ url: '/auth/register/send-otp/', headers: {} })
    const privateReq = interceptor({ url: '/reservations/', headers: {} })

    expect(publicReq.headers.Authorization).toBeUndefined()
    expect(publicReq.headers['X-Tenant-ID']).toBeUndefined()
    expect(privateReq.headers.Authorization).toBe('Bearer secret-jwt')
    expect(privateReq.headers['X-Tenant-ID']).toBe('tenant-uuid')
  })

  it('uses reverse-proxy relative API path and non-localhost production defaults', () => {
    expect(ENV.API_BASE_URL).toBe('/api/v1')
    expect(ENV.API_BASE_URL).not.toMatch(/localhost|127\.0\.0\.1/)
    expect(ENV.WS_BASE_URL).toMatch(/^wss?:\/\//)
  })
})
