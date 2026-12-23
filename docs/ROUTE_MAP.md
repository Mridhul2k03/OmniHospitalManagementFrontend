# OMNI HMOS — Client Application Route Map

| Route | Layout | Auth / Role Guards | Subscription Gate | Component |
| --- | --- | --- | --- | --- |
| `/` | Public | None | None | `LandingPage` |
| `/auth/login` | `AuthLayout` | Public (Client accounts; blocks `SUPER_ADMIN`) | None | `LoginView` |
| `/auth/register` | `AuthLayout` | Public OTP verification | None | `RegisterView` |
| `/app/dashboard` | `AppShell` | `RequireAuth` | `STARTER`+ | `ClientDashboardPage` |
| `/app/frontdesk` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `front_desk` | `STARTER`+ | `FrontDeskHub` |
| `/app/rooms` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `front_desk`, `housekeeping` | `STARTER`+ | `RoomBoardView` |
| `/app/reservations` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `front_desk`, `guest` | `STARTER`+ | `ReservationsHub` |
| `/app/checkin` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `front_desk`, `guest` | `STARTER`+ | `DigitalCheckInView` |
| `/app/folios` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `front_desk`, `accountant` | `STARTER`+ | `FoliosHub` |
| `/app/pos` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `restaurant_pos`, `chef_kitchen`, `guest` | `PROFESSIONAL`+ | `RestaurantPOS` |
| `/app/kds` | `KDSLayout` | `CLIENT_LEADERSHIP_ROLES`, `chef_kitchen`, `restaurant_pos` | `PROFESSIONAL`+ | `KitchenDisplaySystem` |
| `/app/housekeeping` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `housekeeping` | `STARTER`+ | `HousekeepingHub` |
| `/app/maintenance` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `maintenance`, `housekeeping` | `STARTER`+ | `MaintenanceHub` |
| `/app/events` | `AppShell` | `CLIENT_LEADERSHIP_ROLES` | `PROFESSIONAL`+ | `EventsHub` |
| `/app/spa` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `guest` | `PROFESSIONAL`+ | `SpaHub` |
| `/app/finance` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `accountant` | `PROFESSIONAL`+ | `FinanceHub` |
| `/app/inventory` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `accountant` | `PROFESSIONAL`+ | `InventoryHub` |
| `/app/transport` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `transport`, `transport_dispatcher`, `driver`, `transport_vendor` | `PROFESSIONAL`+ | `TransportHub` |
| `/app/security` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `security_gate`, `security_staff` | `PROFESSIONAL`+ | `SecurityGateHub` |
| `/app/cloakroom` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `front_desk`, `security_gate`, `security_staff`, `housekeeping` | `PROFESSIONAL`+ | `CloakroomHub` |
| `/app/pricing` | `AppShell` | `CLIENT_LEADERSHIP_ROLES` | `ENTERPRISE` | `DynamicPricingHub` |
| `/app/channels` | `AppShell` | `CLIENT_LEADERSHIP_ROLES` | `ENTERPRISE` | `ChannelsHub` |
| `/app/corporate` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `accountant` | `ENTERPRISE` | `ExecutiveDashboard` |
| `/app/shareholder` | `ShareholderLayout` | `org_admin`, `president`, `ceo`, `shareholder` | `ENTERPRISE` | `ShareholderPortal` |
| `/app/hr` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `hr` | `PROFESSIONAL`+ | `HRHub` |
| `/app/loyalty` | `AppShell` | `CLIENT_LEADERSHIP_ROLES`, `hr`, `guest` | `PROFESSIONAL`+ | `LoyaltyHub` |
| `/app/settings` | `AppShell` | `CLIENT_LEADERSHIP_ROLES` | `STARTER`+ | `SettingsHub` |
| `/app/system-status` | `AppShell` | `org_admin`, `property_manager`, `operations_director`, `ceo`, `president` | `ENTERPRISE` | `SystemStatusHub` |
| `/app/access-denied` | `AppShell` | `RequireAuth` | All | `AccessDeniedView` |
| `*` | Fallback | Redirects to `/app/dashboard` (`RequireAuth` -> `/auth/login`) | — | — |

Removed platform routes (`/ila-admin*`, `/admin*`, `/auth/admin-login`) no longer exist and fall back cleanly.
