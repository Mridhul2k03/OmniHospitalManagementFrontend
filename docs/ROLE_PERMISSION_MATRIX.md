# OMNI HMOS — Client Role & Permission Matrix

Evaluated in `src/constants/permissions.ts` (`getEffectivePermissions`, `evaluatePermission`, `getDefaultRouteForRole`). Backend-supplied `permissions[]` take priority when provided by `/auth/me/` or `/auth/login/`; DRF views remain the authoritative security boundary.

| Client Role | Default Landing Route | Key Fallback Permissions |
| --- | --- | --- |
| `org_admin` | `/app/dashboard` | Full organization/property client administration, staff provisioning, billing, subscription management, reports |
| `ceo` / `president` | `/app/dashboard` | `dashboard:view`, `property:manage`, `reports:view`, `reports:export`, `finance:view`, `subscription:manage`, `settings:manage` |
| `vice_president` / `operations_director` | `/app/dashboard` | `dashboard:view`, `property:manage`, `rooms:manage`/`room:create` (ops dir), `reports:view`, `settings:manage` |
| `property_manager` | `/app/dashboard` | `property:manage`, `rooms:manage`, `room:create`, `frontoffice:view`, `reservations:manage`, `folios:manage`, `housekeeping:manage`, `maintenance:manage`, `pricing:manage`, `channels:manage`, `settings:manage` |
| `front_desk` | `/app/frontdesk` | `dashboard:view`, `frontoffice:view`, `reservations:manage`, `rooms:view`, `folios:manage`, `cloakroom:manage` |
| `housekeeping` | `/app/housekeeping` | `dashboard:view`, `housekeeping:manage`, `rooms:view` |
| `restaurant_pos` | `/app/pos` (fallback `/app/dashboard`) | `dashboard:view`, `dining:manage`, `kds:view` |
| `chef_kitchen` | `/app/kds` (fallback `/app/dashboard`) | `dashboard:view`, `kds:manage` |
| `maintenance` | `/app/maintenance` | `dashboard:view`, `maintenance:manage`, `rooms:view` |
| `accountant` | `/app/finance` (or `/app/folios` on Starter) | `dashboard:view`, `folios:manage`, `finance:manage`, `inventory:view`, `reports:view`, `reports:export` |
| `hr` | `/app/hr` (fallback `/app/dashboard`) | `dashboard:view`, `hr:manage`, `loyalty:view` |
| `security_staff` / `security_gate` | `/app/security` (fallback `/app/dashboard`) | `dashboard:view`, `security:manage`, `cloakroom:manage` |
| `transport_dispatcher` / `transport` | `/app/transport` (fallback `/app/dashboard`) | `dashboard:view`, `transport:manage` |
| `driver` / `transport_vendor` | `/app/transport` (fallback `/app/dashboard`) | `dashboard:view`, `transport:view` |
| `shareholder` | `/app/shareholder` (fallback `/app/dashboard`) | Read-only: `view_financial_reports`, `view_dividends`, `download_audited_statements` |
| `guest` | `/app/checkin` | Self-service: `checkin:self`, `dining:view`, `spa:view`, `loyalty:view` |
| `super_admin` *(Platform-only)* | **Blocked** | Rejected during `verifySession()` and `login()` with explicit access-denied error |
