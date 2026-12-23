import { useEffect, useState, useCallback, useContext, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { wsManager, WsConnectionStatus } from '@/api/client/websocket'
import { TenantContext } from '@/context/TenantContext'

export interface WebSocketEvent<T = any> {
  type: 'KOT_ORDER_FIRED' | 'KOT_STATUS_CHANGED' | 'ROOM_STATUS_CHANGED' | 'GUEST_CHECKED_IN' | string
  data: T
}

function getChannelsForProperty(propertyId: string): string[] {
  if (!propertyId) return []
  return [
    `property_${propertyId}`,
    `kot_${propertyId}`,
    `room_status_${propertyId}`,
    `frontdesk_${propertyId}`,
    `housekeeping_${propertyId}`,
    `dining_${propertyId}`,
    `notifications_property_${propertyId}`,
  ]
}

export function useHotelWebSocket(explicitPropertyId?: string) {
  const queryClient = useQueryClient()
  const tenantContext = useContext(TenantContext)
  const propertyId = explicitPropertyId || tenantContext?.activeProperty?.id || ''
  const [isConnected, setIsConnected] = useState(() => wsManager.getStatus() === 'connected')
  const [lastMessage, setLastMessage] = useState<WebSocketEvent | null>(null)
  const lastEventRef = useRef<string>('')

  const handleDomainInvalidation = useCallback(
    (eventType: string) => {
      if (!propertyId) return
      const upper = eventType.toUpperCase()
      if (upper.includes('KOT') || upper.includes('DINING')) {
        void queryClient.invalidateQueries({ queryKey: ['kot', propertyId] })
        void queryClient.invalidateQueries({ queryKey: ['dining-orders', propertyId] })
        void queryClient.invalidateQueries({ queryKey: ['dining-tables', propertyId] })
      }
      if (upper.includes('ROOM') || upper.includes('HOUSEKEEPING')) {
        void queryClient.invalidateQueries({ queryKey: ['rooms', propertyId] })
        void queryClient.invalidateQueries({ queryKey: ['housekeeping', propertyId] })
      }
      if (upper.includes('CHECKED_IN') || upper.includes('CHECKED_OUT') || upper.includes('RESERVATION') || upper.includes('FRONTDESK')) {
        void queryClient.invalidateQueries({ queryKey: ['reservations', propertyId] })
        void queryClient.invalidateQueries({ queryKey: ['arrivals', propertyId] })
        void queryClient.invalidateQueries({ queryKey: ['departures', propertyId] })
        void queryClient.invalidateQueries({ queryKey: ['in-house', propertyId] })
      }
    },
    [propertyId, queryClient]
  )

  useEffect(() => {
    const handleStatus = (e: Event) => {
      const detail = (e as CustomEvent<WsConnectionStatus>).detail
      setIsConnected(detail === 'connected')
      if (detail === 'connected' && propertyId) {
        wsManager.requestReplay('kot', propertyId)
      }
    }

    window.addEventListener('hms_ws_status', handleStatus)

    const channels = getChannelsForProperty(propertyId)
    const unsubscribes = channels.map((channel) =>
      wsManager.subscribe(channel, (rawPayload) => {
        const payload = (rawPayload || {}) as Record<string, unknown>
        const eventType = String(payload.event || payload.type || payload.event_type || channel)
        const eventId = String(payload.eventId || payload.event_id || '')
        if (eventId && lastEventRef.current === eventId) {
          return
        }
        if (eventId) {
          lastEventRef.current = eventId
        }
        const normalizedEvent: WebSocketEvent = {
          type: eventType,
          data: payload.data ?? payload,
        }
        setLastMessage(normalizedEvent)
        handleDomainInvalidation(eventType)
      })
    )

    const handlePropertyChanged = () => {
      if (propertyId) {
        wsManager.requestReplay('kot', propertyId)
      }
    }
    window.addEventListener('omni_property_changed', handlePropertyChanged)

    return () => {
      unsubscribes.forEach((unsub) => unsub())
      window.removeEventListener('hms_ws_status', handleStatus)
      window.removeEventListener('omni_property_changed', handlePropertyChanged)
    }
  }, [propertyId, handleDomainInvalidation])

  return { isConnected, lastMessage }
}

export function useWebSocket<T = unknown>(channel: string, onMessage?: (data: T) => void) {
  const [lastMessage, setLastMessage] = useState<T | null>(null)
  const [connectionStatus, setConnectionStatus] = useState<WsConnectionStatus>(() => wsManager.getStatus())

  useEffect(() => {
    const handleStatus = (e: Event) => {
      const customEvent = e as CustomEvent<WsConnectionStatus>
      setConnectionStatus(customEvent.detail)
    }

    window.addEventListener('hms_ws_status', handleStatus)

    const unsubscribe = wsManager.subscribe(channel, (data) => {
      setLastMessage(data as T)
      if (onMessage) {
        onMessage(data as T)
      }
    })

    return () => {
      unsubscribe()
      window.removeEventListener('hms_ws_status', handleStatus)
    }
  }, [channel, onMessage])

  const sendMessage = useCallback(
    (data: unknown) => {
      wsManager.send(channel, data)
    },
    [channel]
  )

  return {
    lastMessage,
    connectionStatus,
    sendMessage,
  }
}
