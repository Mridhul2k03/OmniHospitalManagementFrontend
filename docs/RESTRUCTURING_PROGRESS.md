# OMNI HMOS — Client Application Separation & Restructuring Progress

## Segment Overview

| Segment | Scope | Status | Verification |
| --- | --- | --- | --- |
| **Segment 01** | Project Audit & ILA Platform Admin Separation | **Completed** | Verified (`npm.cmd test`, `tsc --noEmit`, `npm.cmd run build`) |
| **Segment 02** | Client Frontend Architecture & UI Restructuring | **Completed** | Verified (`npm.cmd test`, `tsc --noEmit`, `npm.cmd run build`) |
| **Segment 03** | Client Authentication, Multi-Tenancy & Access Control | **Completed** | Verified (`npm.cmd test`, `tsc --noEmit`, `npm.cmd run build`) |
| **Segment 04** | Client Hospitality Modules & Backend Integration | **Completed** | Verified (`npm.cmd test`, `tsc --noEmit`, `npm.cmd run build`) |
| **Segment 05** | Final Frontend Audit, Optimization & Production Readiness | **Completed** | Verified (`npm.cmd test`, `tsc --noEmit`, `npm.cmd run lint`, `npm.cmd run build`) |

---

## Segment 01 — Platform Separation Summary (2026-12-09)

### Removed Platform-Only Files
- `src/features/superadmin/SuperAdminHub.tsx`
- `src/app/layouts/ILAPlatformLayout.tsx`
- `src/features/auth/ILALoginView.tsx`
- `src/features/auth/AdminLoginView.tsx`
- `src/api/endpoints/superadmin.api.ts`
- `src/auth/guards/AdminRoute.tsx`
- Empty directories `src/features/admin/` and `src/features/superadmin/`

### Removed Platform Routes & References
- Removed `/ila-admin`, `/ila-admin/*`, `/ila-admin/login`, `/auth/admin-login`, `/admin`, `/admin/*`, `/admin-login`, `/admin/login`, `/app/superadmin`.
- Removed `super_admin` / `isSuperAdmin` bypasses, `superAdminApi` exports, `ClientOrganization` / `PlatformUser` platform types, and platform links across `AppRouter.tsx`, `AppShell.tsx`, `Sidebar.tsx`, `Topbar.tsx`, `LandingPage.tsx`, `LoginView.tsx`, `RegisterView.tsx`, `SettingsHub.tsx`, `AuthContext.tsx`, `SubscriptionContext.tsx`, `RequirePlan.tsx`, and `role-guards.test.tsx`.

### Relocated & Scoped Client Modules
- Relocated `HotelSelectionsManager.tsx` to `src/features/settings/components/HotelSelectionsManager.tsx` (preserving client Room Type, Floor, Amenity, and Building management used by `RoomBoardView.tsx` and `SettingsHub.tsx`).
- Scoped `src/features/system/SystemStatusHub.tsx` to client-level endpoint reachability and active session context, removing backend engine/DB/dev-proxy telemetry and guarding `/app/system-status` with `RequireRole`.

---

## Segment 02 — Client Architecture & UI Restructuring Summary (2026-12-09)

### Architecture & Infrastructure Improvements
- **Query Keys:** Extracted canonical `QUERY_KEYS` into `src/api/query-keys/index.ts` (re-exported from `src/api/endpoints/index.ts`).
- **Centralized Navigation:** Added `src/constants/navigation.ts` defining permission-, property-, and subscription-aware navigation across the 10 client groups (`Overview`, `Front Office and PMS`, `Food and Beverage`, `Hotel Operations`, `Inventory and Procurement`, `Finance`, `Revenue and Guest Relations`, `Human Resources`, `Corporate Management`, `Organization Settings`) and `QUICK_JUMP_ROUTES`.
- **Client Dashboard:** Created modular `src/features/dashboard/` (`pages/ClientDashboardPage.tsx`, `components/PropertyMetricsGrid.tsx`, `components/OperationalQueuesSection.tsx`, `hooks/useClientDashboard.ts`, `types/index.ts`, `index.ts`) routed at `/app/dashboard` with real API metrics, loading skeletons, and empty states.
- **Layouts & Error Boundaries:**
  - Updated `src/components/feedback/ErrorBoundary.tsx` to support compact route-level recovery inside layout shells.
  - Updated `src/app/layouts/AppShell.tsx`, `src/app/layouts/KDSLayout.tsx`, `src/app/layouts/ShareholderLayout.tsx`, and `src/app/router/AppRouter.tsx` with route-level error boundaries and consistent `RequireRole` / `RequirePlan` guards.
  - Updated `src/components/navigation/Sidebar.tsx` (responsive mobile drawer + desktop collapse + centralized nav filtering without `setState` in `useEffect`) and `src/components/navigation/Topbar.tsx` (organization info, property switcher, quick-jump search, WebSocket status, subscription badge, notifications, user profile menu with logout).

