import React, { Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppShell } from '@/app/layouts/AppShell'
import { AuthLayout } from '@/app/layouts/AuthLayout'
import { KDSLayout } from '@/app/layouts/KDSLayout'
import { ShareholderLayout } from '@/app/layouts/ShareholderLayout'
import { RequireAuth } from '@/auth/guards/RequireAuth'
import { RequirePlan } from '@/auth/guards/RequirePlan'
import { RequireRole } from '@/auth/guards/RequireRole'
import { RouteLoader } from '@/components/ui/route-loader'
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary'
import { CLIENT_LEADERSHIP_ROLES } from '@/constants/navigation'

// Code-split dynamic route imports
const LandingPage = React.lazy(() => import('@/features/landing/LandingPage').then((m) => ({ default: m.LandingPage })))
const LoginView = React.lazy(() => import('@/features/auth/LoginView').then((m) => ({ default: m.LoginView })))
const RegisterView = React.lazy(() => import('@/features/auth/RegisterView').then((m) => ({ default: m.RegisterView })))
const AccessDeniedView = React.lazy(() => import('@/features/auth/AccessDeniedView').then((m) => ({ default: m.AccessDeniedView })))
const ClientDashboardPage = React.lazy(() => import('@/features/dashboard/pages/ClientDashboardPage').then((m) => ({ default: m.ClientDashboardPage })))
const FrontDeskHub = React.lazy(() => import('@/features/frontdesk/FrontDeskHub').then((m) => ({ default: m.FrontDeskHub })))
const RoomBoardView = React.lazy(() => import('@/features/rooms/RoomBoardView').then((m) => ({ default: m.RoomBoardView })))
const ReservationsHub = React.lazy(() => import('@/features/reservations/ReservationsHub').then((m) => ({ default: m.ReservationsHub })))
const DigitalCheckInView = React.lazy(() => import('@/features/reservations/DigitalCheckInView').then((m) => ({ default: m.DigitalCheckInView })))
const FoliosHub = React.lazy(() => import('@/features/folio/FoliosHub').then((m) => ({ default: m.FoliosHub })))
const KitchenDisplaySystem = React.lazy(() => import('@/features/kitchen/KitchenDisplaySystem').then((m) => ({ default: m.KitchenDisplaySystem })))
const RestaurantPOS = React.lazy(() => import('@/features/restaurant/RestaurantPOS').then((m) => ({ default: m.RestaurantPOS })))
const HousekeepingHub = React.lazy(() => import('@/features/housekeeping/HousekeepingHub').then((m) => ({ default: m.HousekeepingHub })))
const MaintenanceHub = React.lazy(() => import('@/features/maintenance/MaintenanceHub').then((m) => ({ default: m.MaintenanceHub })))
const EventsHub = React.lazy(() => import('@/features/events/EventsHub').then((m) => ({ default: m.EventsHub })))
const SpaHub = React.lazy(() => import('@/features/spa/SpaHub').then((m) => ({ default: m.SpaHub })))
const FinanceHub = React.lazy(() => import('@/features/finance/FinanceHub').then((m) => ({ default: m.FinanceHub })))
const InventoryHub = React.lazy(() => import('@/features/inventory/InventoryHub').then((m) => ({ default: m.InventoryHub })))
const TransportHub = React.lazy(() => import('@/features/transport/TransportHub').then((m) => ({ default: m.TransportHub })))
const SecurityGateHub = React.lazy(() => import('@/features/security/SecurityGateHub').then((m) => ({ default: m.SecurityGateHub })))
const CloakroomHub = React.lazy(() => import('@/features/cloakroom/CloakroomHub').then((m) => ({ default: m.CloakroomHub })))
const DynamicPricingHub = React.lazy(() => import('@/features/pricing/DynamicPricingHub').then((m) => ({ default: m.DynamicPricingHub })))
const ChannelsHub = React.lazy(() => import('@/features/channels/ChannelsHub').then((m) => ({ default: m.ChannelsHub })))
const ExecutiveDashboard = React.lazy(() => import('@/features/corporate/ExecutiveDashboard').then((m) => ({ default: m.ExecutiveDashboard })))
const ShareholderPortal = React.lazy(() => import('@/features/shareholder/ShareholderPortal').then((m) => ({ default: m.ShareholderPortal })))
const HRHub = React.lazy(() => import('@/features/hr/HRHub').then((m) => ({ default: m.HRHub })))
const LoyaltyHub = React.lazy(() => import('@/features/loyalty/LoyaltyHub').then((m) => ({ default: m.LoyaltyHub })))
const SettingsHub = React.lazy(() => import('@/features/settings/SettingsHub').then((m) => ({ default: m.SettingsHub })))
const SystemStatusHub = React.lazy(() => import('@/features/system/SystemStatusHub').then((m) => ({ default: m.SystemStatusHub })))

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            {/* Public Landing Page */}
            <Route path="/" element={<LandingPage />} />

            {/* Auth Group (Hotel Tenant Staff, Admins & Guests) */}
            <Route path="/auth" element={<AuthLayout />}>
              <Route path="login" element={<LoginView />} />
              <Route path="register" element={<RegisterView />} />
              <Route index element={<Navigate to="/auth/login" replace />} />
            </Route>

            {/* High-Contrast Fullscreen Kitchen Display System (KDS) */}
            <Route
              path="/app/kds"
              element={
                <RequireAuth>
                  <KDSLayout />
                </RequireAuth>
              }
            >
              <Route
                index
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'chef_kitchen', 'restaurant_pos']}>
                    <RequirePlan minPlan="professional" featureName="Kitchen Display System (KOT)">
                      <KitchenDisplaySystem />
                    </RequirePlan>
                  </RequireRole>
                }
              />
            </Route>

            {/* Dedicated Executive Read-Only Shareholder Portal */}
            <Route
              path="/app/shareholder"
              element={
                <RequireAuth>
                  <ShareholderLayout />
                </RequireAuth>
              }
            >
              <Route
                index
                element={
                  <RequireRole allowedRoles={['org_admin', 'president', 'ceo', 'shareholder']}>
                    <RequirePlan minPlan="enterprise" featureName="Shareholder Portal">
                      <ShareholderPortal />
                    </RequirePlan>
                  </RequireRole>
                }
              />
            </Route>

            {/* Primary Client Operational App Shell */}
            <Route
              path="/app"
              element={
                <RequireAuth>
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route path="dashboard" element={<ClientDashboardPage />} />
              <Route
                path="frontdesk"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'front_desk']}>
                    <FrontDeskHub />
                  </RequireRole>
                }
              />
              <Route
                path="rooms"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'housekeeping']}>
                    <RoomBoardView />
                  </RequireRole>
                }
              />
              <Route
                path="reservations"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'guest']}>
                    <ReservationsHub />
                  </RequireRole>
                }
              />
              <Route
                path="checkin"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'guest']}>
                    <DigitalCheckInView />
                  </RequireRole>
                }
              />
              <Route
                path="folios"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'accountant']}>
                    <FoliosHub />
                  </RequireRole>
                }
              />
              <Route
                path="pos"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'restaurant_pos', 'chef_kitchen', 'guest']}>
                    <RequirePlan minPlan="professional" featureName="Restaurant Point of Sale">
                      <RestaurantPOS />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="housekeeping"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'housekeeping']}>
                    <HousekeepingHub />
                  </RequireRole>
                }
              />
              <Route
                path="maintenance"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'maintenance', 'housekeeping']}>
                    <MaintenanceHub />
                  </RequireRole>
                }
              />
              <Route
                path="events"
                element={
                  <RequireRole allowedRoles={CLIENT_LEADERSHIP_ROLES}>
                    <RequirePlan minPlan="professional" featureName="Banquets & Events">
                      <EventsHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="spa"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'guest']}>
                    <RequirePlan minPlan="professional" featureName="Spa & Wellness">
                      <SpaHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="finance"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'accountant']}>
                    <RequirePlan minPlan="professional" featureName="Billing & Cashiering">
                      <FinanceHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="inventory"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'accountant']}>
                    <RequirePlan minPlan="professional" featureName="Inventory & Procurement">
                      <InventoryHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="transport"
                element={
                  <RequireRole
                    allowedRoles={[
                      ...CLIENT_LEADERSHIP_ROLES,
                      'transport',
                      'transport_dispatcher',
                      'driver',
                      'transport_vendor',
                    ]}
                  >
                    <RequirePlan minPlan="professional" featureName="Transport & Fleet">
                      <TransportHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="security"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'security_gate', 'security_staff']}>
                    <RequirePlan minPlan="professional" featureName="Gate Security & Access">
                      <SecurityGateHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="cloakroom"
                element={
                  <RequireRole
                    allowedRoles={[
                      ...CLIENT_LEADERSHIP_ROLES,
                      'front_desk',
                      'security_gate',
                      'security_staff',
                      'housekeeping',
                    ]}
                  >
                    <RequirePlan minPlan="professional" featureName="Cloakroom / Luggage">
                      <CloakroomHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="pricing"
                element={
                  <RequireRole allowedRoles={CLIENT_LEADERSHIP_ROLES}>
                    <RequirePlan minPlan="enterprise" featureName="Dynamic AI Pricing Engine">
                      <DynamicPricingHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="channels"
                element={
                  <RequireRole allowedRoles={CLIENT_LEADERSHIP_ROLES}>
                    <RequirePlan minPlan="enterprise" featureName="Global OTA Channel Manager">
                      <ChannelsHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="corporate"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'accountant']}>
                    <RequirePlan minPlan="enterprise" featureName="Executive Portfolio Dashboards">
                      <ExecutiveDashboard />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="hr"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'hr']}>
                    <RequirePlan minPlan="professional" featureName="Staff & HR Roster">
                      <HRHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="loyalty"
                element={
                  <RequireRole allowedRoles={[...CLIENT_LEADERSHIP_ROLES, 'hr', 'guest']}>
                    <RequirePlan minPlan="professional" featureName="Loyalty & CRM">
                      <LoyaltyHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route
                path="settings"
                element={
                  <RequireRole allowedRoles={CLIENT_LEADERSHIP_ROLES}>
                    <SettingsHub />
                  </RequireRole>
                }
              />
              <Route
                path="system-status"
                element={
                  <RequireRole allowedRoles={['org_admin', 'property_manager', 'operations_director', 'ceo', 'president']}>
                    <RequirePlan minPlan="enterprise" featureName="Property Connectivity & Diagnostics">
                      <SystemStatusHub />
                    </RequirePlan>
                  </RequireRole>
                }
              />
              <Route path="access-denied" element={<AccessDeniedView />} />
              <Route index element={<Navigate to="/app/dashboard" replace />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/app/dashboard" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  )
}
