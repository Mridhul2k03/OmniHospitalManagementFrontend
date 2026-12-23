# Application Route Inventory (Client Hospitality Frontend)

| Route Path | Module / Screen | Layout Shell | Guards / Plan | Key Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Landing Page | Standalone | Public | Product overview, modules, plans, client sign-in/onboarding |
| `/auth/login` | Staff & Client Login | `AuthLayout` | Public | Cookie/Bearer JWT authentication |
| `/auth/register` | Organization Onboarding | `AuthLayout` | Public | Email/Phone OTP verification + tenant/admin registration |
| `/app/dashboard` | Client Dashboard | `AppShell` | `RequireAuth` | Role-aware property metrics, operational queues & quick modules |
| `/app/frontdesk` | Front Desk Hub | `AppShell` | `RequireAuth` | Arrivals, departures, walk-in booking, check-in/out, transfers |
| `/app/rooms` | Room Availability Board | `AppShell` | `RequireAuth` | Visual room rack, floor/status filter, room creation & options |
| `/app/reservations` | Reservations Management | `AppShell` | `RequireAuth` | Booking manifest, search, reservation creation |
| `/app/checkin` | Contactless Digital Check-In | `AppShell` | `RequireAuth` | 4-step guest check-in wizard |
| `/app/folios` | Unified Master Folios | `AppShell` | `RequireAuth` | Multi-department charges, audited voids, settlements, PDF invoice |
| `/app/pos` | Restaurant Point of Sale | `AppShell` | `RequireAuth`, `professional` | Table floor plan, digital menu, fire KOT, post to room folio |
| `/app/kds` | Kitchen Display System | `KDSLayout` | `RequireAuth`, `RequireRole`, `professional` | Fullscreen station queues, ticket status bumping & voiding |
| `/app/housekeeping` | Housekeeping Board | `AppShell` | `RequireAuth` | Turnover queue, hygiene checklists, Lost & Found custody |
| `/app/maintenance` | Engineering Work Orders | `AppShell` | `RequireAuth` | Ticket creation, SLA tracking, status transitions |
| `/app/events` | Banquets & Events | `AppShell` | `RequireAuth`, `professional` | Event calendar, venues, BEO folios, pro-forma invoices |
| `/app/spa` | Spa & Wellness Center | `AppShell` | `RequireAuth`, `professional` | Services catalog, appointment booking |
| `/app/finance` | Accounting & Night Audit | `AppShell` | `RequireAuth`, `RequireRole`, `professional` | Payment reconciliation, Night Audit & Day Close, GL CSV export |
| `/app/inventory` | Inventory & Procurement | `AppShell` | `RequireAuth`, `professional` | Stock levels, audit adjustments, purchase orders |
| `/app/transport` | Fleet & Chauffeur Dispatch | `AppShell` | `RequireAuth`, `professional` | Chauffeur transfers & trip lifecycle |
| `/app/security` | Gate Security & Access | `AppShell` | `RequireAuth`, `professional` | Visitor passes & vehicle checkpoint logs |
| `/app/cloakroom` | Cloakroom & Luggage Vault | `AppShell` | `RequireAuth`, `professional` | Baggage tickets, rack custody, claim release |
| `/app/pricing` | Dynamic Pricing Engine | `AppShell` | `RequireAuth`, `RequireRole`, `enterprise` | Demand bands, rate calculations, audited manual overrides |
| `/app/channels` | OTA Channel Manager | `AppShell` | `RequireAuth`, `RequireRole`, `enterprise` | OTA connection health, room mappings, 2-way sync |
| `/app/corporate` | Executive Dashboards | `AppShell` | `RequireAuth`, `RequireRole`, `enterprise` | Cross-property KPIs, occupancy trends, board pack PDF |
| `/app/shareholder` | Shareholder Portal | `ShareholderLayout` | `RequireAuth`, `RequireRole`, `enterprise` | Read-only equity stake, dividends, appraised assets, filings |
| `/app/hr` | Human Resources & Attendance | `AppShell` | `RequireAuth`, `RequireRole`, `professional` | Shift rosters, web clock-in/out |
| `/app/loyalty` | Loyalty & Guest CRM | `AppShell` | `RequireAuth`, `professional` | Tier counts, guest sentiment reviews, promo campaigns |
| `/app/settings` | Property & Org Settings | `AppShell` | `RequireAuth`, `RequireRole` | Property policies, taxes, subscription plan, master options |
| `/app/system-status` | Connectivity & Diagnostics | `AppShell` | `RequireAuth`, `RequireRole`, `enterprise` | Client-scoped endpoint reachability & session context |
| `/app/access-denied` | Access Restricted | `AppShell` | `RequireAuth` | Role restriction notice |
