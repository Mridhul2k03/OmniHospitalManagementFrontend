# OMNI HMOS — Client Hospitality Modules

All 26 folders under `src/features/` belong strictly to the client Hospitality Management Operating System:

- **Overview & Public:** `landing` (Marketing Landing), `dashboard` (Role-adaptive Client Dashboard with real property metrics & queues)
- **Authentication & Access Control:** `auth` (`LoginView`, `RegisterView` with Email/Phone OTP, `AccessDeniedView`)
- **Front Office & PMS:** `frontdesk` (`FrontDeskHub`), `reservations` (`ReservationsHub`, `DigitalCheckInView`), `rooms` (`RoomBoardView`)
- **Food & Beverage:** `restaurant` (`RestaurantPOS`), `kitchen` (`KitchenDisplaySystem` on `KDSLayout`)
- **Hotel Operations:** `housekeeping` (`HousekeepingHub` + Lost & Found), `maintenance` (`MaintenanceHub`), `security` (`SecurityGateHub`), `cloakroom` (`CloakroomHub`), `transport` (`TransportHub`), `inventory` (`InventoryHub` + Purchase Orders), `events` (`EventsHub` + BEO Folios), `spa` (`SpaHub`)
- **Finance & Accounting:** `folio` (`FoliosHub` — charges, voids, adjustments, split/single payments, invoices, closure), `finance` (`FinanceHub` — settlements Ledger, Night Audit, Refunds, GL CSV export)
- **Revenue & Guest Relations:** `pricing` (`DynamicPricingHub` + Rate Plans), `channels` (`ChannelsHub` + Room Mappings), `loyalty` (`LoyaltyHub` + Members, Reviews, Promo Campaigns)
- **Human Resources:** `hr` (`HRHub` — Staff Roster & Clock-In/Out)
- **Corporate & Investors:** `corporate` (`ExecutiveDashboard` — portfolio KPIs, comparisons, board-pack PDF), `shareholder` (`ShareholderPortal` — strictly read-only `ShareholderLayout`)
- **Organization & Property Administration:** `settings` (`SettingsHub` — Property Policies, `HotelSelectionsManager`, Organization Profile, Client Staff & Roles, Account Security, Subscription Plan), `system` (`SystemStatusHub` — client endpoint diagnostics)
