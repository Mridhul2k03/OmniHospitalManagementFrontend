import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { SubscriptionTier, SubscriptionPlanDetails } from '@/types'
import { useToast } from '@/components/ui/toast'
import { apiClient } from '@/api/client/axios'
import { useAuth } from '@/auth/useAuth'

export const SUBSCRIPTION_PLANS: Record<SubscriptionTier, SubscriptionPlanDetails> = {
  starter: {
    id: 'starter',
    name: 'Starter Boutique',
    tagline: 'Essential PMS, front office & room operations for independent hotels',
    monthlyPrice: 199,
    annualPrice: 159,
    maxProperties: 1,
    maxRooms: 50,
    allowedModules: [
      'dashboard',
      'frontdesk',
      'rooms',
      'reservations',
      'checkin',
      'housekeeping',
      'maintenance',
      'folios',
      'settings',
    ],
    features: [
      'Front Desk & Room Availability Matrix',
      'Guest Check-In & Folio Cashiering',
      'Housekeeping Cleanliness Queue',
      'Maintenance Work Orders',
    ],
  },
  professional: {
    id: 'professional',
    name: 'Professional Resort',
    tagline: 'Multi-outlet dining, events, spa & logistics for full-service resorts',
    monthlyPrice: 499,
    annualPrice: 399,
    maxProperties: 5,
    maxRooms: 500,
    isPopular: true,
    allowedModules: [
      'dashboard',
      'frontdesk',
      'rooms',
      'reservations',
      'checkin',
      'housekeeping',
      'maintenance',
      'folios',
      'finance',
      'settings',
      'pos',
      'kds',
      'events',
      'spa',
      'inventory',
      'transport',
      'security',
      'cloakroom',
      'hr',
      'loyalty',
    ],
    features: [
      'Everything in Starter',
      'Restaurant POS & Kitchen Display (KOT)',
      'Banquets, Events & Spa Wellness',
      'Inventory, Transport & Gate Security',
    ],
  },
  enterprise: {
    id: 'enterprise',
    name: 'Global Enterprise',
    tagline: 'Multi-property portfolio, dynamic pricing, OTA & investor portal',
    monthlyPrice: 1299,
    annualPrice: 999,
    maxProperties: 999,
    maxRooms: 9999,
    allowedModules: [
      'dashboard',
      'frontdesk',
      'rooms',
      'reservations',
      'checkin',
      'housekeeping',
      'maintenance',
      'folios',
      'finance',
      'settings',
      'pos',
      'kds',
      'events',
      'spa',
      'inventory',
      'transport',
      'security',
      'cloakroom',
      'hr',
      'loyalty',
      'pricing',
      'channels',
      'corporate',
      'shareholder',
      'system-status',
    ],
    features: [
      'Everything in Professional',
      'Dynamic Pricing & OTA Channel Manager',
      'Executive Cross-Property Portfolio Dashboards',
      'Read-Only Shareholder Relations Portal',
    ],
  },
}

const TIER_HIERARCHY: Record<SubscriptionTier, number> = {
  starter: 1,
  professional: 2,
  enterprise: 3,
}

export function normalizeSubscriptionTier(rawTier?: string | null): SubscriptionTier {
  const normalized = (rawTier || '').trim().toLowerCase()
  if (normalized === 'enterprise' || normalized === 'professional' || normalized === 'starter') {
    return normalized
  }
  return 'starter'
}

export interface SubscriptionContextType {
  currentPlan: SubscriptionTier
  subscriptionStatus: string | null
  planDetails: SubscriptionPlanDetails
  enabledModules: string[]
  isFeatureAllowed: (minPlan?: SubscriptionTier) => boolean
  canManageSubscription: boolean
  upgradePlan: (newPlan: SubscriptionTier) => Promise<void>
  isUpdatingPlan: boolean
  isUpgradeModalOpen: boolean
  openUpgradeModal: (featureName?: string, requiredPlan?: SubscriptionTier) => void
  closeUpgradeModal: () => void
  upgradeModalContext: { featureName: string; requiredPlan: SubscriptionTier } | null
}

export const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined)

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { success, error: toastError } = useToast()
  const { activeTenant, hasRole, isAuthenticated } = useAuth()
  const [isUpdatingPlan, setIsUpdatingPlan] = useState(false)

  const [overrideTier, setOverrideTier] = useState<SubscriptionTier | null>(() => {
    const saved = localStorage.getItem('hms_subscription_plan')
    if (saved) {
      return normalizeSubscriptionTier(saved)
    }
    return null
  })

  useEffect(() => {
    const handleClear = () => setOverrideTier(null)
    window.addEventListener('omni_session_cleared', handleClear)
    return () => window.removeEventListener('omni_session_cleared', handleClear)
  }, [])

  const currentPlan: SubscriptionTier = activeTenant?.subscription_tier
    ? normalizeSubscriptionTier(activeTenant.subscription_tier)
    : overrideTier || 'starter'

  const subscriptionStatus = isAuthenticated ? (activeTenant?.subscription_status || 'active') : null

  const canManageSubscription = hasRole(['org_admin', 'president', 'ceo'])

  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false)
  const [upgradeModalContext, setUpgradeModalContext] = useState<{
    featureName: string
    requiredPlan: SubscriptionTier
  } | null>(null)

  const isFeatureAllowed = useCallback(
    (minPlan?: SubscriptionTier): boolean => {
      if (!minPlan) return true
      return TIER_HIERARCHY[currentPlan] >= TIER_HIERARCHY[minPlan]
    },
    [currentPlan]
  )

  const upgradePlan = useCallback(
    async (newPlan: SubscriptionTier) => {
      if (!canManageSubscription) {
        toastError('Permission Denied', 'Only an Organization Admin or Executive can change the subscription plan.')
        return
      }

      setIsUpdatingPlan(true)
      try {
        await apiClient.post('/organizations/switch-plan/', {
          subscription_tier: newPlan.toUpperCase(),
        })
        setOverrideTier(newPlan)
        localStorage.setItem('hms_subscription_plan', newPlan)
        success(
          'Subscription Plan Updated',
          `Organization plan updated to ${SUBSCRIPTION_PLANS[newPlan].name}.`
        )
        setIsUpgradeModalOpen(false)
      } catch (err: unknown) {
        const msg =
          (err as { error?: { message?: string }; message?: string })?.error?.message ||
          (err as { message?: string })?.message ||
          'Unable to update subscription plan on server.'
        toastError('Plan Change Failed', msg)
      } finally {
        setIsUpdatingPlan(false)
      }
    },
    [canManageSubscription, success, toastError]
  )

  const openUpgradeModal = useCallback(
    (featureName: string = 'Premium Feature', requiredPlan: SubscriptionTier = 'professional') => {
      setUpgradeModalContext({ featureName, requiredPlan })
      setIsUpgradeModalOpen(true)
    },
    []
  )

  const closeUpgradeModal = useCallback(() => {
    setIsUpgradeModalOpen(false)
    setUpgradeModalContext(null)
  }, [])

  const planDetails = SUBSCRIPTION_PLANS[currentPlan]

  return (
    <SubscriptionContext.Provider
      value={{
        currentPlan,
        subscriptionStatus,
        planDetails,
        enabledModules: planDetails.allowedModules,
        isFeatureAllowed,
        canManageSubscription,
        upgradePlan,
        isUpdatingPlan,
        isUpgradeModalOpen,
        openUpgradeModal,
        closeUpgradeModal,
        upgradeModalContext,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  )
}

export const useSubscription = (): SubscriptionContextType => {
  const context = useContext(SubscriptionContext)
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider')
  }
  return context
}