---

## Verification Results (Post-Segment 02, 2026-12-09)

| Check | Command | Exit Code | Result |
| --- | --- | --- | --- |
| Unit Tests | `npm.cmd test` (`vitest run`) | `0` | **7 test files passed, 17 tests passed** (`folio-calculations.test.ts`, `tenant-isolation.test.ts`, `role-guards.test.tsx`, `shareholder-readonly.test.tsx`, `client-dashboard.test.tsx`, `housekeeping-resilience.test.tsx`, `register-otp.test.tsx`) |
| TypeScript Check | `npx.cmd tsc --noEmit` | `0` | **0 errors** |
| Production Build | `npm.cmd run build` (`tsc -b && vite build`) | `0` | **Passed** (`dist/` built cleanly) |
| ESLint | `npm.cmd run lint` (`eslint .`) | `1` | **114 problems (35 errors, 79 warnings)** — pre-existing hook/empty-block issues in legacy feature hubs and `useWebSocket.ts`; **0 errors** in new/restructured navigation, layout, router, and dashboard modules |

---

## Segment 03 — Client Authentication, Multi-Tenancy & Access Control Summary (2026-12-09)

### Key Architectural & Security Changes
- **Client Authentication & Platform Guardrails (`src/auth/AuthContext.tsx`, `src/features/auth/LoginView.tsx`, `src/api/endpoints/auth.api.ts`, `src/features/settings/SettingsHub.tsx`):**
  - Enforced backend-authoritative `user.role` in `LoginView` and `AuthContext` (removed client-side `Access Role Context` override selector; `switchRole` is a no-op).
  - Blocked platform-only `SUPER_ADMIN` / `is_superuser` accounts during both `login()` and `/auth/me/` session hydration with clear access-denied messaging and storage teardown.
  - Added single-flight `/auth/refresh/` token refresh coordination (`refreshAccessToken()` in `src/api/client/axios.ts`), CSRF cookie/header configuration (`csrftoken` / `X-CSRFToken`), `403` `omni_access_forbidden` event emission, and full session cache/storage cleanup (`queryClient.clear()`, `wsManager.disconnect()`, `omni_session_cleared`) on logout or invalid session.
  - Added authenticated password update flow (`authApi.changePassword` via `POST /api/v1/auth/change-password/`) in `SettingsHub` (`Account Security` tab).
- **Multi-Tenancy & Property Context Isolation (`src/context/TenantContext.tsx`, `src/hooks/useWebSocket.ts`):**
  - Strictly validated `switchTenant()` against `accessibleTenants` and `setActivePropertyById()` against backend-authorized `propertiesList`, preventing arbitrary tenant or property selection.
  - Added monotonic sequence guard (`requestSeqRef`) against stale async property fetches and wired property switch cache cancellation/removal + WebSocket reconnection (`omni_property_changed`). Removed hardcoded fallback property `'prop-001'` in `useHotelWebSocket`.
- **Roles, Permissions & Landing Routes (`src/constants/permissions.ts`, `src/types/index.ts`, `src/constants/navigation.ts`, `src/app/router/AppRouter.tsx`, `src/features/auth/AccessDeniedView.tsx`):**
  - Extended client roles to all 19 supported hospitality roles (`security_staff`, `transport_dispatcher`, `driver`, `transport_vendor`, plus legacy aliases) and centralized permission evaluation (`evaluatePermission`, `getEffectivePermissions`, preferring backend `permissions` with documented fallback role defaults).
  - Implemented plan-aware `getDefaultRouteForRole()` used in `LoginView` and `AccessDeniedView`, and mirrored department `RequireRole` guards across protected routes in `AppRouter.tsx`.
- **Subscription Normalization (`src/context/SubscriptionContext.tsx`, `src/components/subscription/SubscriptionUpgradeModal.tsx`):**
  - Defaulted unconfigured tenants to least-privilege `starter` (instead of `enterprise`), normalized `STARTER`/`PROFESSIONAL`/`ENTERPRISE` tiers, surfaced real `subscriptionStatus` and `enabledModules`, gated plan changes via `canManageSubscription`, and reported `/organizations/switch-plan/` errors without persisting failed overrides locally.
- **Documentation & Regression Tests:**
  - Added `docs/AUTH_AND_PERMISSIONS.md`.
  - Added `src/test/auth-session.test.tsx`, `src/test/tenant-context.test.tsx`, and expanded `src/test/role-guards.test.tsx`.

---

