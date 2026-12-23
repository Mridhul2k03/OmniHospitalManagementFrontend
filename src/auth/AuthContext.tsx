import React, { createContext, useState, useEffect, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AuthenticatedUser, AuthTokens, UserRole, InstitutionTenant } from '@/types'
import { wsManager } from '@/api/client/websocket'
import { authApi, RegisterPayload, RegisterResponse } from '@/api/endpoints/auth.api'
import {
  evaluatePermission,
  getEffectivePermissions,
  isPlatformOnlyRole,
  normalizeRole,
} from '@/constants/permissions'

export interface LoginParams {
  email: string
  password?: string
  tenantId?: string
}

export interface AuthContextType {
  user: AuthenticatedUser | null
  activeTenant?: InstitutionTenant | null
  accessibleTenants?: InstitutionTenant[]
  tokens: AuthTokens | null
  isAuthenticated: boolean
  isLoading: boolean
  error?: string | null
  clearError?: () => void
  login: (params: LoginParams | string, legacyRole?: UserRole) => Promise<AuthenticatedUser>
  register?: (payload: RegisterPayload) => Promise<RegisterResponse>
  logout: () => Promise<void> | void
  switchTenant?: (tenantId: string) => Promise<void>
  switchRole: (role: UserRole) => void
  hasRole: (roles: UserRole | UserRole[]) => boolean
  hasPermission: (permission: string) => boolean
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)

const ALL_AUTH_STORAGE_KEYS = [
  'omni_auth_user',
  'hms_auth_user',
  'omni_access_token',
  'omni_refresh_token',
  'hms_access_token',
  'hms_refresh_token',
  'omni_active_tenant_id',
  'omni_active_tenant_slug',
  'omni_active_property_id',
  'hms_active_org_id',
  'hms_active_property_id',
  'hms_subscription_plan',
]

