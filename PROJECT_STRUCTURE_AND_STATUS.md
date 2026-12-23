# OmniHospitalManagementFrontend (HMOS) — Project Structure & Status

**Generated:** 2026-12-09  
**Workspace:** `d:\ILA SAAS\OmniHospitalManagement\OmniHospitalManagementFronted`  
**Package:** `omnihospitalmanagementfronted` (`package.json`)

---

## 1. Technology Stack & Tooling

| Layer | Technology / Version (from `package.json`) |
| --- | --- |
| Framework | React `^19.2.8` + React DOM `^19.2.8` |
| Language | TypeScript `~6.0.2` |
| Bundler | Vite `^8.3.0` (`@vitejs/plugin-react` `^6.1.1`) |
| Styling & UI | Tailwind CSS `^4.3.3` (`@tailwindcss/vite`), `@base-ui/react`, `class-variance-authority`, `lucide-react`, `recharts`, `shadcn` |
| Routing | `react-router-dom` `^7.18.4` (code-split via `React.lazy` & `Suspense`) |
| Data & State | `@tanstack/react-query` `^5.103.1`, `zustand` `^5.0.15`, `axios` `^1.20.0`, React Contexts |
| Testing | Vitest `^4.1.11`, `@testing-library/react` `^16.3.3`, `@testing-library/jest-dom` `^7.0.1`, `jsdom` `^29.1.1` |
| Linting | ESLint `^10.10.0`, `typescript-eslint` `^8.69.0`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` |

### Environment & Dev Proxy (`.env` & `vite.config.ts`)
- `VITE_API_BASE_URL=/api/v1`
- `VITE_BACKEND_URL=http://127.0.0.1:8001`
- `VITE_WS_TARGET=http://127.0.0.1:8001`
- `VITE_APP_ENV=development`
- `vite.config.ts` proxies `/api` to `VITE_BACKEND_URL` and `/ws` (`ws: true`) to `VITE_WS_TARGET`.

---

## 2. Directory & File Structure

### Root Files
- `.env`, `.env.example`, `.gitignore`
- `package.json`, `package-lock.json`
- `index.html`, `components.json`
- `vite.config.ts`, `vitest.config.ts`, `eslint.config.js`
- `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`
- `Dockerfile`, `nginx.conf`, `vercel.json`
- `README.md`, `DJANGO_BACKEND_API_SPECIFICATION.md`, `hospitality_frontend_react_tsx_tailwind_master_prompt.md`
- `Omni_Hospitality_OS_User_Guide.html`, `Omni_Hospitality_OS_User_Guide.pdf`
- `docs/`, `public/`, `src/`

### `src/` Source Tree