## Verification Results (Post-Segment 03, 2026-12-09)

| Check | Command | Exit Code | Result |
| --- | --- | --- | --- |
| Unit Tests | `npm.cmd test` (`vitest run`) | `0` | **9 test files passed, 27 tests passed** (`auth-session.test.tsx`, `role-guards.test.tsx`, `tenant-context.test.tsx`, `shareholder-readonly.test.tsx`, `housekeeping-resilience.test.tsx`, `client-dashboard.test.tsx`, `register-otp.test.tsx`, `folio-calculations.test.ts`, `tenant-isolation.test.ts`) |
| TypeScript Check | `npx.cmd tsc --noEmit` | `0` | **0 errors** |
| Production Build | `npm.cmd run build` (`tsc -b && vite build`) | `0` | **Passed** (`2651 modules transformed`, `dist/` built cleanly) |
| ESLint | `npm.cmd run lint` (`eslint .`) | `1` | **110 problems (31 errors, 79 warnings)** — pre-existing issues in legacy feature hubs (`SettingsHub.tsx` pre-existing `setIsLoading(true)` etc.); **0 errors** across new/updated Segment 03 modules (`permissions.ts`, `axios.ts`, `auth.api.ts`, `AuthContext.tsx`, `TenantContext.tsx`, `SubscriptionContext.tsx`, `LoginView.tsx`, `AccessDeniedView.tsx`, `AppRouter.tsx`, `useWebSocket.ts`, and test files) |

---

## Segment 04 — Client Hospitality Modules & Backend Integration Summary (2026-12-09)

### Key Architectural, API & Module Changes
- **Backend Audit & Documentation:**
  - Inspected live Django OpenAPI schema (`schema.yml`), `api/v1/urls.py`, app URL configs (`apps/*/urls.py`), billing serializers, and `HMOSGatewayConsumer`.
  - Created `docs/MODULE_INTEGRATION_MATRIX.md` and `docs/BACKEND_INTEGRATION_GAPS.md`.
- **Server State, Monetary Precision & WebSocket Recovery (`src/utils/money.ts`, `src/api/query-keys/index.ts`, `src/api/client/websocket.ts`, `src/hooks/useWebSocket.ts`):**
  - Added exact integer-cent arithmetic (`toCents`, `fromCents`, `sumCents`, `subtractMoney`, `addMoney`, `formatMoney`) and `createIdempotencyKey()`.
  - Expanded canonical property/organization-scoped `QUERY_KEYS` covering all hospitality modules.
  - Upgraded `wsManager` and `useHotelWebSocket` for single-socket `Sec-WebSocket-Protocol` bearer + cookie auth, exponential backoff + jitter reconnect, `ping` heartbeat, `ack` + `replay` missed-event recovery, duplicate `eventId` deduplication, and targeted TanStack Query invalidation.
- **API Contract Corrections & Extensions (`src/api/endpoints/`):**
  - Fixed `loyaltyApi.respondToReview` to call `POST /loyalty/${reviewId}/respond/`.
  - Removed unsafe `0.9`/`0.1` float math in `foliosApi.ts`; added `Idempotency-Key` headers, `getChargeEvents()`, `postAdjustment()`, `generateInvoice()`, `getPayments()`, `splitPayment()`, and `refundPayment()`.
  - Added `/availability/search/`, `/reservations/{id}/modify/`, `/rooms/rate-plans/`, `/rooms/rates/`, `/pricing/effective-rates/`, `/dining/orders/{id}/bill/`, `/kot/stations/`, `/kot/kds/`, `/kot/events/`, `/inventory/po/{id}/receive/`, `/inventory/stock/{id}/consume/`, `/inventory/movements/`, `/events/venues/{id}/availability/`, `/organizations/{id}/`, and `/auth/users/` client administration APIs.
- **Refactored Client Modules:**
  - **PMS (`FrontDeskHub`, `ReservationsHub`):** Migrated onto TanStack Query, live availability search, reservation modification & cancellation, `targetRoomId` UUID transfer fix, and removed premature optimistic success toasts.
  - **Billing (`FoliosHub`, `FinanceHub`):** Added split payments, adjustments, invoice generation, folio closure, charge events, payment refunds, exact cents, and duplicate-submit protection.
  - **F&B / Ops (`RestaurantPOS`, `KitchenDisplaySystem`, `InventoryHub`, `ChannelsHub`, `EventsHub`, `HousekeepingHub`, `MaintenanceHub`, `TransportHub`, `SecurityGateHub`, `CloakroomHub`):** Fixed `RestaurantPOS` terminal billing, wired real `RoomType` selection in `ChannelsHub`, added PO receiving in `InventoryHub`, removed all hardcoded `'prop-001'` defaults, and disabled unavailable `POST /events/{id}/send-invoice/` with explicit gap messaging.
  - **Executive, Revenue & Settings (`ExecutiveDashboard`, `DynamicPricingHub`, `LoyaltyHub`, `SettingsHub`):** Added period filtering to `ExecutiveDashboard`, removed client-side surge math in `DynamicPricingHub` (+ added Rate Plans tab), connected `LoyaltyHub` members/reviews via TanStack Query, and added **Organization Profile**, **Staff & Roles**, and **Notification Preferences (Backend Pending)** card in `SettingsHub`.
