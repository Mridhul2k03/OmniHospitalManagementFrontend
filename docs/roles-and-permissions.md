# Client Roles & Access Control Policy Matrix

## Client Role Profiles & Operational Boundaries

| User Role | Navigation Scope | Key Authorized Capabilities | Restrictions |
| :--- | :--- | :--- | :--- |
| **Org Admin (`org_admin`)** | Full Organization & Property Scope | Organization & property settings, master room options, client dashboards, subscriptions, all hospitality modules. | Scoped strictly to authorized client organization & properties (no cross-tenant platform access). |
| **President / CEO / VP / Operations Director** | Executive & Property Scope | Corporate portfolio KPIs, property comparison, executive board packs, property governance. | Scoped strictly to authorized organization properties. |
| **Property Manager (`property_manager`)** | Assigned Property Scope | Property dashboard, rooms, reservations, staff rosters, rate overrides, folios, property settings. | Restricted to assigned properties. |
| **Front Desk (`front_desk`)** | Front Office, Rooms, Folios, Cloakroom | Check-in, check-out, walk-ins, room transfer, payment collection, baggage tags. | No payroll, financial night close, or org settings. |
| **Housekeeping (`housekeeping`)** | Housekeeping Board, Rooms | Turnover task queue, checklists, cleanliness transitions, Lost & Found. | No billing, reservations, or rate overrides. |
| **Executive Chef (`chef_kitchen`)** | Kitchen KDS (`/app/kds`), POS | Station ticket queues, progressive bumping, kitchen voids. | No front desk or financial ledgers. |
| **Restaurant POS (`restaurant_pos`)** | Restaurant POS, KDS | Floor plan, order taking, firing KOTs, posting checks to room folios. | No room transfers or corporate dashboards. |
| **Accountant (`accountant`)** | Folios, Finance, Inventory, Corporate | Cashier reconciliation, Night Audit, GL exports, financial reporting. | No kitchen or housekeeping dispatch. |
| **HR (`hr`)** | Staff & HR Roster, Loyalty | Staff shift rosters, attendance clock-in/out, loyalty overview. | No billing or rate overrides. |
| **Security Gate (`security_gate`)** | Gate Security, Cloakroom | Visitor passes, vehicle checkpoint logs, luggage custody. | No guest folios or reservations. |
| **Transport (`transport`)** | Fleet & Transport Dispatch | Chauffeur transfers, dispatch progression. | No room folios or kitchen orders. |
| **Shareholder (`shareholder`)** | Shareholder Portal (`/app/shareholder`) | Read-only equity stake, dividend history, appraised assets, filings. | **Strictly Read-Only**: zero operational mutation controls. |
| **Guest (`guest`)** | Digital Check-In, Dining, Spa, Loyalty | Contactless pre-arrival check-in, guest-facing services. | No staff or administrative operations. |

## Authoritative Enforcement
- Frontend `RequireAuth`, `RequireRole`, `RequirePermission`, and `RequirePlan` guards protect routes and UI workflows.
- The Django REST Framework backend remains the authoritative enforcement boundary across all `/api/v1` endpoints.
