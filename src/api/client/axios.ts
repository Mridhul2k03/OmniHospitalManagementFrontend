import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { ENV } from '@/app/config/env'

export interface ApiErrorResponse {
  message: string
  code?: string
  errors?: Record<string, string[]> | unknown
  error?: {
    code?: string
    message?: string
    details?: unknown
  }
  status: number
  meta?: Record<string, unknown>
}

// Generate unique Request ID for audit and distributed tracing
const generateRequestId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `req-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

const readCookie = (name: string): string | null => {
  if (typeof document === 'undefined' || !document.cookie) return null
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`))
  return match ? decodeURIComponent(match[2]) : null
}

export const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  withCredentials: true, // Crucial for sending & receiving HttpOnly cookies (access_token, refresh_token)
  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
})

// Single-flight refresh lock to prevent duplicate refresh requests and infinite loops
let activeRefreshPromise: Promise<string | null> | null = null

const clearClientAuthStorage = (): void => {
  localStorage.removeItem('omni_access_token')
  localStorage.removeItem('omni_refresh_token')
  localStorage.removeItem('hms_access_token')
  localStorage.removeItem('hms_refresh_token')
  localStorage.removeItem('omni_auth_user')
  localStorage.removeItem('hms_auth_user')
  localStorage.removeItem('omni_active_property_id')
  localStorage.removeItem('hms_active_property_id')
}

export const refreshAccessToken = async (): Promise<string | null> => {
  if (!activeRefreshPromise) {
    activeRefreshPromise = (async () => {
      const refreshToken = localStorage.getItem('omni_refresh_token') || localStorage.getItem('hms_refresh_token')
      const payload = refreshToken ? { refresh: refreshToken } : {}
      const refreshRes = await axios.post(`${ENV.API_BASE_URL}/auth/refresh/`, payload, {
        withCredentials: true,
        xsrfCookieName: 'csrftoken',
        xsrfHeaderName: 'X-CSRFToken',
      })
      const newAccessToken = (refreshRes.data?.data?.access || refreshRes.data?.access || null) as string | null
      if (newAccessToken) {
        localStorage.setItem('omni_access_token', newAccessToken)
        localStorage.setItem('hms_access_token', newAccessToken)
      }
      return newAccessToken
    })().finally(() => {
      activeRefreshPromise = null
    })
  }
  return activeRefreshPromise
}

// Request Interceptor: Attach Tenant Scope, Request Tracing, and Bearer fallback
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (!config.headers) return config

    const isPublicRegistrationEndpoint = Boolean(config.url?.startsWith('/auth/register'))

    // Multi-Tenancy: Attach X-Tenant-ID header (skip on public registration/OTP endpoints)
    if (!isPublicRegistrationEndpoint) {
      const activeTenantId = localStorage.getItem('omni_active_tenant_id')
      const activeTenantSlug = localStorage.getItem('omni_active_tenant_slug')
      const tenantId = activeTenantId || activeTenantSlug || import.meta.env.VITE_DEFAULT_TENANT_ID

      if (tenantId) {
        config.headers['X-Tenant-ID'] = tenantId
      }
    }

    // Distributed Audit Tracing: Attach X-Request-ID and X-Correlation-ID
    const correlationId = generateRequestId()
    config.headers['X-Request-ID'] = correlationId
    if (!config.headers['X-Correlation-ID']) {
      config.headers['X-Correlation-ID'] = correlationId
    }

    // Ensure X-CSRFToken header on unsafe cookie-authenticated HTTP methods
    const method = (config.method || 'GET').toUpperCase()
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrfToken = readCookie('csrftoken')
      if (csrfToken && !config.headers['X-CSRFToken']) {
        config.headers['X-CSRFToken'] = csrfToken
      }
    }

    // Dual-Mode Auth: Attach Bearer JWT token if available in storage (skip on public registration/OTP endpoints)
    if (!isPublicRegistrationEndpoint) {
      const token = localStorage.getItem('omni_access_token') || localStorage.getItem('hms_access_token')
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    }

    // Organization & Property Context Headers
    const activeOrgId = localStorage.getItem('hms_active_org_id')
    const activePropertyId =
      localStorage.getItem('omni_active_property_id') || localStorage.getItem('hms_active_property_id')
    if (activeOrgId) {
      config.headers['X-Organization-ID'] = activeOrgId
    }
    if (activePropertyId) {
      config.headers['X-Property-ID'] = activePropertyId
    }

    return config
  },
  (error) => Promise.reject(error)
)

