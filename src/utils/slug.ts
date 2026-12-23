export interface SlugOptions {
  uppercase?: boolean
  preserveCase?: boolean
  maxLength?: number
}

/**
 * Generates a backend-safe slug from a human-readable name.
 */
export function generateSlug(source: string, options: SlugOptions = {}): string {
  const { uppercase = false, preserveCase = false, maxLength = 64 } = options
  let slug = source
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/(^-|-$)/g, '')

  if (!preserveCase) {
    slug = uppercase ? slug.toUpperCase() : slug.toLowerCase()
  }

  if (maxLength > 0 && slug.length > maxLength) {
    slug = slug.slice(0, maxLength).replace(/-+$/g, '')
  }

  return slug
}

/**
 * Sanitizes a user-edited slug in real time while preserving in-progress typing (such as a trailing hyphen).
 */
export function sanitizeSlugInput(value: string, options: SlugOptions = {}): string {
  const { uppercase = false, preserveCase = false, maxLength = 64 } = options
  let sanitized = value
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+/g, '')

  if (!preserveCase) {
    sanitized = uppercase ? sanitized.toUpperCase() : sanitized.toLowerCase()
  }

  if (maxLength > 0 && sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength)
  }

  return sanitized
}
