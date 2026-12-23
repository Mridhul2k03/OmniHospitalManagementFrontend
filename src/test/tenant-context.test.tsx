import React from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext } from '@/auth/AuthContext'
import { TenantProvider, TenantContext } from '@/context/TenantContext'
import { Topbar } from '@/components/navigation/Topbar'
import { useTenant } from '@/context/useTenant'
import { SubscriptionProvider, useSubscription } from '@/context/SubscriptionContext'
import { ToastProvider } from '@/components/ui/toast'
import { propertiesApi } from '@/api/endpoints/properties.api'
import { AuthenticatedUser, InstitutionTenant } from '@/types'

const TenantProbe: React.FC = () => {
  const { activeProperty, propertiesList, setActivePropertyById } = useTenant()
  const { currentPlan } = useSubscription()

  return (
    <div>
      <div data-testid="active-prop-id">{activeProperty.id || 'none'}</div>
      <div data-testid="prop-count">{propertiesList.length}</div>
      <div data-testid="sub-plan">{currentPlan}</div>
      <button type="button" onClick={() => setActivePropertyById('prop-authorized-2')}>
        Select Authorized Property
      </button>
      <button type="button" onClick={() => setActivePropertyById('prop-rogue-999')}>
        Select Unauthorized Property
      </button>
    </div>
  )
}

const makeUser = (): AuthenticatedUser => ({
  id: 'usr-1',
  email: 'pm@grandhorizon.com',
  firstName: 'Alex',
  lastName: 'Morgan',
  role: 'property_manager',
  organizationId: 'org-1',
  organizationName: 'Grand Horizon Group',
  propertyIds: ['prop-authorized-1', 'prop-authorized-2'],
  permissions: [],
})

describe('TenantContext & SubscriptionContext Isolation', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('ignores unauthorized property IDs and prevents rogue property switching', async () => {
    vi.spyOn(propertiesApi, 'getProperties').mockResolvedValue([
      {
        id: 'prop-authorized-1',
        name: 'Horizon Palace',
        code: 'HP-01',
        organizationId: 'org-1',
        status: 'active',
      } as never,
      {
        id: 'prop-authorized-2',
        name: 'Horizon Marina',
        code: 'HM-02',
        organizationId: 'org-1',
        status: 'active',
      } as never,
    ])

    const queryClient = new QueryClient()
    const authUser = makeUser()
    const tenant: InstitutionTenant = {
      id: 'org-1',
      name: 'Grand Horizon Group',
      slug: 'grand-horizon',
      code: 'grand-horizon',
      subscription_tier: 'PROFESSIONAL',
    }

    render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider
          value={{
            user: authUser,
            activeTenant: tenant,
            accessibleTenants: [tenant],
            tokens: { access: 'tok', refresh: 'ref' },
            isAuthenticated: true,
            isLoading: false,
            login: async () => authUser,
            logout: () => {},
            switchRole: () => {},
            hasRole: () => true,
            hasPermission: () => true,
          }}
        >
          <TenantProvider>
            <ToastProvider>
              <SubscriptionProvider>
                <TenantProbe />
              </SubscriptionProvider>
            </ToastProvider>
          </TenantProvider>
        </AuthContext.Provider>
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('prop-count').textContent).toBe('2')
    })

    expect(screen.getByTestId('active-prop-id').textContent).toBe('prop-authorized-1')
    expect(screen.getByTestId('sub-plan').textContent).toBe('professional')

    // Rogue property ID must be ignored
    fireEvent.click(screen.getByText('Select Unauthorized Property'))
    expect(screen.getByTestId('active-prop-id').textContent).toBe('prop-authorized-1')
    expect(localStorage.getItem('hms_active_property_id')).not.toBe('prop-rogue-999')

    // Authorized property switch succeeds
    fireEvent.click(screen.getByText('Select Authorized Property'))
    expect(screen.getByTestId('active-prop-id').textContent).toBe('prop-authorized-2')
    expect(localStorage.getItem('hms_active_property_id')).toBe('prop-authorized-2')
  })

  it('defaults subscription plan to least-privilege starter when tenant tier is missing', () => {
    const queryClient = new QueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider
          value={{
            user: null,
            activeTenant: null,
            accessibleTenants: [],
            tokens: null,
            isAuthenticated: false,
            isLoading: false,
            login: async () => makeUser(),
            logout: () => {},
            switchRole: () => {},
            hasRole: () => false,
            hasPermission: () => false,
          }}
        >
          <TenantProvider>
            <ToastProvider>
              <SubscriptionProvider>
                <TenantProbe />
              </SubscriptionProvider>
            </ToastProvider>
          </TenantProvider>
        </AuthContext.Provider>
      </QueryClientProvider>
    )

    expect(screen.getByTestId('active-prop-id').textContent).toBe('none')
    expect(screen.getByTestId('sub-plan').textContent).toBe('starter')
  })

  it('shows only authorized properties in Topbar property switcher dropdown', () => {
    const queryClient = new QueryClient()
    const authUser = makeUser()
    const tenant: InstitutionTenant = {
      id: 'org-1',
      name: 'Moto Res',
      slug: 'moto-res',
      code: 'moto-res',
      institution_type: 'luxury_hospitality_chain',
      subscription_tier: 'ENTERPRISE',
    }

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <AuthContext.Provider
            value={{
              user: authUser,
              activeTenant: tenant,
              accessibleTenants: [tenant],
              tokens: { access: 'tok', refresh: 'ref' },
              isAuthenticated: true,
              isLoading: false,
              login: async () => authUser,
              logout: () => {},
              switchTenant: vi.fn(),
              switchRole: () => {},
              hasRole: () => true,
              hasPermission: () => true,
            }}
          >
            <ToastProvider>
              <TenantContext.Provider
                value={{
                  activeOrg: { id: 'org-1', name: 'Moto Res', code: 'moto-res', currency: 'USD', createdAt: '2026-01-01' },
                  activeProperty: {
                    id: 'prop-1',
                    organizationId: 'org-1',
                    name: 'Moto Hotel 1',
                    code: 'moto-hotel-1',
                    type: 'hotel',
                    address: '',
                    city: '',
                    state: '',
                    country: 'US',
                    postalCode: '',
                    phone: '',
                    email: '',
                    checkInTime: '15:00',
                    checkOutTime: '11:00',
                    totalRooms: 0,
                    activeRooms: 0,
                    status: 'active',
                  },
                  propertiesList: [
                    {
                      id: 'prop-1',
                      organizationId: 'org-1',
                      name: 'Moto Hotel 1',
                      code: 'moto-hotel-1',
                      type: 'hotel',
                      address: '',
                      city: '',
                      state: '',
                      country: 'US',
                      postalCode: '',
                      phone: '',
                      email: '',
                      checkInTime: '15:00',
                      checkOutTime: '11:00',
                      totalRooms: 0,
                      activeRooms: 0,
                      status: 'active',
                    },
                  ],
                  isLoadingProperties: false,
                  setActivePropertyById: vi.fn(),
                  refreshProperties: async () => {},
                }}
              >
                <SubscriptionProvider>
                  <Topbar />
                </SubscriptionProvider>
              </TenantContext.Provider>
            </ToastProvider>
          </AuthContext.Provider>
        </QueryClientProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('button', { name: /Moto Hotel 1/i }))

    expect(screen.getByText(/Authorized Properties/i)).toBeInTheDocument()
    expect(screen.queryByText(/Authorized Organization & Properties/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/luxury_hospitality_chain/i)).not.toBeInTheDocument()
    expect(screen.getByText(/moto-hotel-1 • 0 Units/i)).toBeInTheDocument()
  })
})
