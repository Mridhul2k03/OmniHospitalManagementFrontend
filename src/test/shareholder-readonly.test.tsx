import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ShareholderLayout } from '@/app/layouts/ShareholderLayout'
import { ShareholderPortal } from '@/features/shareholder/ShareholderPortal'
import { ToastProvider } from '@/components/ui/toast'
import { AuthContext } from '@/auth/AuthContext'
import { AuthenticatedUser } from '@/types'
import { shareholderApi } from '@/api/endpoints/shareholder.api'

const mockShareholderUser: AuthenticatedUser = {
  id: 'usr-shareholder-01',
  email: 'investor.alexander@horizongroup.com',
  firstName: 'Alexander',
  lastName: 'Vanderbilt',
  role: 'shareholder',
  organizationId: 'org-horizon-hospitality',
  organizationName: 'Grand Horizon Hospitality Group PLC',
  propertyIds: ['prop-horizon-ny', 'prop-azure-mia', 'prop-alpine-asp'],
  permissions: ['view_financial_reports', 'view_dividends', 'download_audited_statements'],
  avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
}

describe('Shareholder Portal Read-Only Enforcement', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(shareholderApi, 'getProfile').mockResolvedValue({
      id: 'sh-01',
      userId: 'usr-shareholder-01',
      totalShares: 50000,
      equityPercentage: 4.25,
      totalDividendsReceived: 204000,
      lastDividendDate: '2026-09-15',
    } as any)
    vi.spyOn(shareholderApi, 'getDividends').mockResolvedValue([])
    vi.spyOn(shareholderApi, 'getAppraisedAssets').mockResolvedValue([])
    vi.spyOn(shareholderApi, 'getFinancialFilings').mockResolvedValue([])
  })

  const renderPortal = () => {
    return render(
      <AuthContext.Provider
        value={{
          user: mockShareholderUser,
          tokens: { access: 'mock-access', refresh: 'mock-refresh' },
          isAuthenticated: true,
          isLoading: false,
          login: async () => mockShareholderUser,
          logout: () => {},
          switchRole: () => {},
          hasRole: (roles) => roles.includes('shareholder'),
          hasPermission: () => true,
        }}
      >
        <ToastProvider>
          <ShareholderPortal />
        </ToastProvider>
      </AuthContext.Provider>
    )
  }

  it('renders certified shareholder equity and investor details', async () => {
    renderPortal()

    expect(screen.getByText(/Alexander Vanderbilt/i)).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByText(/50,000 Shares/i)).toBeInTheDocument()
      expect(screen.getByText(/4.25% Class A Voting Stock/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/Certified Shareholder/i)).toBeInTheDocument()
  })

  it('strictly contains zero operational mutation controls', () => {
    renderPortal()

    // Ensure forbidden operational action buttons are strictly absent
    expect(screen.queryByText(/Check-In/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Check-Out/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Create Reservation/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Void Charge/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Transfer Room/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Override Rate/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Fire KOT/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Bump Order/i)).not.toBeInTheDocument()
  })

  it('renders a Back button in ShareholderLayout for non-shareholder leadership roles', () => {
    const orgAdminUser: AuthenticatedUser = {
      ...mockShareholderUser,
      role: 'org_admin',
    }
    render(
      <AuthContext.Provider
        value={{
          user: orgAdminUser,
          tokens: { access: 'mock-access', refresh: 'mock-refresh' },
          isAuthenticated: true,
          isLoading: false,
          login: async () => orgAdminUser,
          logout: () => {},
          switchRole: () => {},
          hasRole: (roles) => roles.includes('org_admin'),
          hasPermission: () => true,
        }}
      >
        <ToastProvider>
          <MemoryRouter initialEntries={['/app/shareholder']}>
            <Routes>
              <Route path="/app/dashboard" element={<div>Main Dashboard View</div>} />
              <Route path="/app/shareholder" element={<ShareholderLayout />}>
                <Route index element={<div>Shareholder View</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    )

    const backBtn = screen.getByRole('button', { name: /Back/i })
    expect(backBtn).toBeInTheDocument()
    fireEvent.click(backBtn)
    expect(screen.getByText('Main Dashboard View')).toBeInTheDocument()
  })
})