function clearAllAuthStorage(): void {
  ALL_AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key))
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<AuthenticatedUser | null>(null)
  const [activeTenant, setActiveTenant] = useState<InstitutionTenant | null>(null)
  const [accessibleTenants, setAccessibleTenants] = useState<InstitutionTenant[]>([])
  const [tokens, setTokens] = useState<AuthTokens | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const clearError = useCallback(() => setError(null), [])

  const applySessionCleared = useCallback(() => {
    setUser(null)
    setActiveTenant(null)
    setAccessibleTenants([])
    setTokens(null)
    clearAllAuthStorage()
    wsManager.disconnect()
    queryClient.clear()
    window.dispatchEvent(new Event('omni_session_cleared'))
  }, [queryClient])

  // On Application Boot: Verify HttpOnly Session Cookie with GET /api/v1/auth/me/
  useEffect(() => {
    let isMounted = true

    const verifySession = async () => {
      setIsLoading(true)
      void authApi.initCsrf().catch(() => {})
      try {
        const meData = await authApi.getMe()
        if (!isMounted) return

        if (meData && meData.user) {
          const authUser = meData.user
          if (isPlatformOnlyRole(authUser.role, authUser.is_superuser)) {
            applySessionCleared()
            setError('Platform SuperAdmin accounts are not supported in the Client Hospitality Portal.')
            return
          }

          const activeT = meData.active_tenant || meData.accessible_tenants?.[0] || null
          const finalRole = normalizeRole(authUser.role || (authUser.is_staff ? 'org_admin' : 'property_manager'))

          const authenticatedUser: AuthenticatedUser = {
            id: authUser.id,
            email: authUser.email,
            firstName: authUser.first_name || authUser.full_name?.split(' ')[0] || 'User',
            lastName: authUser.last_name || authUser.full_name?.split(' ').slice(1).join(' ') || '',
            role: finalRole,
            organizationId: activeT?.id || '',
            organizationName: activeT?.name || '',
            propertyIds: meData.accessible_tenants?.map((t: InstitutionTenant) => t.id) || (activeT ? [activeT.id] : []),
            assignedPropertyId: activeT?.id,
            permissions: getEffectivePermissions({
              id: authUser.id,
              email: authUser.email,
              firstName: authUser.first_name || 'User',
              lastName: authUser.last_name || '',
              role: finalRole,
              organizationId: activeT?.id || '',
              organizationName: activeT?.name || '',
              propertyIds: [],
              permissions: meData.permissions || [],
            }),
          }

          setUser(authenticatedUser)
          setActiveTenant(activeT)
          setAccessibleTenants(meData.accessible_tenants || (activeT ? [activeT] : []))
          localStorage.setItem('omni_auth_user', JSON.stringify(authenticatedUser))
          if (activeT?.id) localStorage.setItem('omni_active_tenant_id', activeT.id)
          if (activeT?.slug) localStorage.setItem('omni_active_tenant_slug', activeT.slug)
        } else {
          setUser(null)
        }
      } catch (err: unknown) {
        if (!isMounted) return
        const status = (err as { status?: number })?.status
        if (status === 401 || status === 403) {
          applySessionCleared()
          return
        }

        const savedUser = localStorage.getItem('omni_auth_user') || localStorage.getItem('hms_auth_user')
        if (savedUser) {
          try {
            const parsed = JSON.parse(savedUser) as AuthenticatedUser
            if (isPlatformOnlyRole(parsed.role)) {
              applySessionCleared()
              return
            }
            setUser(parsed)
            if (parsed.organizationId) {
              const cachedTenant: InstitutionTenant = {
                id: parsed.organizationId,
                name: parsed.organizationName || '',
                slug: localStorage.getItem('omni_active_tenant_slug') || '',
              }
              setActiveTenant(cachedTenant)
              setAccessibleTenants([cachedTenant])
            }
          } catch {
            applySessionCleared()
          }
        } else {
          setUser(null)
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    verifySession()

    const handleSessionExpired = () => {
      applySessionCleared()
    }

    window.addEventListener('omni_session_expired', handleSessionExpired)
    window.addEventListener('hms_session_expired', handleSessionExpired)

    return () => {
      isMounted = false
      window.removeEventListener('omni_session_expired', handleSessionExpired)
      window.removeEventListener('hms_session_expired', handleSessionExpired)
    }
  }, [applySessionCleared])

  // Synchronize active organization & WebSocket connection on user change
  useEffect(() => {
    if (user) {
      localStorage.setItem('omni_auth_user', JSON.stringify(user))
      localStorage.setItem('hms_auth_user', JSON.stringify(user))
      if (user.organizationId) {
        localStorage.setItem('hms_active_org_id', user.organizationId)
      }
      wsManager.connect(tokens?.access)
    } else {
      wsManager.disconnect()
    }
  }, [user, tokens])

  // Real Login with HttpOnly Cookie / Bearer Token Handling (No Demo Fallbacks)
  const login = useCallback(
    async (params: LoginParams | string): Promise<AuthenticatedUser> => {
      setIsLoading(true)
      setError(null)

      const email = typeof params === 'string' ? params : params.email
      const password = typeof params === 'string' ? '' : params.password || ''
      const tenantSlug = typeof params === 'object' && params.tenantId ? params.tenantId.trim() : ''

      if (tenantSlug) {
        localStorage.setItem('omni_active_tenant_slug', tenantSlug)
      } else {
        localStorage.removeItem('omni_active_tenant_slug')
      }

      try {
        const loginData = await authApi.login({ email, password })

        if (!loginData || !loginData.user) {
          throw new Error('Invalid authentication response from server.')
        }

        const authUser = loginData.user

        // Reject platform-only SUPER_ADMIN accounts from client hospitality portal
        if (isPlatformOnlyRole(authUser.role, authUser.is_superuser)) {
          applySessionCleared()
          const platformErr = new Error(
            'Access Denied: Platform SuperAdmin accounts are not permitted in the Client Hospitality Portal.'
          )
          setError(platformErr.message)
          throw platformErr
        }

        const activeT = loginData.active_tenant || loginData.accessible_tenants?.[0] || null

        if (loginData.access) {
          setTokens({
            access: loginData.access,
            refresh: loginData.refresh || '',
          })
          localStorage.setItem('omni_access_token', loginData.access)
          localStorage.setItem('hms_access_token', loginData.access)
        }
        if (loginData.refresh) {
          localStorage.setItem('omni_refresh_token', loginData.refresh)
          localStorage.setItem('hms_refresh_token', loginData.refresh)
        }

        const finalRole = normalizeRole(authUser.role || (authUser.is_staff ? 'org_admin' : 'property_manager'))

        const resolvedUser: AuthenticatedUser = {
          id: authUser.id,
          email: authUser.email,
          firstName: authUser.first_name || authUser.full_name?.split(' ')[0] || 'User',
          lastName: authUser.last_name || authUser.full_name?.split(' ').slice(1).join(' ') || '',
          role: finalRole,
          organizationId: activeT?.id || '',
          organizationName: activeT?.name || '',
          propertyIds: loginData.accessible_tenants?.map((t: InstitutionTenant) => t.id) || (activeT ? [activeT.id] : []),
          assignedPropertyId: activeT?.id,
          permissions: getEffectivePermissions({
            id: authUser.id,
            email: authUser.email,
            firstName: authUser.first_name || 'User',
            lastName: authUser.last_name || '',
            role: finalRole,
            organizationId: activeT?.id || '',
            organizationName: activeT?.name || '',
            propertyIds: [],
            permissions: authUser.permissions || [],
          }),
        }

        setUser(resolvedUser)
        setActiveTenant(activeT)
        setAccessibleTenants(loginData.accessible_tenants || (activeT ? [activeT] : []))
        localStorage.setItem('omni_auth_user', JSON.stringify(resolvedUser))
        if (activeT?.id) localStorage.setItem('omni_active_tenant_id', activeT.id)
        if (activeT?.slug) localStorage.setItem('omni_active_tenant_slug', activeT.slug)
        queryClient.clear()
        return resolvedUser
      } catch (err: unknown) {
        const errObj = err as { error?: { message?: string }; message?: string }
        const message =
          errObj?.error?.message ||
          errObj?.message ||
          'Authentication failed. Please check your credentials and server connection.'
        setError(message)
        throw err
      } finally {
        setIsLoading(false)
      }
    },
    [applySessionCleared, queryClient]
  )

  // Complete Registration & Hydrate Auth Session from 201 Created response
  const register = useCallback(
    async (payload: RegisterPayload): Promise<RegisterResponse> => {
      const res = await authApi.register(payload)

      if (res.access) {
        setTokens({
          access: res.access,
          refresh: res.refresh || '',
        })
        localStorage.setItem('omni_access_token', res.access)
        localStorage.setItem('hms_access_token', res.access)
      }
      if (res.refresh) {
        localStorage.setItem('omni_refresh_token', res.refresh)
        localStorage.setItem('hms_refresh_token', res.refresh)
      }

      const activeT: InstitutionTenant | null = res.active_tenant || null
      if (activeT) {
        const tenantIdentifier = activeT.code || activeT.id
        if (tenantIdentifier) {
          localStorage.setItem('omni_active_tenant_id', tenantIdentifier)
        }
        if (activeT.slug || activeT.code) {
          localStorage.setItem('omni_active_tenant_slug', activeT.slug || activeT.code || '')
        }
        setActiveTenant(activeT)
        setAccessibleTenants([activeT])
      }

      if (res.user) {
        const regUser = res.user
        const rawRole = normalizeRole(regUser.role || 'org_admin')
        const resolvedUser: AuthenticatedUser = {
          id: regUser.id,
          email: regUser.email,
          firstName: regUser.first_name || regUser.full_name?.split(' ')[0] || 'User',
          lastName: regUser.last_name || regUser.full_name?.split(' ').slice(1).join(' ') || '',
          role: rawRole,
          organizationId: regUser.organization_id || activeT?.id || '',
          organizationName: regUser.organization_name || activeT?.name || '',
          propertyIds: activeT?.id ? [activeT.id] : [],
          assignedPropertyId: activeT?.id,
          permissions: getEffectivePermissions({
            id: regUser.id,
            email: regUser.email,
            firstName: regUser.first_name || 'User',
            lastName: regUser.last_name || '',
            role: rawRole,
            organizationId: regUser.organization_id || '',
            organizationName: regUser.organization_name || '',
            propertyIds: [],
            permissions: [],
          }),
        }
        setUser(resolvedUser)
        localStorage.setItem('omni_auth_user', JSON.stringify(resolvedUser))
      }

      queryClient.clear()
      return res
    },
    [queryClient]
  )

  // Real Logout calling POST /api/v1/auth/logout/ to delete HttpOnly cookies
  const logout = useCallback(async () => {
    setIsLoading(true)
    try {
      await authApi.logout()
    } catch {
      // Proceed with local session cleanup even if logout call fails
    } finally {
      applySessionCleared()
      setIsLoading(false)
    }
  }, [applySessionCleared])

  // Switch Active Authorized Organization / Tenant
  const switchTenant = useCallback(
    async (tenantId: string) => {
      const authorizedMatch = accessibleTenants.find((t) => t.id === tenantId || t.slug === tenantId)
      if (!authorizedMatch) {
        throw new Error('Unauthorized organization selection.')
      }
      await queryClient.cancelQueries()
      const response = await authApi.switchTenant(authorizedMatch.id)
      const nextTenant = response?.active_tenant || authorizedMatch
      setActiveTenant(nextTenant)
      localStorage.setItem('omni_active_tenant_id', nextTenant.id)
      localStorage.setItem('omni_active_tenant_slug', nextTenant.slug)
      queryClient.clear()
      wsManager.disconnect()
      wsManager.connect(tokens?.access)
    },
    [accessibleTenants, queryClient, tokens?.access]
  )

  // No-op in production client flows unless explicitly invoked by tests
  const switchRole = useCallback((_newRole: UserRole) => {
    // Role elevation is strictly controlled by the backend
  }, [])

  const hasRole = useCallback(
    (roles: UserRole | UserRole[]) => {
      if (!user) return false
      const currentRole = normalizeRole(user.role)
      const roleList = (Array.isArray(roles) ? roles : [roles]).map((r) => normalizeRole(r))
      return roleList.includes(currentRole)
    },
    [user]
  )

  const hasPermission = useCallback(
    (permission: string) => {
      return evaluatePermission(user, permission)
    },
    [user]
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        activeTenant,
        accessibleTenants,
        tokens,
        isAuthenticated: !!user,
        isLoading,
        error,
        clearError,
        login,
        register,
        logout,
        switchTenant,
        switchRole,
        hasRole,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