// Response Interceptor: Normalized DRF Envelope Handling & Cookie-Based Token Refresh
apiClient.interceptors.response.use(
  (response) => {
    // Binary file downloads (PDF, CSV) bypass envelope unpacking
    if (response.config.responseType === 'blob') {
      return response
    }

    // If backend returns the standard envelope { success: true, data: ..., meta: ... },
    // unpack data to response.data and attach metadata
    if (response.data && typeof response.data === 'object' && response.data.success === true && 'data' in response.data) {
      const originalMeta = response.data.meta
      const unpackedData = response.data.data
      
      // Preserve meta on response object and on array/object if extensible
      response.data = unpackedData
      if (response.data && typeof response.data === 'object') {
        try {
          Object.defineProperty(response.data, '_meta', {
            value: originalMeta,
            enumerable: false,
            writable: true,
            configurable: true,
          })
        } catch {
          // Ignore if data is frozen
        }
      }
    }
    return response
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined

    // Handle 401 Unauthorized Session Expiry & Attempt Single-Flight Cookie/Token Refresh
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      const requestUrl = originalRequest.url || ''
      const isAuthEndpoint =
        requestUrl.includes('/auth/login/') ||
        requestUrl.includes('/auth/refresh/') ||
        requestUrl.startsWith('/auth/register')

      if (!isAuthEndpoint) {
        originalRequest._retry = true
        try {
          const newAccessToken = await refreshAccessToken()
          if (newAccessToken && originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
          }
          return apiClient(originalRequest)
        } catch {
          clearClientAuthStorage()
          window.dispatchEvent(new Event('omni_session_expired'))
          window.dispatchEvent(new Event('hms_session_expired'))
        }
      }
    }

    if (error.response?.status === 403) {
      window.dispatchEvent(new CustomEvent('omni_access_forbidden', { detail: error.response?.data }))
    }

    // Normalize standard error response
    // DRF Envelope: { success: false, error: { code, message, details }, meta: { request_id } }
    const resData = error.response?.data as Record<string, unknown> | undefined
    const errorObj = resData?.error as Record<string, unknown> | undefined

    const normalizedError: ApiErrorResponse = {
      status: error.response?.status || 500,
      code: (errorObj?.code as string) || (resData?.code as string) || (resData?.detail as string) || 'API_ERROR',
      message:
        (errorObj?.message as string) ||
        (resData?.detail as string) ||
        (resData?.message as string) ||
        error.message ||
        'An unexpected server error occurred.',
      errors: (errorObj?.details as Record<string, string[]>) || (resData?.errors as Record<string, string[]>) || null,
      error: errorObj
        ? {
            code: errorObj.code as string | undefined,
            message: errorObj.message as string | undefined,
            details: errorObj.details,
          }
        : undefined,
      meta: (resData?.meta as Record<string, unknown>) || undefined,
    }

    return Promise.reject(normalizedError)
  }
)

/**
 * Tenant Context Management Helpers (Recipe D from Multi-Tenant SaaS Blueprint)
 */
export const getActiveTenantId = (): string | null => {
  return localStorage.getItem('omni_active_tenant_id') || localStorage.getItem('omni_active_tenant_slug')
}

export const setActiveTenantId = (tenantId: string, slug?: string): void => {
  localStorage.setItem('omni_active_tenant_id', tenantId)
  if (slug) {
    localStorage.setItem('omni_active_tenant_slug', slug)
  }
}

export const clearActiveTenantId = (): void => {
  localStorage.removeItem('omni_active_tenant_id')
  localStorage.removeItem('omni_active_tenant_slug')
}

// Attach helper methods directly to apiClient for Recipe D ergonomics
Object.assign(apiClient, {
  getActiveTenantId,
  setActiveTenantId,
  clearActiveTenantId,
})


