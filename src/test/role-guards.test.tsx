import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { RequireRole } from '@/auth/guards/RequireRole'
import { RequirePermission } from '@/auth/guards/RequirePermission'
import { AuthContext } from '@/auth/AuthContext'
import { evaluatePermission } from '@/constants/permissions'
import { AuthenticatedUser } from '@/types'

const createMockUser = (role: AuthenticatedUser['role']): AuthenticatedUser => ({
  id: 'usr-test-1',
  email: 'test@omnihospitality.com',
  firstName: 'Test',
  lastName: 'User',
  role,
  organizationId: 'org-1',
  organizationName: 'Luxury Hospitality Group',
  propertyIds: ['prop-1'],
  permissions: ['view_dashboard'],
})

describe('Role-Based Route Guards', () => {
  const renderWithRole = (userRole: AuthenticatedUser['role']) => {
    const user = createMockUser(userRole)
    return render(
      <AuthContext.Provider
        value={{
          user,
          tokens: { access: 'mock-access', refresh: 'mock-refresh' },
          isAuthenticated: true,
          isLoading: false,
          login: async () => user,
          logout: () => {},
          switchRole: () => {},
          hasRole: (roles) => roles.includes(userRole),
          hasPermission: (perm) => evaluatePermission(user, perm),
        }}
      >
        <MemoryRouter initialEntries={['/app/frontdesk']}>
          <Routes>
            <Route
              path="/app/frontdesk"
              element={
                <RequireRole allowedRoles={['front_desk', 'property_manager']}>
                  <div>Protected Front Desk Hub Content</div>
                </RequireRole>
              }
            />
            <Route path="/app/access-denied" element={<div>Access Denied Page</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    )
  }

  it('permits authorized roles to access protected operational screens', () => {
    renderWithRole('front_desk')
    expect(screen.getByText('Protected Front Desk Hub Content')).toBeInTheDocument()
  })

  it('redirects unauthorized roles (e.g. shareholder) to access-denied view', () => {
    renderWithRole('shareholder')
    expect(screen.queryByText('Protected Front Desk Hub Content')).not.toBeInTheDocument()
    expect(screen.getByText('Access Denied Page')).toBeInTheDocument()
  })
  it('permits org_admin to access organization administration screens', () => {
    const orgAdmin = createMockUser('org_admin')
    render(
      <AuthContext.Provider
        value={{
          user: orgAdmin,
          tokens: { access: 'mock-access', refresh: 'mock-refresh' },
          isAuthenticated: true,
          isLoading: false,
          login: async () => orgAdmin,
          logout: () => {},
          switchRole: () => {},
          hasRole: (roles) => (Array.isArray(roles) ? roles : [roles]).includes('org_admin'),
          hasPermission: (perm) => evaluatePermission(orgAdmin, perm),
        }}
      >
        <MemoryRouter initialEntries={['/app/settings']}>
          <Routes>
            <Route
              path="/app/settings"
              element={
                <RequireRole allowedRoles={['org_admin', 'property_manager']}>
                  <div>Client Organization Settings Content</div>
                </RequireRole>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    )
    expect(screen.getByText('Client Organization Settings Content')).toBeInTheDocument()
  })

  it('enforces RequirePermission using centralized effective permission evaluation', () => {
    const driverUser: AuthenticatedUser = {
      ...createMockUser('driver'),
      permissions: [],
    }
    render(
      <AuthContext.Provider
        value={{
          user: driverUser,
          tokens: { access: 'mock-access', refresh: 'mock-refresh' },
          isAuthenticated: true,
          isLoading: false,
          login: async () => driverUser,
          logout: () => {},
          switchRole: () => {},
          hasRole: (roles) => (Array.isArray(roles) ? roles : [roles]).includes('driver'),
          hasPermission: (perm) => evaluatePermission(driverUser, perm),
        }}
      >
        <MemoryRouter initialEntries={['/app/rooms/manage']}>
          <Routes>
            <Route
              path="/app/rooms/manage"
              element={
                <RequirePermission permission="room:create">
                  <div>Room Creation Panel</div>
                </RequirePermission>
              }
            />
            <Route path="/app/access-denied" element={<div>Access Denied Page</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    )
    expect(screen.getByText('Access Denied Page')).toBeInTheDocument()

    const managerUser: AuthenticatedUser = {
      ...createMockUser('property_manager'),
      permissions: [],
    }
    render(
      <AuthContext.Provider
        value={{
          user: managerUser,
          tokens: { access: 'mock-access', refresh: 'mock-refresh' },
          isAuthenticated: true,
          isLoading: false,
          login: async () => managerUser,
          logout: () => {},
          switchRole: () => {},
          hasRole: (roles) => (Array.isArray(roles) ? roles : [roles]).includes('property_manager'),
          hasPermission: (perm) => evaluatePermission(managerUser, perm),
        }}
      >
        <MemoryRouter initialEntries={['/app/rooms/manage']}>
          <Routes>
            <Route
              path="/app/rooms/manage"
              element={
                <RequirePermission permission="room:create">
                  <div>Room Creation Panel</div>
                </RequirePermission>
              }
            />
            <Route path="/app/access-denied" element={<div>Access Denied Page</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    )
    expect(screen.getByText('Room Creation Panel')).toBeInTheDocument()
  })

  it('supports extended operational roles including security_staff and transport roles', () => {
    const securityUser: AuthenticatedUser = { ...createMockUser('security_staff'), permissions: [] }
    expect(evaluatePermission(securityUser, 'security:manage')).toBe(true)
    expect(evaluatePermission(securityUser, 'finance:manage')).toBe(false)

    const dispatcherUser: AuthenticatedUser = { ...createMockUser('transport_dispatcher'), permissions: [] }
    expect(evaluatePermission(dispatcherUser, 'transport:manage')).toBe(true)
    expect(evaluatePermission(dispatcherUser, 'hr:manage')).toBe(false)

    const vendorUser: AuthenticatedUser = { ...createMockUser('transport_vendor'), permissions: [] }
    expect(evaluatePermission(vendorUser, 'transport:view')).toBe(true)
  })
})
