import { ENV } from '@/app/config/env'

type MessageCallback = (data: unknown) => void

export type WsConnectionStatus = 'connected' | 'disconnected' | 'connecting' | 'error'

const MAX_SEEN_EVENTS = 500
const BASE_RECONNECT_MS = 3000
const MAX_RECONNECT_MS = 30000
const HEARTBEAT_INTERVAL_MS = 25000

class WebSocketManager {
  private socket: WebSocket | null = null
  private subscribers: Map<string, Set<MessageCallback>> = new Map()
  private subscribedChannels: Set<string> = new Set()
  private seenEventIds: Set<string> = new Set()
  private seenEventOrder: string[] = []
  private lastSequenceByChannel: Map<string, number> = new Map()
  private reconnectAttempts = 0
  private maxReconnectAttempts = 8
  private reconnectTimer: number | null = null
  private heartbeatTimer: number | null = null
  private manualDisconnect = false
  private authToken?: string
  private status: WsConnectionStatus = 'disconnected'

  public getStatus(): WsConnectionStatus {
    return this.status
  }

  public getLastSequence(channel: string): number {
    return this.lastSequenceByChannel.get(channel) || 0
  }

  private setStatus(next: WsConnectionStatus) {
    this.status = next
    window.dispatchEvent(new CustomEvent('hms_ws_status', { detail: next }))
  }

  public connect(token?: string) {
    if (token) {
      this.authToken = token
    }
    this.manualDisconnect = false

    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return
    }

    const storedToken =
      this.authToken ||
      localStorage.getItem('omni_access_token') ||
      localStorage.getItem('hms_access_token') ||
      undefined

    const protocols = storedToken ? [`bearer.${storedToken}`] : undefined
    this.setStatus('connecting')

    try {
      this.socket = protocols
        ? new WebSocket(ENV.WS_BASE_URL, protocols)
        : new WebSocket(ENV.WS_BASE_URL)

      this.socket.onopen = () => {
        this.reconnectAttempts = 0
        this.setStatus('connected')
        this.startHeartbeat()
        // Re-subscribe any active channels on reconnect
        this.subscribedChannels.forEach((channel) => {
          this.sendFrame({ action: 'subscribe', channel })
        })
      }

      this.socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as Record<string, unknown>
          const channel = String(parsed.channel || parsed.type || 'global')
          const payload = (parsed.payload ?? parsed.data ?? parsed) as Record<string, unknown>

          // Deduplicate event IDs and acknowledge receipt to HMOSGatewayConsumer
          const eventId =
            (typeof parsed.eventId === 'string' && parsed.eventId) ||
            (typeof payload?.event_id === 'string' && (payload.event_id as string)) ||
            (typeof payload?.eventId === 'string' && (payload.eventId as string)) ||
            ''

          if (eventId) {
            if (this.seenEventIds.has(eventId)) {
              return
            }
            this.recordSeenEvent(eventId)
            this.sendFrame({ action: 'ack', eventId })
          }

          const seq = Number(parsed.sequence ?? payload?.sequenceNumber ?? payload?.sequence ?? 0)
          if (seq > 0) {
            const prev = this.lastSequenceByChannel.get(channel) || 0
            if (seq > prev) {
              this.lastSequenceByChannel.set(channel, seq)
            }
          }

          const callbacks = this.subscribers.get(channel)
          if (callbacks) {
            callbacks.forEach((cb) => cb(payload))
          }

          // Also notify global wildcard subscribers
          const globalCallbacks = this.subscribers.get('*')
          if (globalCallbacks) {
            globalCallbacks.forEach((cb) => cb({ channel, payload }))
          }
        } catch {
          // Ignore malformed or keepalive frames
        }
      }

      this.socket.onerror = () => {
        this.setStatus('error')
      }

      this.socket.onclose = () => {
        this.stopHeartbeat()
        this.setStatus('disconnected')
        if (!this.manualDisconnect) {
          this.scheduleReconnect()
        }
      }
    } catch {
      this.setStatus('error')
      if (!this.manualDisconnect) {
        this.scheduleReconnect()
      }
    }
  }

  private recordSeenEvent(eventId: string) {
    this.seenEventIds.add(eventId)
    this.seenEventOrder.push(eventId)
    if (this.seenEventOrder.length > MAX_SEEN_EVENTS) {
      const oldest = this.seenEventOrder.shift()
      if (oldest) {
        this.seenEventIds.delete(oldest)
      }
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat()
    this.heartbeatTimer = window.setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.sendFrame({ action: 'ping' })
      }
    }, HEARTBEAT_INTERVAL_MS)
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      return
    }
    this.reconnectAttempts++
    const exponential = Math.min(
      MAX_RECONNECT_MS,
      BASE_RECONNECT_MS * Math.pow(2, this.reconnectAttempts - 1)
    )
    const jitter = Math.floor(Math.random() * 500)
    this.reconnectTimer = window.setTimeout(() => {
      this.connect()
    }, exponential + jitter)
  }

  public sendFrame(frame: Record<string, unknown>) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(frame))
    }
  }

  public requestReplay(channel: string, propertyId?: string) {
    const since = this.getLastSequence(channel)
    this.sendFrame({
      action: 'replay',
      channel,
      since,
      ...(propertyId ? { propertyId } : {}),
    })
  }

  public subscribe(channel: string, callback: MessageCallback) {
    if (!this.subscribers.has(channel)) {
      this.subscribers.set(channel, new Set())
    }
    this.subscribers.get(channel)!.add(callback)

    if (channel !== '*' && channel !== 'system' && !this.subscribedChannels.has(channel)) {
      this.subscribedChannels.add(channel)
      this.sendFrame({ action: 'subscribe', channel })
    }

    return () => {
      const callbacks = this.subscribers.get(channel)
      if (callbacks) {
        callbacks.delete(callback)
        if (callbacks.size === 0) {
          this.subscribers.delete(channel)
          if (this.subscribedChannels.has(channel)) {
            this.subscribedChannels.delete(channel)
            this.sendFrame({ action: 'unsubscribe', channel })
          }
        }
      }
    }
  }

  public send(channel: string, data: unknown) {
    this.sendFrame({ channel, data })
  }

  public disconnect() {
    this.manualDisconnect = true
    this.authToken = undefined
    this.stopHeartbeat()
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.socket) {
      try {
        this.socket.close()
      } catch {
        // Ignore close errors
      }
      this.socket = null
    }
    this.setStatus('disconnected')
  }
}

export const wsManager = new WebSocketManager()