- **Regression Tests:** Added `src/test/backend-integration.test.tsx`.

---

## Verification Results (Post-Segment 04, 2026-12-09)

| Check | Command | Exit Code | Result |
| --- | --- | --- | --- |
| Unit Tests | `npm.cmd test` (`vitest run`) | `0` | **10 test files passed, 33 tests passed** (`auth-session.test.tsx`, `tenant-context.test.tsx`, `backend-integration.test.tsx`, `role-guards.test.tsx`, `shareholder-readonly.test.tsx`, `housekeeping-resilience.test.tsx`, `client-dashboard.test.tsx`, `register-otp.test.tsx`, `folio-calculations.test.ts`, `tenant-isolation.test.ts`) |
| TypeScript Check | `npx.cmd tsc --noEmit` | `0` | **0 errors** |
| Production Build | `npm.cmd run build` (`tsc -b && vite build`) | `0` | **Passed** (`2652 modules transformed`, `dist/` built cleanly) |
| ESLint | `npm.cmd run lint` (`eslint .`) | `1` | **93 problems (22 errors, 71 warnings)** across untouched legacy feature hubs (down from 110 prior to Segment 04) |

---

## Segment 05 — Final Audit, Optimization & Production Readiness Summary (2026-12-09)

### Key Audits & Hardening Completed
- **Platform Admin Removal Verification:** Audited source tree and compiled production `dist/assets/*.js` (`0` matches for `SuperAdminHub`, `ILAPlatformLayout`, `ILALoginView`, `AdminLoginView`, `/ila-admin`, or devtunnel URLs).
- **Code Quality:** Resolved all remaining ESLint errors across legacy components (`kot.api.ts`, `LandingPage.tsx`, `KitchenDisplaySystem.tsx`, `HousekeepingHub.tsx`, `InventoryHub.tsx`, `RoomBoardView.tsx`, `RestaurantPOS.tsx`, `ChannelsHub.tsx`, `EventsHub.tsx`, `CloakroomHub.tsx`, `SecurityGateHub.tsx`, `SpaHub.tsx`, `SystemStatusHub.tsx`, `HotelSelectionsManager.tsx`), achieving **0 ESLint errors** repository-wide (down from 133 baseline problems).
- **Production Config & Performance Optimization:** Removed temporary devtunnel default in `vite.config.ts`, added Rollup `manualChunks` (`vendor-react`, `vendor-query`, `vendor-charts`), and added missing [nginx.conf](../nginx.conf) required by [Dockerfile](../Dockerfile).
- **Security & Route Tests:** Added `src/test/production-security.test.tsx` verifying legacy platform-route redirects, `RequirePlan` gating, public `/auth/register*` header stripping, and relative `/api/v1` config.
- **Final Documentation Set:** Updated `README.md` and generated `docs/FRONTEND_ARCHITECTURE.md`, `docs/CLIENT_MODULES.md`, `docs/ROUTE_MAP.md`, `docs/ROLE_PERMISSION_MATRIX.md`, `docs/API_INTEGRATION_MATRIX.md`, `docs/PRODUCTION_DEPLOYMENT.md`, `docs/TEST_REPORT.md`, and `docs/FINAL_IMPLEMENTATION_REPORT.md`.

---

## Verification Results (Post-Segment 05 Final, 2026-12-09)

| Check | Command | Exit Code | Result |
| --- | --- | --- | --- |
| Unit & Integration Tests | `npm.cmd test` (`vitest run`) | `0` | **11 test files passed, 37 tests passed** (0 failed, 0 skipped) |
| TypeScript Check | `npx.cmd tsc --noEmit` | `0` | **0 errors** |
| ESLint | `npm.cmd run lint` (`eslint .`) | `0` | **0 errors**, 41 minor warnings (down from 133 baseline problems) |
| Production Build | `npm.cmd run build` (`tsc -b && vite build`) | `0` | **Passed** (`2652 modules transformed`, `dist/` built in 1.13s cleanly) |
| Bundle Platform Check | `Select-String` on `dist/assets/*.js` | `0` | **0 matches** for removed platform admin modules or routes |
