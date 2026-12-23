# Client Authentication, Multi-Tenancy, and Access Control Architecture

## 1. Authentication Flows

### Endpoints (`/api/v1` via Axios `withCredentials: true`)
- `POST /api/v1/auth/login/` — Client credential sign-in (`LoginView`). Ignores client-side role overrides and uses the authoritative backend `user.role`. Rejects platform-only accounts (`SUPER_ADMIN` or `is_superuser` without client role) immediately.
- `POST /api/v1/auth/register/send-otp/` — Public (`AllowAny`) email or phone OTP dispatch with masked `target` and `resend_after_seconds` cooldown.
- `POST /api/v1/auth/register/verify-otp/` — Public 6-digit OTP verification returning a single-use `verification_token` (`expires_in_seconds: 900`).
- `POST /api/v1/auth/register/` — Public organization/client registration with single-use `verification_token` (or inline OTP), issuing HttpOnly cookies (`access_token`, `refresh_token`) and Bearer fallback tokens (`access`, `refresh`).
- `GET /api/v1/auth/me/` — Session hydration on app mount. Returns `user`, `active_tenant`, `accessible_tenants`, and optional `permissions`.
- `POST /api/v1/auth/refresh/` — Token refresh (`Cookie` + optional `{ refresh }` payload) coordinated via a single-flight lock (`refreshAccessToken()` in `src/api/client/axios.ts`) so concurrent `401` responses trigger at most one refresh request and never loop on `/auth/login/`, `/auth/refresh/`, or `/auth/register*`.
- `POST /api/v1/auth/logout/` — Terminates session on backend and clears all `omni_*` / `hms_*` localStorage keys, WebSocket connections, and TanStack Query cache (`queryClient.clear()`), dispatching `omni_session_cleared`.
- `POST /api/v1/auth/switch-tenant/` — Switches organization context strictly among `accessibleTenants` returned by the backend.
- `POST /api/v1/auth/change-password/` — Authenticated password update UI inside `SettingsHub` (`Account Security` tab). *(Note: Backend API specification does not expose a client self-service forgot-password/reset endpoint outside authenticated `change-password`.)*

### Token, Cookie, and CSRF Handling
- Axios configures `withCredentials: true`, `xsrfCookieName: 'csrftoken'`, and `xsrfHeaderName: 'X-CSRFToken'`.
- Public registration routes (`/auth/register*`) omit `Authorization` and `X-Tenant-ID` headers.
- Authenticated client routes attach `X-Tenant-ID`, `X-Organization-ID`, `X-Property-ID`, `X-Request-ID`, and optional `Authorization: Bearer <token>`.
- Passwords, OTP codes, and JWT tokens are never logged to the browser console.

---

## 2. Organization & Property Context Isolation

- **Organization (`activeTenant` / `activeOrg`)**: Derived from `/auth/me/`, `/auth/login/`, and `/auth/register/`. `AuthContext.switchTenant()` rejects any tenant ID not found in `accessibleTenants`.
- **Property (`activeProperty` / `propertiesList`)**: `TenantContext` fetches authorized properties via `propertiesApi.getProperties()`, guards async hydration against stale responses with a monotonic sequence counter (`requestSeqRef`), and refuses `setActivePropertyById()` calls for property IDs outside `propertiesList`.
- **Cache & Realtime Reset on Context Change**: Switching organization or property cancels in-flight queries (`queryClient.cancelQueries()`), removes/invalidates property-scoped queries, clears non-auth feature queries, and triggers authorized WebSocket reconnection (`omni_property_changed` in `useHotelWebSocket`).
- **Session Teardown**: Logout or `401`/`403` during `/auth/me/` clears all localStorage context keys, disconnects `wsManager`, resets `TenantContext` state to empty defaults, and clears `queryClient`.

---

## 3. Client Roles, Permission Matrix & Default Landing Routes

