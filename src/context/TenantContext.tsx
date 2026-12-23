import React, { createContext, useState, useEffect, useCallback, useRef } from 'react'
import { Organization, Property } from '@/types'
import { useQueryClient } from '@tanstack/react-query'
import { propertiesApi } from '@/api/endpoints/properties.api'
import { authApi } from '@/api/endpoints/auth.api'
import { useAuth } from '@/auth/useAuth'
import { wsManager } from '@/api/client/websocket'

const EMPTY_ORGANIZATION: Organization = {
  id: '',
  name: '',
  code: '',
  currency: 'USD',
  taxIdNumber: '',
  createdAt: '',
}

const EMPTY_PROPERTY: Property = {
  id: '',
  organizationId: '',
  name: '',
  code: '',
  type: 'hotel',
  address: '',
  city: '',
  state: '',
  country: '',
  postalCode: '',
  phone: '',
  email: '',
  checkInTime: '15:00',
  checkOutTime: '11:00',
  totalRooms: 0,
  activeRooms: 0,
  rating: 0,
  bannerImage: '',
  status: 'active',
}

export interface TenantContextType {
  activeOrg: Organization
  activeProperty: Property
  propertiesList: Property[]
  isLoadingProperties: boolean
  setActivePropertyById: (propertyId: string) => void
  refreshProperties: () => Promise<void>
}

export const TenantContext = createContext<TenantContextType | undefined>(undefined)

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient()
  const { user, activeTenant, isAuthenticated, tokens } = useAuth()
  const [activeOrg, setActiveOrg] = useState<Organization>(EMPTY_ORGANIZATION)
  const [propertiesList, setPropertiesList] = useState<Property[]>([])
  const [activeProperty, setActiveProperty] = useState<Property>(EMPTY_PROPERTY)
  const [isLoadingProperties, setIsLoadingProperties] = useState(false)
  const requestSeqRef = useRef(0)

  const loadAuthorizedProperties = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setActiveOrg(EMPTY_ORGANIZATION)
      setPropertiesList([])
      setActiveProperty(EMPTY_PROPERTY)
      return
    }

    const seq = ++requestSeqRef.current
    setIsLoadingProperties(true)

    try {
      const props = await propertiesApi.getProperties()
      if (seq !== requestSeqRef.current) {
        // Stale response from an obsolete session/tenant — discard
        return
      }

      const rawList = Array.isArray(props) ? props : ((props as any)?.data || (props as any)?.results || [])
      const mapped: Property[] = Array.isArray(rawList)
        ? rawList.map((p: any) => ({
            id: p.id,
            organizationId: p.organization || activeTenant?.id || user.organizationId || '',
            name: p.name,
            code: p.code,
            type: (p.property_type || 'HOTEL').toLowerCase() as any,
            address: p.address || '',
            city: p.city || '',
            state: p.state || '',
            country: p.country || '',
            postalCode: p.postal_code || '',
            phone: p.contact_phone || '',
            email: p.contact_email || '',
            checkInTime: p.check_in_time || '15:00',
            checkOutTime: p.check_out_time || '11:00',
            totalRooms: p.total_rooms ?? p.totalRooms ?? 0,
            activeRooms: p.active_rooms ?? p.activeRooms ?? 0,
            rating: p.rating ?? 0,
            bannerImage: p.banner_image || p.bannerImage || '',
            status: (p.status || 'active') as any,
          }))
        : []

      setPropertiesList(mapped)

      const savedPropId =
        localStorage.getItem('omni_active_property_id') || localStorage.getItem('hms_active_property_id')
      const authorizedMatch = mapped.find(
        (p) => p.id === savedPropId || p.code?.toLowerCase() === savedPropId?.toLowerCase()
      )
      const nextProperty = authorizedMatch || mapped[0] || EMPTY_PROPERTY
      setActiveProperty(nextProperty)

      setActiveOrg({
        id: activeTenant?.id || user.organizationId || nextProperty.organizationId || '',
        name: activeTenant?.name || user.organizationName || rawList[0]?.organization_name || '',
        code: activeTenant?.slug || activeTenant?.code || '',
        currency: 'USD',
        createdAt: '',
      })
    } catch {
      if (seq !== requestSeqRef.current) return
      setPropertiesList([])
      setActiveProperty(EMPTY_PROPERTY)
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoadingProperties(false)
      }
    }
  }, [isAuthenticated, user, activeTenant])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) {
        void loadAuthorizedProperties()
      }
    })
    return () => {
      active = false
    }
  }, [loadAuthorizedProperties])

  useEffect(() => {
    const handleSessionCleared = () => {
      requestSeqRef.current++
      setActiveOrg(EMPTY_ORGANIZATION)
      setPropertiesList([])
      setActiveProperty(EMPTY_PROPERTY)
    }
    window.addEventListener('omni_session_cleared', handleSessionCleared)
    return () => window.removeEventListener('omni_session_cleared', handleSessionCleared)
  }, [])

  useEffect(() => {
    if (activeOrg.id) {
      localStorage.setItem('hms_active_org_id', activeOrg.id)
    } else {
      localStorage.removeItem('hms_active_org_id')
    }
    if (activeProperty.id) {
      localStorage.setItem('omni_active_property_id', activeProperty.id)
      localStorage.setItem('hms_active_property_id', activeProperty.id)
    } else {
      localStorage.removeItem('omni_active_property_id')
      localStorage.removeItem('hms_active_property_id')
    }
  }, [activeOrg.id, activeProperty.id])

  const setActivePropertyById = useCallback(
    (propertyId: string) => {
      // Strictly validate against authorized propertiesList
      const match = propertiesList.find((p) => p.id === propertyId)
      if (!match) {
        return
      }

      void queryClient.cancelQueries()
      setActiveProperty(match)
      localStorage.setItem('omni_active_property_id', match.id)
      localStorage.setItem('hms_active_property_id', match.id)
      void authApi.switchProperty(match.id).catch(() => {})
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' })
      queryClient.invalidateQueries()

      // Reconnect WebSockets for the newly selected property
      wsManager.disconnect()
      wsManager.connect(tokens?.access)
      window.dispatchEvent(new CustomEvent('omni_property_changed', { detail: match.id }))
    },
    [propertiesList, queryClient, tokens?.access]
  )

  return (
    <TenantContext.Provider
      value={{
        activeOrg,
        activeProperty,
        propertiesList,
        isLoadingProperties,
        setActivePropertyById,
        refreshProperties: loadAuthorizedProperties,
      }}
    >
      {children}
    </TenantContext.Provider>
  )
}
