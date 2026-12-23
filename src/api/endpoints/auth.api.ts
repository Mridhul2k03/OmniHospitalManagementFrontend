import { apiClient } from '@/api/client/axios'
import {
  AuthLoginResponse,
  EduUser,
  InstitutionTenant,
} from '@/types'

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterInstitutionPayload {
  institution_name: string
  slug: string
  institution_type: string
  admin_first_name: string
  admin_last_name: string
  admin_email: string
  admin_password: string
}

export type OtpChannel = 'email' | 'phone'

export interface SendRegistrationOtpPayload {
  channel: OtpChannel
  email?: string
  phone_number?: string
}

export interface SendRegistrationOtpResponse {
  success: boolean
  message: string
  channel: OtpChannel
  target: string
  expires_in_seconds: number
  resend_after_seconds: number
}

export interface VerifyRegistrationOtpPayload {
  channel: OtpChannel
  email?: string
  phone_number?: string
  otp: string
}

export interface VerifyRegistrationOtpResponse {
  success: boolean
  verified: boolean
  channel: OtpChannel
  target: string
  verification_token: string
  expires_in_seconds: number
  message: string
}

export interface RegisterPayload {
  email: string
  phone_number?: string
  password: string
  first_name?: string
  last_name?: string
  username?: string
  organization_name?: string
  organization_code?: string
  role?: string
  subscription_tier?: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE' | string
  verification_token?: string
  otp?: string
  otp_channel?: OtpChannel
}

export interface RegisterResponse {
  success: boolean
  message: string
  access?: string
  refresh?: string
  user: {
    id: string
    email: string
    username: string
    first_name: string
    last_name: string
    full_name: string
    phone_number?: string
    role: string
    is_email_verified?: boolean
    is_phone_verified?: boolean
    organization_id: string | null
    organization_name: string | null
  }
  active_tenant?: InstitutionTenant
}

export interface HealthStatusResponse {
  status: string
  database: string
  timestamp: string
}

