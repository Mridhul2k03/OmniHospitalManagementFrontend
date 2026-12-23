# OMNI HMOS — API Integration Matrix

All API requests flow through the single centralized Axios client (`src/api/client/axios.ts`) configured with base path `/api/v1` and `withCredentials: true`. See [MODULE_INTEGRATION_MATRIX.md](MODULE_INTEGRATION_MATRIX.md) for per-module payloads/permissions and [BACKEND_INTEGRATION_GAPS.md](BACKEND_INTEGRATION_GAPS.md) for unimplemented backend contracts.

| Endpoint Group | Endpoint File | Backend Status | Notes |
| --- | --- | --- | --- |
| Auth, OTP, Users & Orgs | `src/api/endpoints/auth.api.ts` | Connected | `/auth/login/`, `/register/send-otp/`, `/register/verify-otp/`, `/register/`, `/me/`, `/refresh/`, `/logout/`, `/change-password/`, `/switch-tenant/`, `/auth/users/`, `/auth/role-assignments/`, `/organizations/{id}/` |
| Properties, Buildings & Floors | `src/api/endpoints/properties.api.ts` | Connected | `/properties/`, `/properties/{id}/policies/`, `/buildings/`, `/floors/` |
| Rooms, Types, Amenities & Rates | `src/api/endpoints/rooms.api.ts` | Connected | `/rooms/`, `/rooms/types/`, `/rooms/amenities/`, `/rooms/{id}/status-transition/`, `/rooms/{id}/transfer/`, `/rooms/rate-plans/`, `/rooms/rates/` |
| Reservations & Availability | `src/api/endpoints/reservations.api.ts` | Connected | `/reservations/`, `/availability/search/`, `/reservations/{id}/check-in/`, `/check-out/`, `/modify/`, `/cancel/`, `/digital-check-in/`, `/frontoffice/stays/` |
| Guests | `src/api/endpoints/guests.api.ts` | Connected | `/guests/`, `/guests/{id}/` |
| Folios, Charges & Payments | `src/api/endpoints/folios.api.ts` | Connected | `/folios/`, `/folios/{id}/charges/`, `/void/`, `/adjustments/`, `/payments/`, `/generate-invoice/`, `/invoice-pdf/`, `/close/`, `/night-audit/`, `/billing/charge-events/`, `/payments/split/`, `/payments/{id}/refund/`, `/finance/gl-export/` |
| Dining POS & Kitchen KDS | `src/api/endpoints/dining.api.ts`, `kot.api.ts` | Connected | `/dining/tables/`, `/dining/menu-items/`, `/dining/orders/`, `/dining/orders/kot/`, `/dining/orders/{id}/bill/`, `/dining/orders/folio/`, `/kot/orders/`, `/kot/events/` |
| Housekeeping & Lost-Found | `src/api/endpoints/housekeeping.api.ts` | Connected | `/housekeeping/tasks/`, `/housekeeping/lost-found/`, `/housekeeping/lost-found/{id}/claim/` |
| Maintenance, Inventory, Spa, Security, Cloakroom, Channels, HR | `src/api/endpoints/maintenance.api.ts`, `operations.api.ts` | Connected | Full CRUD + PO receive (`/inventory/po/{id}/receive/`), stock consume, channel mappings, gate exit, cloakroom release |
| Events & Banquets | `src/api/endpoints/operations.api.ts` | Partial Gap | `/events/`, `/events/venues/`, `/events/{id}/folio/` connected; `POST /events/{id}/send-invoice/` missing on backend |
| Transport & Fleet | `src/api/endpoints/transport.api.ts` | Connected | `/transport/trips/`, `/dispatch/`, `/transport/vehicles/`, `/transport/drivers/` |
| Dynamic Pricing & Loyalty | `src/api/endpoints/pricing.api.ts`, `loyalty.api.ts` | Connected | `/pricing/rules/`, `/effective-rates/`, `/demand-bands/`, `/overrides/`, `/loyalty/tiers/`, `/members/`, `/reviews/`, `/{id}/respond/`, `/campaigns/` |
| Corporate Executive & Shareholder | `src/api/endpoints/executive.api.ts`, `shareholder.api.ts` | Connected | `/executive/*`, `/shareholder/*` (strictly read-only shareholder portal) |
