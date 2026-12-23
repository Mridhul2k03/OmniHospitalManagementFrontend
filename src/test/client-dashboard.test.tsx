import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ClientDashboardPage } from '@/features/dashboard/pages/ClientDashboardPage'
import { AuthContext } from '@/auth/AuthContext'
import { TenantContext } from '@/context/TenantContext'
import { SubscriptionProvider } from '@/context/SubscriptionContext'
import { ToastProvider } from '@/components/ui/toast'
import { roomsApi } from '@/api/endpoints/rooms.api'
import { reservationsApi } from '@/api/endpoints/reservations.api'
import { housekeepingApi } from '@/api/endpoints/housekeeping.api'
import { maintenanceApi } from '@/api/endpoints/maintenance.api'
import { foliosApi } from '@/api/endpoints/folios.api'
import { AuthenticatedUser } from '@/types'

const createUser = (role: AuthenticatedUser['role']): AuthenticatedUser => ({
  id: 'usr-1',
  email: 'manager@hotel.com',
  firstName: 'Alex',
  lastName: 'Morgan',
  role,
  organizationId: 'org-1',
  organizationName: 'Horizon Hotels',
  propertyIds: ['prop-1'],
  assignedPropertyId: 'prop-1',
  permissions: ['property:manage'],
})

describe('Client Dashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  const renderDashboard = (role: AuthenticatedUser['role']) => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    return render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider
          value={{
            user: createUser(role),
            tokens: { access: 'tok', refresh: 'ref' },
            isAuthenticated: true,
            isLoading: false,
            login: async () => createUser(role),
            logout: () => {},
            switchRole: () => {},
            hasRole: (roles) => (Array.isArray(roles) ? roles : [roles]).includes(role),
            hasPermission: () => true,
          }}
        >
          <ToastProvider>
            <TenantContext.Provider
              value={{
                activeOrg: { id: 'org-1', name: 'Horizon Hotels', code: 'HH', currency: 'USD', createdAt: '2026-01-01' },
                activeProperty: {
                  id: 'prop-1',
                  organizationId: 'org-1',
                  name: 'Horizon Resort',
                  code: 'HR-01',
                  type: 'resort',
                  address: '',
                  city: '',
                  state: '',
                  country: '',
                  postalCode: '',
                  phone: '',
                  email: '',
                  checkInTime: '15:00',
                  checkOutTime: '11:00',
                  totalRooms: 0,
                  activeRooms: 0,
                  status: 'active',
                },
                propertiesList: [],
                isLoadingProperties: false,
                setActivePropertyById: () => {},
                refreshProperties: async () => {},
              }}
            >
              <SubscriptionProvider>
                <MemoryRouter>
                  <ClientDashboardPage />
                </MemoryRouter>
              </SubscriptionProvider>
            </TenantContext.Provider>
          </ToastProvider>
        </AuthContext.Provider>
      </QueryClientProvider>
    )
  }

  it('renders live property metrics for org_admin without global SaaS stats', async () => {
    vi.spyOn(roomsApi, 'getRooms').mockResolvedValue([
      { id: 'r1', status: 'occupied' } as any,
      { id: 'r2', status: 'available' } as any,
    ])
    vi.spyOn(reservationsApi, 'getReservations').mockResolvedValue([
      { id: 'res1', status: 'confirmed', totalAmount: 500 } as any,
      { id: 'res2', status: 'in_house', totalAmount: 800 } as any,
    ])
    vi.spyOn(housekeepingApi, 'getTasks').mockResolvedValue([
      { id: 'hk1', status: 'dirty' } as any,
    ])
    vi.spyOn(maintenanceApi, 'getTickets').mockResolvedValue([
      { id: 'm1', status: 'reported', priority: 'urgent' } as any,
    ])
    vi.spyOn(foliosApi, 'getFolios').mockResolvedValue([
      { id: 'f1', totalAmount: 1300, balanceDue: 400 } as any,
    ])

    renderDashboard('org_admin')

    await waitFor(() => {
      expect(screen.getByText('50%')).toBeInTheDocument()
      expect(screen.getByText('$1,300')).toBeInTheDocument()
      expect(screen.getByText('$400')).toBeInTheDocument()
    })
  })

  it('renders meaningful empty state when backend returns no property activity', async () => {
    vi.spyOn(roomsApi, 'getRooms').mockResolvedValue([])
    vi.spyOn(reservationsApi, 'getReservations').mockResolvedValue([])
    vi.spyOn(housekeepingApi, 'getTasks').mockResolvedValue([])
    vi.spyOn(maintenanceApi, 'getTickets').mockResolvedValue([])
    vi.spyOn(foliosApi, 'getFolios').mockResolvedValue([])

    renderDashboard('property_manager')

    await waitFor(() => {
      expect(screen.getByText(/No Property Activity Recorded Yet/i)).toBeInTheDocument()
    })
  })
})
