import type React from 'react'
import {
  LayoutDashboard,
  Hotel,
  CalendarDays,
  LayoutGrid,
  Users,
  Sparkles,
  Wrench,
  UtensilsCrossed,
  Flame,
  PartyPopper,
  Receipt,
  CreditCard,
  Truck,
  ShieldCheck,
  Luggage,
  TrendingUp,
  Globe2,
  PieChart,
  Award,
  FileSpreadsheet,
  Boxes,
  UserCheck,
  Settings,
  Activity,
} from 'lucide-react'
import { SubscriptionTier, UserRole } from '@/types'

export const CLIENT_LEADERSHIP_ROLES: UserRole[] = [
  'org_admin',
  'property_manager',
  'president',
  'vice_president',
  'ceo',
  'operations_director',
]

export const ALL_CLIENT_ROLES: UserRole[] = [
  ...CLIENT_LEADERSHIP_ROLES,
  'front_desk',
  'housekeeping',
  'restaurant_pos',
  'chef_kitchen',
  'maintenance',
  'accountant',
  'hr',
  'shareholder',
  'security_gate',
  'security_staff',
  'transport',
  'transport_dispatcher',
  'driver',
  'transport_vendor',
  'guest',
]

export interface ClientNavItem {
  label: string
  path: string
  icon: React.ComponentType<{ className?: string }>
  roles: UserRole[]
  requiredPermission?: string
  requiresProperty?: boolean
  minPlan?: SubscriptionTier
  badge?: string
  keywords?: string
}

export interface ClientNavGroup {
  title: string
  roles: UserRole[]
  items: ClientNavItem[]
}