export const authApi = {
  // POST /api/v1/auth/login/
  // Authenticates user, issues JWT tokens, and sets HttpOnly auth cookies (access_token, refresh_token)
  login: async (credentials: LoginCredentials): Promise<AuthLoginResponse> => {
    const response = await apiClient.post<AuthLoginResponse>('/auth/login/', credentials)
    return response.data
  },

  // POST /api/v1/auth/logout/
  // Clears all HttpOnly authentication cookies
  logout: async (): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.post<{ success: boolean; message: string }>('/auth/logout/')
    return response.data
  },

  // POST /api/v1/auth/refresh/
  // Refreshes the access token using HttpOnly refresh_token cookie or optional body
  refresh: async (refreshToken?: string): Promise<{ access: string }> => {
    const response = await apiClient.post<{ access: string }>(
      '/auth/refresh/',
      refreshToken ? { refresh: refreshToken } : {}
    )
    return response.data
  },

  // GET /api/v1/auth/me/
  // Retrieves current user identity, permissions, and active memberships
  getMe: async (): Promise<{
    user: EduUser
    accessible_tenants: InstitutionTenant[]
    active_tenant: InstitutionTenant
    permissions?: string[]
  }> => {
    const response = await apiClient.get('/auth/me/')
    return response.data
  },

  // POST /api/v1/auth/switch-tenant/
  // Switches active tenant membership context
  switchTenant: async (tenantId: string): Promise<{ success: boolean; active_tenant: InstitutionTenant }> => {
    const response = await apiClient.post('/auth/switch-tenant/', { tenant_id: tenantId })
    return response.data
  },

  // POST /api/v1/auth/register-institution/
  // Onboarding endpoint to create a new institution tenant and primary admin
  registerInstitution: async (data: RegisterInstitutionPayload): Promise<unknown> => {
    const response = await apiClient.post('/auth/register-institution/', data)
    return response.data
  },

  // POST /api/v1/auth/register/send-otp/
  // Public endpoint to dispatch email or phone verification OTP before registration
  sendRegistrationOtp: async (payload: SendRegistrationOtpPayload): Promise<SendRegistrationOtpResponse> => {
    const response = await apiClient.post<SendRegistrationOtpResponse>('/auth/register/send-otp/', payload)
    return response.data
  },

  // POST /api/v1/auth/register/verify-otp/
  // Public endpoint to verify a 6-digit OTP and obtain a single-use verification_token
  verifyRegistrationOtp: async (payload: VerifyRegistrationOtpPayload): Promise<VerifyRegistrationOtpResponse> => {
    const response = await apiClient.post<VerifyRegistrationOtpResponse>('/auth/register/verify-otp/', payload)
    return response.data
  },

  // POST /api/v1/auth/register/
  // Public registration endpoint for new organizations and property managers
  register: async (data: RegisterPayload): Promise<RegisterResponse> => {
    const response = await apiClient.post<RegisterResponse>('/auth/register/', data)
    return response.data
  },

  // POST /api/v1/auth/change-password/
  // Updates password for the authenticated user
  changePassword: async (payload: { old_password: string; new_password: string }): Promise<{ message: string }> => {
    const response = await apiClient.post<{ message: string }>('/auth/change-password/', payload)
    return response.data
  },

  // GET /api/v1/tenants/
  // Lists all institutions accessible to current user
  getTenants: async (): Promise<InstitutionTenant[]> => {
    const response = await apiClient.get<InstitutionTenant[]>('/tenants/')
    return response.data
  },

  // GET /api/v1/tenants/current/
  // Returns detailed configuration, features, and terminology for active tenant
  getCurrentTenant: async (): Promise<InstitutionTenant> => {
    const response = await apiClient.get<InstitutionTenant>('/tenants/current/')
    return response.data
  },

  // GET /api/v1/health/
  // Checks backend database and caching health
  getHealth: async (): Promise<HealthStatusResponse> => {
    const response = await apiClient.get<HealthStatusResponse>('/health/')
    return response.data
  },

  // GET /api/v1/ready/
  // Kubernetes/Docker readiness probe
  getReady: async (): Promise<{ status: string }> => {
    const response = await apiClient.get<{ status: string }>('/ready/')
    return response.data
  },

  // POST /api/v1/auth/password-reset/request/ & /confirm/
  requestPasswordReset: async (email: string): Promise<{ message: string }> => {
    const response = await apiClient.post<{ message: string }>('/auth/password-reset/request/', { email })
    return response.data
  },

  confirmPasswordReset: async (payload: { email: string; otp: string; new_password: string }): Promise<{ message: string }> => {
    const response = await apiClient.post<{ message: string }>('/auth/password-reset/confirm/', payload)
    return response.data
  },

  // Client Organization Administration (scoped to authenticated user's organization on backend)
  getOrganization: async (orgId: string): Promise<any> => {
    const response = await apiClient.get<any>(`/organizations/${orgId}/`)
    return response.data
  },

  updateOrganization: async (orgId: string, payload: Record<string, unknown>): Promise<any> => {
    const response = await apiClient.patch<any>(`/organizations/${orgId}/`, payload)
    return response.data
  },

  // Client Staff & Role Management (IsOrganizationAdmin enforced by backend)
  getUsers: async (params?: { role?: string; search?: string; is_active?: boolean }): Promise<any[]> => {
    const response = await apiClient.get<any>('/auth/users/', { params })
    return Array.isArray(response.data) ? response.data : (response.data?.data || response.data?.results || [])
  },

  createUser: async (payload: {
    email: string
    username?: string
    first_name: string
    last_name: string
    password: string
    role: string
    assigned_properties?: string[]
  }): Promise<any> => {
    const response = await apiClient.post<any>('/auth/users/', payload)
    return response.data
  },

  updateUser: async (userId: string, payload: Record<string, unknown>): Promise<any> => {
    const response = await apiClient.patch<any>(`/auth/users/${userId}/`, payload)
    return response.data
  },

  toggleUserStatus: async (userId: string): Promise<any> => {
    const response = await apiClient.post<any>(`/auth/users/${userId}/toggle-status/`)
    return response.data
  },

  getRoleAssignments: async (): Promise<any[]> => {
    const response = await apiClient.get<any>('/auth/role-assignments/')
    return Array.isArray(response.data) ? response.data : (response.data?.data || response.data?.results || [])
  },

  // CSRF Cookie Initialization (GET /api/v1/auth/csrf/)
  initCsrf: async (): Promise<{ message: string }> => {
    const response = await apiClient.get<{ message: string }>('/auth/csrf/')
    return response.data
  },

  // Effective RBAC & Subscription Entitlements (GET /api/v1/auth/permissions/)
  getPermissions: async (): Promise<{
    roles?: string[]
    permissions?: string[]
    enabled_modules?: string[]
    allowed_routes?: string[]
    resource_matrix?: Record<string, unknown>
  }> => {
    const response = await apiClient.get<any>('/auth/permissions/')
    return response.data
  },

  // Switch active operational property on backend session (POST /api/v1/auth/switch-property/)
  switchProperty: async (propertyId: string): Promise<any> => {
    const response = await apiClient.post<any>('/auth/switch-property/', { property_id: propertyId })
    return response.data
  },

  // Unified OTP endpoints (POST /api/v1/auth/send-otp/ & /auth/verify-otp/)
  sendOtp: async (payload: { target: string; channel: OtpChannel; purpose?: 'register' | 'reset_password' }): Promise<any> => {
    const response = await apiClient.post<any>('/auth/send-otp/', payload)
    return response.data
  },

  verifyOtp: async (payload: { target: string; otp: string; purpose?: 'register' | 'reset_password' }): Promise<any> => {
    const response = await apiClient.post<any>('/auth/verify-otp/', payload)
    return response.data
  },
}
