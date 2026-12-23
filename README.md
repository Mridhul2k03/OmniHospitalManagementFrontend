# OMNI HMOS — Client Hospitality Management Frontend

Dedicated multi-tenant Hospitality Management Operating System (OMNI HMOS) SaaS client web application built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS v4**, **shadcn / Base UI**, **Axios**, **TanStack Query v5**, and **Zustand**.

> **Scope:** Client hospitality operations (`ORG_ADMIN`, corporate leadership, property managers, department staff, shareholders, and guests). Platform SuperAdmin consoles are maintained separately and excluded from this application.

## Quick Start

```bash
npm install
npm run dev       # Starts Vite dev server with /api -> http://127.0.0.1:8000 & /ws proxy
npm test          # Runs Vitest unit & integration test suite
npm run lint      # Runs ESLint across repository
npx tsc --noEmit  # Type-checks TypeScript
npm run build     # Builds production dist/ bundle
```

## Environment Variables

Configure via `.env` (dev) or build/runtime environment (production):
- `VITE_API_BASE_URL` — API base path (defaults to `/api/v1`, recommended via reverse proxy)
- `VITE_WS_BASE_URL` — WebSocket endpoint (defaults to `${protocol}//${host}/ws`)
- `VITE_APP_ENV` — `development | staging | production`
- `VITE_BACKEND_URL` — Vite dev proxy HTTP target (dev only, defaults to `http://127.0.0.1:8000`)
- `VITE_WS_TARGET` — Vite dev proxy WS target (dev only, defaults to `ws://127.0.0.1:8000`)

## Key Documentation
- [Final Implementation Report](docs/FINAL_IMPLEMENTATION_REPORT.md)
- [Frontend Architecture](docs/FRONTEND_ARCHITECTURE.md)
- [Client Modules](docs/CLIENT_MODULES.md)
- [Route Map](docs/ROUTE_MAP.md)
- [Role & Permission Matrix](docs/ROLE_PERMISSION_MATRIX.md)
- [API Integration Matrix](docs/API_INTEGRATION_MATRIX.md)
- [Backend Integration Gaps](docs/BACKEND_INTEGRATION_GAPS.md)
- [Production Deployment](docs/PRODUCTION_DEPLOYMENT.md)
- [Test Report](docs/TEST_REPORT.md)
- [Restructuring Progress](docs/RESTRUCTURING_PROGRESS.md)
