/**
 * Extracts a clean, user-facing error message from the backend standard error envelope,
 * DRF validation field maps, or Axios error objects.
 */
export function extractApiErrorMessage(err: unknown, fallback = 'Request failed.'): string {
  if (!err || typeof err !== 'object') {
    return typeof err === 'string' && err.trim() ? err : fallback
  }

  const e = err as {
    error?: { message?: string; details?: Record<string, unknown> } | string
    details?: Record<string, unknown>
    detail?: string
    message?: string
    response?: {
      data?: {
        error?: { message?: string; details?: Record<string, unknown> } | string
        details?: Record<string, unknown>
        detail?: string
        message?: string
      }
    }
  }

  const envelopeErr =
    typeof e.error === 'object' && e.error !== null
      ? e.error
      : typeof e.response?.data?.error === 'object' && e.response.data.error !== null
      ? e.response.data.error
      : null

  const details = envelopeErr?.details || e.details || e.response?.data?.details
  if (details && typeof details === 'object') {
    const propErr = details.property
    if (Array.isArray(propErr) && typeof propErr[0] === 'string' && propErr[0].trim()) {
      return envelopeErr?.message?.trim() || propErr[0]
    }
    if (typeof propErr === 'string' && propErr.trim()) {
      return envelopeErr?.message?.trim() || propErr
    }
  }

  if (envelopeErr?.message && envelopeErr.message.trim()) {
    return envelopeErr.message
  }
  if (typeof e.error === 'string' && e.error.trim()) {
    return e.error
  }
  if (typeof e.response?.data?.error === 'string' && e.response.data.error.trim()) {
    return e.response.data.error
  }
  if (e.response?.data?.detail && e.response.data.detail.trim()) {
    return e.response.data.detail
  }
  if (e.response?.data?.message && e.response.data.message.trim()) {
    return e.response.data.message
  }
  if (e.detail && e.detail.trim()) {
    return e.detail
  }

  if (details && typeof details === 'object') {
    for (const val of Object.values(details)) {
      if (Array.isArray(val) && typeof val[0] === 'string' && val[0].trim()) {
        return val[0]
      }
      if (typeof val === 'string' && val.trim()) {
        return val
      }
    }
  }

  if (e.message && e.message.trim() && !e.message.startsWith('Request failed with status code')) {
    return e.message
  }

  return fallback
}
