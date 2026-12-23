import { AuthenticatedUser, SubscriptionTier, UserRole } from '@/types'

const CLIENT_ROLE_SET = new Set<string>([
  'org_admin',
  'ceo',
  'president',
  'vice_president',
  'operations_director',
  'property_manager',
  'front_desk',
  'housekeeping',
  'restaurant_pos',
  'chef_kitchen',
  'maintenance',
  'accountant',
  'hr',
  'security_staff',
  'security_gate',
  'transport_dispatcher',
  'driver',
  'transport_vendor',
  'transport',
  'shareholder',
  'guest',
])

export function isPlatformOnlyRole(rawRole?: string | null, isSuperuser?: boolean): boolean {
  const normalized = (rawRole || '').trim().toLowerCase()
  if (normalized === 'super_admin') return true
  if (isSuperuser && !normalized) return true
  return false
}

export function normalizeRole(rawRole?: string | null): UserRole {
  const normalized = (rawRole || 'guest').trim().toLowerCase()
  if (CLIENT_ROLE_SET.has(normalized)) {
    return normalized as UserRole
  }
  return 'guest'
}

/**
 * Fallback role permission map used ONLY when the backend does not return an explicit
 * `permissions` array on `/auth/login/` or `/auth/me/`.
 * The Django REST Framework backend remains the authoritative permission boundary.
 */
export const ROLE_DEFAULT_PERMISSIONS: Record<UserRole, string[]> = {
  org_admin: [
    'dashboard:view',
    'organization:manage',
    'property:manage',
    'rooms:manage',
    'room:create',
    'frontoffice:view',
    'reservations:manage',
    'folios:manage',
    'finance:manage',
    'dining:manage',
    'kds:manage',
    'housekeeping:manage',
    'maintenance:manage',
    'inventory:manage',
    'events:manage',
    'spa:manage',
    'security:manage',
    'transport:manage',
    'pricing:manage',
    'channels:manage',
    'hr:manage',
    'loyalty:manage',
    'reports:view',
    'reports:export',
    'subscription:manage',
    'settings:manage',
  ],
  ceo: ['dashboard:view', 'property:manage', 'reports:view', 'reports:export', 'finance:view', 'subscription:manage', 'settings:manage'],
  president: ['dashboard:view', 'property:manage', 'reports:view', 'reports:export', 'finance:view', 'subscription:manage', 'settings:manage'],
  vice_president: ['dashboard:view', 'property:manage', 'reports:view', 'reports:export', 'finance:view', 'settings:manage'],
  operations_director: ['dashboard:view', 'property:manage', 'rooms:manage', 'room:create', 'frontoffice:view', 'reports:view', 'settings:manage'],
  property_manager: [
    'dashboard:view',
    'property:manage',
    'rooms:manage',
    'room:create',
    'frontoffice:view',
    'reservations:manage',
    'folios:manage',
    'housekeeping:manage',
    'maintenance:manage',
    'pricing:manage',
    'channels:manage',
    'settings:manage',
  ],
  front_desk: ['dashboard:view', 'frontoffice:view', 'reservations:manage', 'rooms:view', 'folios:manage', 'cloakroom:manage'],
  housekeeping: ['dashboard:view', 'housekeeping:manage', 'rooms:view'],
  restaurant_pos: ['dashboard:view', 'dining:manage', 'kds:view'],
  chef_kitchen: ['dashboard:view', 'kds:manage'],
  maintenance: ['dashboard:view', 'maintenance:manage', 'rooms:view'],
  accountant: ['dashboard:view', 'folios:manage', 'finance:manage', 'inventory:view', 'reports:view', 'reports:export'],
  hr: ['dashboard:view', 'hr:manage', 'loyalty:view'],
  security_staff: ['dashboard:view', 'security:manage', 'cloakroom:manage'],
  security_gate: ['dashboard:view', 'security:manage', 'cloakroom:manage'],
  transport_dispatcher: ['dashboard:view', 'transport:manage'],
  driver: ['dashboard:view', 'transport:view'],
  transport_vendor: ['dashboard:view', 'transport:view'],
  transport: ['dashboard:view', 'transport:manage'],
  shareholder: ['view_financial_reports', 'view_dividends', 'download_audited_statements'],
  guest: ['checkin:self', 'dining:view', 'spa:view', 'loyalty:view'],
}

export function getEffectivePermissions(user: AuthenticatedUser | null): string[] {
  if (!user) return []
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions
  }
  return ROLE_DEFAULT_PERMISSIONS[normalizeRole(user.role)] || []
}

export function evaluatePermission(user: AuthenticatedUser | null, permission: string): boolean {
  if (!user) return false
  const perms = getEffectivePermissions(user)
  if (perms.includes('*')) return true
  return perms.includes(permission)
}

/**
 * Resolves the authorized default landing route for each client role,
 * validated against subscription entitlements so a user is never sent to a locked route.
 */
export function getDefaultRouteForRole(
  rawRole?: string | null,
  isFeatureAllowed: (minPlan?: SubscriptionTier) => boolean = () => true
): string {
  const role = normalizeRole(rawRole)

  switch (role) {
    case 'org_admin':
    case 'ceo':
    case 'president':
    case 'vice_president':
    case 'operations_director':
    case 'property_manager':
      return '/app/dashboard'
    case 'front_desk':
      return '/app/frontdesk'
    case 'housekeeping':
      return '/app/housekeeping'
    case 'maintenance':
      return '/app/maintenance'
    case 'restaurant_pos':
      return isFeatureAllowed('professional') ? '/app/pos' : '/app/dashboard'
    case 'chef_kitchen':
      return isFeatureAllowed('professional') ? '/app/kds' : '/app/dashboard'
    case 'accountant':
      return isFeatureAllowed('professional') ? '/app/finance' : '/app/folios'
    case 'hr':
      return isFeatureAllowed('professional') ? '/app/hr' : '/app/dashboard'
    case 'security_staff':
    case 'security_gate':
      return isFeatureAllowed('professional') ? '/app/security' : '/app/dashboard'
    case 'transport_dispatcher':
    case 'driver':
    case 'transport_vendor':
    case 'transport':
      return isFeatureAllowed('professional') ? '/app/transport' : '/app/dashboard'
    case 'shareholder':
      return isFeatureAllowed('enterprise') ? '/app/shareholder' : '/app/dashboard'
    case 'guest':
      return '/app/checkin'
    default:
      return '/app/dashboard'
  }
}
