# AGENTS.md — OMNI HMOS Client Hospitality Frontend

## Project Scope & Architecture Boundary
- This repository (`OmniHospitalManagementFronted`) is the **client-facing Hospitality Management SaaS Frontend (OMNI HMOS)**.
- The **ILA SaaS Platform SuperAdmin Console** is maintained separately and must not be exposed, linked, or bundled into this client application.
- **Preserve client administration** (`org_admin`, `property_manager`, `president`, `vice_president`, `ceo`, `operations_director`, client user/property/organization settings, authorized property switching, corporate dashboards, shareholder portal, subscription status & upgrade requests, and all hospitality departments). Do not confuse `ORG_ADMIN` with `SUPER_ADMIN`.

## Backend Boundaries
- Do not modify or delete Django REST Framework backend functionality during frontend restructuring.
- Preserve `/api/v1` authentication endpoints (including public OTP registration `/auth/register/send-otp/`, `/auth/register/verify-otp/`, `/auth/register/`), client operational APIs, organization/property-scoped APIs (`X-Tenant-ID`, `X-Organization-ID`, `X-Property-ID`), JWT cookie/Bearer auth, and WebSocket protocols.

## Permanent Engineering Rules
1. **Do not rebuild from scratch.** Evolve the existing codebase incrementally.
2. **Retain the core stack:** React, TypeScript, Vite, Tailwind CSS, shadcn/Base UI, Axios, TanStack Query, and Zustand.
3. **Preserve working client features and API contracts.**
4. **No mock data or demo auth:** Do not introduce sample/mock datasets, demo login fallbacks, or fabricated dashboard statistics.
5. **Preserve unrelated user changes:** Do not overwrite uncommitted user work outside the active segment.
6. **Do not unnecessarily upgrade dependencies.**
7. **Protect shared components:** Audit all usages before removing or moving any file; never delete shared components required by client features.
8. **Approval before destructive/breaking changes:** Present deletion/restructuring plans and wait for user approval before deleting files or making breaking structural changes.
9. **Segmented execution:** Implement only the active segment and wait for instructions before starting the next segment.
10. **Verify after every segment:** Run unit tests (`npm.cmd test`), TypeScript check (`npx.cmd tsc --noEmit`), production build (`npm.cmd run build`), and lint (`npm.cmd run lint`) after every segment, and record results in `docs/RESTRUCTURING_PROGRESS.md`.
