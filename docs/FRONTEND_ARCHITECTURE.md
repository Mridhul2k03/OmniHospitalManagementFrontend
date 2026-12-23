# OMNI HMOS — Frontend Architecture

## 1. Directory Architecture

```text
src/
├── api/
│   ├── client/          # Centralized Axios client (CSRF, cookies/Bearer, single-flight refresh) + WebSocketManager
│   ├── endpoints/       # Typed REST domain endpoint modules (/api/v1/*)
│   └── query-keys/      # Property- and organization-scoped TanStack Query keys
├── app/
│   ├── config/          # Runtime ENV bindings (zero hardcoded prod localhost URLs)
│   ├── layouts/         # AuthLayout, AppShell, KDSLayout, ShareholderLayout
│   ├── providers/       # ErrorBoundary -> QueryClientProvider -> AuthProvider -> TenantProvider -> ToastProvider -> SubscriptionProvider
│   └── router/          # Lazy-loaded React Router v7 routes + RequireAuth/RequireRole/RequirePlan guards
├── auth/
│   ├── guards/          # RequireAuth, RequireRole, RequirePermission, RequirePlan
│   └── AuthContext.tsx  # Session hydration, login, OTP registration, single-tenant/role validation, logout cleanup
├── components/          # Shared UI primitives, ErrorBoundary, navigation (Sidebar/Topbar/Breadcrumbs), subscription modal
├── constants/           # Centralized permission matrix & navigation config
├── context/             # TenantContext (authorized property isolation) & SubscriptionContext
├── features/            # 26 client domain feature modules
├── hooks/               # useWebSocket & useHotelWebSocket (property-scoped Channels replay + query invalidation)
├── test/                # 11 Vitest + Testing Library test suites
├── types/               # Shared domain TypeScript interfaces
└── utils/               # Integer-cent money math & idempotency key helpers (src/utils/money.ts)
```

## 2. Core Data Flow & Separation of Concerns
- **Transport Layer (`src/api/client/axios.ts`)**: Single Axios instance with `withCredentials: true`, CSRF (`csrftoken` / `X-CSRFToken`), `X-Tenant-ID`, `X-Organization-ID`, `X-Property-ID`, `X-Request-ID`, and single-flight `refreshAccessToken()`.
- **Server State (`@tanstack/react-query`)**: Property- and org-scoped queries with 2-minute `staleTime`, `retry: 1`, `refetchOnWindowFocus: false`. Property/tenant switches cancel in-flight requests and clear obsolete caches.
- **Realtime Layer (`src/api/client/websocket.ts`, `src/hooks/useWebSocket.ts`)**: Single WebSocket connection authenticated by HttpOnly cookies + `Sec-WebSocket-Protocol` (`bearer.<token>`), exponential backoff + jitter reconnect, `ping` heartbeat, `ack` + `replay` recovery, event deduplication, and targeted query invalidation.
- **Production Chunking (`vite.config.ts`)**: `manualChunks` separates `vendor-react`, `vendor-query`, and `vendor-charts` alongside lazy-loaded route chunks for all feature modules.