```text
src/
├── App.css
├── App.tsx
├── index.css
├── main.tsx
├── api/
│   ├── client/
│   │   ├── axios.ts              # Axios client, X-Tenant-ID & Bearer/cookie refresh interceptors
│   │   └── websocket.ts          # WebSocket manager
│   └── endpoints/
│       ├── auth.api.ts           # Login, logout, refresh, me, tenant switch, OTP & register
│       ├── dining.api.ts         # Restaurant tables, menu, POS orders, folio posting
│       ├── executive.api.ts      # Executive KPIs, property comparison, trends, board pack PDF
│       ├── folios.api.ts         # Folios, charges, voids, settlements, GL & invoice exports
│       ├── guests.api.ts         # Guest CRM profiles
│       ├── housekeeping.api.ts   # Turnover tasks, checklists, lost & found
│       ├── index.ts              # Barrel exports & tenant/property-scoped QUERY_KEYS
│       ├── kot.api.ts            # Kitchen Order Tickets (KOT)
│       ├── loyalty.api.ts        # Loyalty tier summary, reviews, promo campaigns
│       ├── maintenance.api.ts    # Engineering work orders
│       ├── operations.api.ts     # Spa, security, inventory, events, cloakroom, channels, HR
│       ├── pricing.api.ts        # Dynamic pricing rules, demand bands, rate overrides
│       ├── properties.api.ts     # Properties, floors, buildings, property policies
│       ├── reservations.api.ts   # Reservations, walk-ins, check-in/out, digital check-in
│       ├── rooms.api.ts          # Room inventory, room types, amenities, transfers
│       ├── shareholder.api.ts    # Read-only shareholder profile, dividends, assets, filings
│       └── transport.api.ts      # Fleet & chauffeur trip dispatch
├── app/
│   ├── config/
│   │   └── env.ts                # Runtime environment constants
│   ├── layouts/
│   │   ├── AppShell.tsx          # Primary operational shell (Sidebar + Topbar + Outlet)
│   │   ├── AuthLayout.tsx        # Auth pages layout
│   │   ├── KDSLayout.tsx         # High-contrast fullscreen KDS layout
│   │   └── ShareholderLayout.tsx # Read-only investor relations layout
│   ├── providers/
│   │   └── AppProviders.tsx      # QueryClient, Auth, Tenant, Subscription, Toast providers
│   └── router/
│       └── AppRouter.tsx         # Lazy-loaded routes & RBAC/plan guards
├── assets/
│   ├── hero.png
│   ├── react.svg
│   └── vite.svg
├── auth/
│   ├── AuthContext.tsx           # Session verification, login, OTP registration session, logout
│   ├── useAuth.ts
│   └── guards/
│       ├── AdminRoute.tsx        # SuperAdmin platform guard
│       ├── RequireAuth.tsx       # Authentication guard
│       ├── RequirePermission.tsx
│       ├── RequirePlan.tsx       # Subscription tier guard (starter / professional / enterprise)
│       └── RequireRole.tsx       # Role-based route guard
├── components/
│   ├── feedback/
│   │   └── ErrorBoundary.tsx
│   ├── navigation/
│   │   ├── Breadcrumbs.tsx
│   │   ├── Sidebar.tsx
│   │   └── Topbar.tsx
│   ├── subscription/
│   │   └── SubscriptionUpgradeModal.tsx
│   └── ui/
│       ├── badge.tsx
│       ├── button.tsx
│       ├── card.tsx
│       ├── confirmation-dialog.tsx
│       ├── empty-state.tsx
│       ├── input.tsx
│       ├── modal.tsx
│       ├── route-loader.tsx
│       ├── select.tsx
│       ├── skeleton.tsx
│       ├── stat-card.tsx
│       ├── table.tsx
│       ├── tabs.tsx
│       └── toast.tsx
├── context/
│   ├── SubscriptionContext.tsx   # Plan definitions & feature gating
│   ├── TenantContext.tsx         # Active organization & property selection from API
│   └── useTenant.ts
├── features/
│   ├── auth/
│   │   ├── AccessDeniedView.tsx
│   │   ├── LoginView.tsx
│   │   └── RegisterView.tsx      # Registration with Email/Phone OTP verification
│   ├── channels/ChannelsHub.tsx
│   ├── cloakroom/CloakroomHub.tsx
│   ├── corporate/ExecutiveDashboard.tsx
│   ├── dashboard/                # Modular Client Dashboard (ClientDashboardPage + hooks + components)
│   ├── events/EventsHub.tsx
│   ├── finance/FinanceHub.tsx
│   ├── folio/FoliosHub.tsx
│   ├── frontdesk/FrontDeskHub.tsx
│   ├── housekeeping/HousekeepingHub.tsx
│   ├── hr/HRHub.tsx
│   ├── inventory/InventoryHub.tsx
│   ├── kitchen/KitchenDisplaySystem.tsx
│   ├── landing/LandingPage.tsx
│   ├── loyalty/LoyaltyHub.tsx
│   ├── maintenance/MaintenanceHub.tsx
│   ├── pricing/DynamicPricingHub.tsx
│   ├── reservations/
│   │   ├── DigitalCheckInView.tsx
│   │   └── ReservationsHub.tsx
│   ├── restaurant/RestaurantPOS.tsx
│   ├── rooms/RoomBoardView.tsx
│   ├── security/SecurityGateHub.tsx
│   ├── settings/
│   │   ├── components/HotelSelectionsManager.tsx
│   │   └── SettingsHub.tsx
│   ├── shareholder/ShareholderPortal.tsx
│   ├── spa/SpaHub.tsx
│   ├── system/SystemStatusHub.tsx
│   └── transport/TransportHub.tsx
├── hooks/
│   └── useWebSocket.ts
├── lib/
│   └── utils.ts
├── test/
│   ├── folio-calculations.test.ts
│   ├── housekeeping-resilience.test.tsx
│   ├── register-otp.test.tsx
│   ├── role-guards.test.tsx
│   ├── setup.ts
│   ├── shareholder-readonly.test.tsx
│   └── tenant-isolation.test.ts
└── types/
    └── index.ts
```