### Supported Client Roles (19 Roles + Legacy Aliases)
`org_admin`, `ceo`, `president`, `vice_president`, `operations_director`, `property_manager`, `front_desk`, `housekeeping`, `restaurant_pos`, `chef_kitchen`, `maintenance`, `accountant`, `hr`, `security_staff` (alias `security_gate`), `transport_dispatcher`, `driver`, `transport_vendor` (alias `transport`), `shareholder`, `guest`.

Platform-only `super_admin` is explicitly blocked from authenticating into the Client Frontend.

### Effective Permission Evaluation (`src/constants/permissions.ts`)
1. When `/auth/login/`, `/auth/register/`, or `/auth/me/` returns non-empty `permissions[]`, `getEffectivePermissions()` uses the backend-supplied list directly (`'*'` or explicit `module:action` permissions).
2. **Backend Contract Note:** Because Django `/auth/me/` may omit a full granular `permissions` array on some accounts, `ROLE_DEFAULT_PERMISSIONS` provides a verified read/write client fallback matrix mapped strictly by client role:
   - **Leadership (`org_admin`, `ceo`, `president`, `vice_president`, `operations_director`, `property_manager`)**: Organization/property settings (`property:manage`, `settings:manage`), room management (`room:create`, `rooms:manage`), financial reports (`reports:view`, `reports:export`), and subscription management (`subscription:manage` restricted to `org_admin`, `ceo`, `president`).
   - **Department Operations**: Scoped strictly to each department (`front_desk` -> `frontoffice:view`, `reservations:manage`, `folios:manage`; `housekeeping` -> `housekeeping:manage`; `restaurant_pos` -> `dining:manage`; `chef_kitchen` -> `kds:manage`; `maintenance` -> `maintenance:manage`; `accountant` -> `finance:manage`, `folios:manage`, `reports:export`; `hr` -> `hr:manage`; `security_staff`/`security_gate` -> `security:manage`, `cloakroom:manage`; `transport_dispatcher` -> `transport:manage`; `driver`/`transport_vendor` -> `transport:view`).
   - **Read-Only Portals**: `shareholder` -> `view_financial_reports`, `view_dividends`, `download_audited_statements`; `guest` -> `checkin:self`, `dining:view`, `spa:view`, `loyalty:view`.

### Role-Based Landing Destinations (`getDefaultRouteForRole`)
Validated against active subscription tier (`isFeatureAllowed`) before navigating:
- `org_admin`, `ceo`, `president`, `vice_president`, `operations_director`, `property_manager` → `/app/dashboard`
- `front_desk` → `/app/frontdesk`
- `housekeeping` → `/app/housekeeping`
- `maintenance` → `/app/maintenance`
- `restaurant_pos` → `/app/pos` (falls back to `/app/dashboard` if plan `< professional`)
- `chef_kitchen` → `/app/kds` (falls back to `/app/dashboard` if plan `< professional`)
- `accountant` → `/app/finance` on `professional+`, `/app/folios` on `starter`
- `hr` → `/app/hr` on `professional+`, `/app/dashboard` on `starter`
- `security_staff` / `security_gate` → `/app/security` (or `/app/dashboard`)
- `transport_dispatcher` / `driver` / `transport_vendor` / `transport` → `/app/transport` (or `/app/dashboard`)
- `shareholder` → `/app/shareholder` on `enterprise`, `/app/dashboard` otherwise
- `guest` → `/app/checkin`

---

## 4. Subscription Entitlements & Plan Switching

- Supports `STARTER`, `PROFESSIONAL`, and `ENTERPRISE`, normalized case-insensitively (`normalizeSubscriptionTier` in `src/context/SubscriptionContext.tsx`).
- Defaults unauthenticated or unconfigured tenants to least-privilege `starter` (never auto-unlocking `enterprise`).
- Displays real `subscriptionStatus` and `enabledModules` from `activeTenant` when provided by the backend, without fabricating billing cycle dates, usage limits, or payment gateway screens.
- Plan changes via `/organizations/switch-plan/` are gated by `canManageSubscription` (`org_admin`, `ceo`, `president`, or `subscription:manage` permission) and surface backend errors instead of persisting unverified client-only overrides.