export const CLIENT_NAVIGATION_GROUPS: ClientNavGroup[] = [
  {
    title: 'Overview',
    roles: ALL_CLIENT_ROLES,
    items: [
      {
        label: 'Client Dashboard',
        path: '/app/dashboard',
        icon: LayoutDashboard,
        roles: ALL_CLIENT_ROLES,
        minPlan: 'starter',
        keywords: 'dashboard overview metrics kpi summary',
      },
    ],
  },
  {
    title: 'Front Office and PMS',
    roles: [...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'housekeeping', 'maintenance', 'guest'],
    items: [
      {
        label: 'Front Desk Hub',
        path: '/app/frontdesk',
        icon: Hotel,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'front_desk'],
        requiresProperty: true,
        minPlan: 'starter',
        keywords: 'frontdesk checkin checkout arrivals departures',
      },
      {
        label: 'Room Availability Board',
        path: '/app/rooms',
        icon: LayoutGrid,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'housekeeping', 'maintenance'],
        requiresProperty: true,
        minPlan: 'starter',
        keywords: 'rooms matrix floor status availability',
      },
      {
        label: 'Reservations',
        path: '/app/reservations',
        icon: CalendarDays,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'front_desk'],
        requiresProperty: true,
        minPlan: 'starter',
        keywords: 'booking reservations manifest',
      },
      {
        label: 'Digital Check-in',
        path: '/app/checkin',
        icon: UserCheck,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'guest'],
        minPlan: 'starter',
        badge: 'Live',
        keywords: 'digital checkin contactless',
      },
    ],
  },
  {
    title: 'Food and Beverage',
    roles: [...CLIENT_LEADERSHIP_ROLES, 'restaurant_pos', 'chef_kitchen', 'guest'],
    items: [
      {
        label: 'Restaurant POS',
        path: '/app/pos',
        icon: UtensilsCrossed,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'restaurant_pos', 'chef_kitchen', 'guest'],
        requiresProperty: true,
        minPlan: 'professional',
        keywords: 'pos dining tables menu orders',
      },
      {
        label: 'Kitchen Display (KOT)',
        path: '/app/kds',
        icon: Flame,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'chef_kitchen', 'restaurant_pos'],
        requiresProperty: true,
        minPlan: 'professional',
        badge: 'Realtime',
        keywords: 'kds kot kitchen orders prep',
      },
      {
        label: 'Banquets & Events',
        path: '/app/events',
        icon: PartyPopper,
        roles: [...CLIENT_LEADERSHIP_ROLES],
        requiresProperty: true,
        minPlan: 'professional',
        keywords: 'banquets events venues beo',
      },
      {
        label: 'Spa & Wellness',
        path: '/app/spa',
        icon: Sparkles,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'guest'],
        requiresProperty: true,
        minPlan: 'professional',
        keywords: 'spa wellness appointments',
      },
    ],
  },
  {
    title: 'Hotel Operations',
    roles: [
      ...CLIENT_LEADERSHIP_ROLES,
      'housekeeping',
      'maintenance',
      'security_gate',
      'security_staff',
      'front_desk',
      'transport',
      'transport_dispatcher',
      'driver',
      'transport_vendor',
    ],
    items: [
      {
        label: 'Housekeeping Board',
        path: '/app/housekeeping',
        icon: Sparkles,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'housekeeping'],
        requiresProperty: true,
        minPlan: 'starter',
        keywords: 'housekeeping cleaning turnover lost found',
      },
      {
        label: 'Maintenance Work Orders',
        path: '/app/maintenance',
        icon: Wrench,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'maintenance', 'housekeeping'],
        requiresProperty: true,
        minPlan: 'starter',
        keywords: 'maintenance tickets engineering sla',
      },
      {
        label: 'Gate Security & Access',
        path: '/app/security',
        icon: ShieldCheck,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'security_gate', 'security_staff'],
        requiresProperty: true,
        minPlan: 'professional',
        keywords: 'security gate visitor logs',
      },
      {
        label: 'Cloakroom / Luggage',
        path: '/app/cloakroom',
        icon: Luggage,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'security_gate', 'security_staff', 'housekeeping'],
        requiresProperty: true,
        minPlan: 'professional',
        keywords: 'cloakroom luggage baggage',
      },
      {
        label: 'Transport & Fleet',
        path: '/app/transport',
        icon: Truck,
        roles: [
          ...CLIENT_LEADERSHIP_ROLES,
          'transport',
          'transport_dispatcher',
          'driver',
          'transport_vendor',
        ],
        requiresProperty: true,
        minPlan: 'professional',
        keywords: 'transport fleet chauffeur trips',
      },
    ],
  },
  {
    title: 'Inventory and Procurement',
    roles: [...CLIENT_LEADERSHIP_ROLES, 'accountant'],
    items: [
      {
        label: 'Inventory & Procurement',
        path: '/app/inventory',
        icon: Boxes,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'accountant'],
        requiresProperty: true,
        minPlan: 'professional',
        keywords: 'inventory stock purchase orders',
      },
    ],
  },
  {
    title: 'Finance',
    roles: [...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'accountant'],
    items: [
      {
        label: 'Unified Folios',
        path: '/app/folios',
        icon: Receipt,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'front_desk', 'accountant'],
        requiresProperty: true,
        minPlan: 'starter',
        keywords: 'folios billing charges invoices',
      },
      {
        label: 'Billing & Cashiering',
        path: '/app/finance',
        icon: CreditCard,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'accountant'],
        requiresProperty: true,
        minPlan: 'professional',
        keywords: 'finance payments night audit ledger',
      },
    ],
  },
  {
    title: 'Revenue and Guest Relations',
    roles: [...CLIENT_LEADERSHIP_ROLES, 'hr', 'guest'],
    items: [
      {
        label: 'Dynamic Pricing',
        path: '/app/pricing',
        icon: TrendingUp,
        roles: [...CLIENT_LEADERSHIP_ROLES],
        requiresProperty: true,
        minPlan: 'enterprise',
        badge: 'AI',
        keywords: 'pricing rates revenue yield',
      },
      {
        label: 'OTA Channel Manager',
        path: '/app/channels',
        icon: Globe2,
        roles: [...CLIENT_LEADERSHIP_ROLES],
        requiresProperty: true,
        minPlan: 'enterprise',
        keywords: 'channels ota booking expedia',
      },
      {
        label: 'Loyalty & CRM',
        path: '/app/loyalty',
        icon: Award,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'hr', 'guest'],
        minPlan: 'professional',
        keywords: 'loyalty reviews crm guests',
      },
    ],
  },
  {
    title: 'Human Resources',
    roles: [...CLIENT_LEADERSHIP_ROLES, 'hr'],
    items: [
      {
        label: 'Staff & HR Roster',
        path: '/app/hr',
        icon: Users,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'hr'],
        minPlan: 'professional',
        keywords: 'hr staff attendance roster',
      },
    ],
  },
  {
    title: 'Corporate Management',
    roles: [...CLIENT_LEADERSHIP_ROLES, 'accountant', 'shareholder'],
    items: [
      {
        label: 'Executive Dashboards',
        path: '/app/corporate',
        icon: PieChart,
        roles: [...CLIENT_LEADERSHIP_ROLES, 'accountant'],
        minPlan: 'enterprise',
        keywords: 'corporate executive kpi portfolio',
      },
      {
        label: 'Shareholder Portal',
        path: '/app/shareholder',
        icon: FileSpreadsheet,
        roles: ['org_admin', 'president', 'ceo', 'shareholder'],
        minPlan: 'enterprise',
        badge: 'Read-Only',
        keywords: 'shareholder investor dividends filings',
      },
    ],
  },
  {
    title: 'Organization Settings',
    roles: CLIENT_LEADERSHIP_ROLES,
    items: [
      {
        label: 'Property & Org Settings',
        path: '/app/settings',
        icon: Settings,
        roles: CLIENT_LEADERSHIP_ROLES,
        minPlan: 'starter',
        keywords: 'settings policies subscription master options',
      },
      {
        label: 'Connectivity & Diagnostics',
        path: '/app/system-status',
        icon: Activity,
        roles: ['org_admin', 'property_manager', 'operations_director', 'ceo', 'president'],
        minPlan: 'enterprise',
        badge: 'Live',
        keywords: 'diagnostics status health api',
      },
    ],
  },
]

export const QUICK_JUMP_ROUTES = CLIENT_NAVIGATION_GROUPS.flatMap((group) =>
  group.items.map((item) => ({
    label: item.label,
    path: item.path,
    keywords: item.keywords || item.label.toLowerCase(),
    roles: item.roles,
  }))
)