---

## 3. Application Routes (`src/app/router/AppRouter.tsx`)

| Route | Component / Target | Guards / Layout |
| --- | --- | --- |
| `/` | `LandingPage` | Public |
| `/auth/login` | `LoginView` | `AuthLayout` |
| `/auth/register` | `RegisterView` | `AuthLayout` |
| `/app/dashboard` | `ClientDashboardPage` | `RequireAuth` + `AppShell` |
| `/app/kds` | `KitchenDisplaySystem` | `RequireAuth` + `KDSLayout` + `RequirePlan("professional")` |
| `/app/shareholder` | `ShareholderPortal` | `RequireAuth` + `ShareholderLayout` + `RequirePlan("enterprise")` |
| `/app/frontdesk` | `FrontDeskHub` | `RequireAuth` + `AppShell` |
| `/app/rooms` | `RoomBoardView` | `RequireAuth` + `AppShell` |
| `/app/reservations` | `ReservationsHub` | `RequireAuth` + `AppShell` |
| `/app/checkin` | `DigitalCheckInView` | `RequireAuth` + `AppShell` |
| `/app/folios` | `FoliosHub` | `RequireAuth` + `AppShell` |
| `/app/pos` | `RestaurantPOS` | `RequireAuth` + `AppShell` |
| `/app/housekeeping` | `HousekeepingHub` | `RequireAuth` + `AppShell` |
| `/app/maintenance` | `MaintenanceHub` | `RequireAuth` + `AppShell` |
| `/app/events` | `EventsHub` | `RequireAuth` + `AppShell` |
| `/app/spa` | `SpaHub` | `RequireAuth` + `AppShell` |
| `/app/finance` | `FinanceHub` | `RequireAuth` + `AppShell` |
| `/app/inventory` | `InventoryHub` | `RequireAuth` + `AppShell` |
| `/app/transport` | `TransportHub` | `RequireAuth` + `AppShell` |
| `/app/security` | `SecurityGateHub` | `RequireAuth` + `AppShell` |
| `/app/cloakroom` | `CloakroomHub` | `RequireAuth` + `AppShell` |
| `/app/pricing` | `DynamicPricingHub` | `RequireAuth` + `AppShell` + `RequirePlan("enterprise")` |
| `/app/channels` | `ChannelsHub` | `RequireAuth` + `AppShell` + `RequirePlan("enterprise")` |
| `/app/corporate` | `ExecutiveDashboard` | `RequireAuth` + `AppShell` + `RequirePlan("enterprise")` |
| `/app/hr` | `HRHub` | `RequireAuth` + `AppShell` |
| `/app/loyalty` | `LoyaltyHub` | `RequireAuth` + `AppShell` |
| `/app/settings` | `SettingsHub` | `RequireAuth` + `AppShell` |
| `/app/system-status` | `SystemStatusHub` | `RequireAuth` + `AppShell` + `RequirePlan("enterprise")` |
| `/app/access-denied` | `AccessDeniedView` | `RequireAuth` + `AppShell` |

---

## 4. Current Implementation Status (Post-Segment 05 Final)

See `docs/FINAL_IMPLEMENTATION_REPORT.md` and `docs/RESTRUCTURING_PROGRESS.md` for full audit and verification details.

| Check | Command | Status | Details |
| --- | --- | --- | --- |
| Unit & Integration Tests | `npm.cmd test` (`vitest run`) | **Passed** | Exit `0` — 11 test files passed, 37 tests passed (`0` failed, `0` skipped). |
| TypeScript Check | `npx.cmd tsc --noEmit` | **Passed** | Exit `0` — 0 errors. |
| Production Build | `npm.cmd run build` (`tsc -b && vite build`) | **Passed** | Exit `0` — 2,652 modules transformed into `dist/` cleanly. |
| Linter | `npm.cmd run lint` (`eslint .`) | **Passed** | Exit `0` — **0 errors**, 41 minor warnings (down from 133 baseline problems). |
