# OMNI HMOS — Client Frontend Architecture

## 1. Architectural Philosophy
The OMNI HMOS frontend is a **client-facing Hospitality Management SaaS Application** built on a domain/feature-driven modular architecture, consuming the Django REST Framework (DRF) `/api/v1` backend as the single source of truth.

```text
src/
├── app/
│   ├── config/          # Environment configuration (env.ts)
│   ├── layouts/         # AppShell, AuthLayout, KDSLayout, ShareholderLayout
│   ├── providers/       # Composed QueryClient, Auth, Tenant, Subscription, Toast providers
│   └── router/          # Declarative AppRouter with RequireAuth, RequireRole, RequirePlan, ErrorBoundary
├── api/
│   ├── client/          # Axios instance (JWT cookie/Bearer refresh, X-Tenant-ID) & WebSocketManager
│   ├── endpoints/       # Domain API modules (auth, rooms, reservations, folios, dining, etc.)
│   └── query-keys/      # Canonical TanStack Query cache keys (QUERY_KEYS)
├── auth/                # AuthContext, useAuth, RequireAuth, RequireRole, RequirePermission, RequirePlan
├── constants/
│   └── navigation.ts    # Centralized permission-, property-, and plan-aware client navigation
├── context/             # TenantContext & SubscriptionContext
├── components/
│   ├── ui/              # Tailwind + shadcn/Base UI primitives & design tokens
│   ├── feedback/        # ErrorBoundary (global & compact route-level)
│   ├── navigation/      # Responsive Sidebar (desktop + mobile drawer), Topbar, Breadcrumbs
│   └── subscription/    # SubscriptionUpgradeModal
├── features/            # Hospitality business domains
│   ├── dashboard/       # Role-aware ClientDashboardPage (pages/, components/, hooks/, types/)
│   ├── landing/         # Public product landing page
│   ├── auth/            # LoginView, RegisterView (with Email/Phone OTP), AccessDeniedView
│   ├── corporate/       # ExecutiveDashboard (President, CEO, VP, Ops Director)
│   ├── shareholder/     # Strictly read-only ShareholderPortal
│   ├── frontdesk/       # Operational arrivals, departures, room allocation, check-in
│   ├── rooms/           # RoomBoardView interactive rack & state machine
│   ├── reservations/    # ReservationsHub & DigitalCheckInView
│   ├── folio/           # FoliosHub (charges, voids, settlements, PDF invoice)
│   ├── housekeeping/    # HousekeepingHub (turnover checklists, lost & found)
│   ├── maintenance/     # MaintenanceHub (work orders, SLA tracking)
│   ├── restaurant/      # RestaurantPOS (tables, menu, KOT firing, room posting)
│   ├── kitchen/         # KitchenDisplaySystem (KDS)
│   ├── events/          # EventsHub (banquets, venues, BEO folios)
│   ├── spa/             # SpaHub (treatments, appointments)
│   ├── finance/         # FinanceHub (cashier reconciliation, night audit, GL CSV)
│   ├── inventory/       # InventoryHub (stock items, audit, purchase orders)
│   ├── hr/              # HRHub (staff roster & attendance)
│   ├── security/        # SecurityGateHub (visitor & vehicle gate logs)
│   ├── cloakroom/       # CloakroomHub (luggage custody & release)
│   ├── transport/       # TransportHub (fleet & chauffeur dispatch)
│   ├── pricing/         # DynamicPricingHub (demand bands & manual overrides)
│   ├── channels/        # ChannelsHub (2-way OTA distribution)
│   ├── loyalty/         # LoyaltyHub (VIP tiers, guest reviews, promo campaigns)
│   ├── settings/        # SettingsHub + relocated components/HotelSelectionsManager
│   └── system/          # Client-scoped connectivity & session diagnostics (SystemStatusHub)
├── hooks/               # WebSocket hooks
├── lib/                 # Shared utilities
├── test/                # Vitest + Testing Library unit tests
└── types/               # Client domain types aligned with DRF contracts
```

## 2. Multi-Tenant & Property Isolation
1. Public onboarding endpoints (`/auth/register/*`) omit `X-Tenant-ID` and `Authorization`.
2. Authenticated sessions inject `X-Tenant-ID`, `X-Organization-ID`, and `X-Property-ID` headers via `apiClient`.
3. Switching the active property in `Topbar` updates `hms_active_property_id` and invalidates TanStack Query caches to prevent cross-property data leakage.

## 3. Authoritative Contract Boundary
- All authentication, OTP verification, pricing, taxes, folio balances, and workflow state transitions are enforced by the DRF backend.
- Platform-level ILA SuperAdmin functionality is excluded from this repository.
