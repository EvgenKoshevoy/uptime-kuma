import { create } from 'zustand'

export interface Monitor {
  id: string
  userId: string
  name: string
  description: string
  type: string
  url: string
  interval: number
  active: boolean
  parent: string | null
  tags: string[]
  notificationIdList: string[]
  createdAt: number
  updatedAt: number
}

export interface Heartbeat {
  id: string
  monitorId: string
  status: number // 0=down, 1=up, 2=pending, 3=maintenance
  time: number
  msg: string
  ping: number | null
  important: boolean
  duration: number
}

interface MonitorState {
  monitors: Record<string, Monitor>
  heartbeats: Record<string, Heartbeat[]>
  loading: boolean
  error: string | null

  // Actions
  setMonitors: (monitors: Monitor[]) => void
  addMonitor: (monitor: Monitor) => void
  updateMonitor: (id: string, updates: Partial<Monitor>) => void
  deleteMonitor: (id: string) => void
  setHeartbeats: (monitorId: string, heartbeats: Heartbeat[]) => void
  addHeartbeat: (heartbeat: Heartbeat) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  clearAll: () => void
}

export const useMonitorStore = create<MonitorState>((set, get) => ({
  monitors: {},
  heartbeats: {},
  loading: false,
  error: null,

  setMonitors: (monitors) => {
    const monitorsMap = monitors.reduce((acc, monitor) => {
      acc[monitor.id] = monitor
      return acc
    }, {} as Record<string, Monitor>)

    set({ monitors: monitorsMap })
  },

  addMonitor: (monitor) => {
    set((state) => ({
      monitors: {
        ...state.monitors,
        [monitor.id]: monitor,
      },
    }))
  },

  updateMonitor: (id, updates) => {
    set((state) => ({
      monitors: {
        ...state.monitors,
        [id]: {
          ...state.monitors[id],
          ...updates,
        },
      },
    }))
  },

  deleteMonitor: (id) => {
    set((state) => {
      const { [id]: _, ...rest } = state.monitors
      const { [id]: __, ...restHeartbeats } = state.heartbeats
      return {
        monitors: rest,
        heartbeats: restHeartbeats,
      }
    })
  },

  setHeartbeats: (monitorId, heartbeats) => {
    set((state) => ({
      heartbeats: {
        ...state.heartbeats,
        [monitorId]: heartbeats,
      },
    }))
  },

  addHeartbeat: (heartbeat) => {
    set((state) => {
      const existing = state.heartbeats[heartbeat.monitorId] || []
      return {
        heartbeats: {
          ...state.heartbeats,
          [heartbeat.monitorId]: [heartbeat, ...existing].slice(0, 100), // Keep last 100
        },
      }
    })
  },

  setLoading: (loading) => set({ loading }),

  setError: (error) => set({ error }),

  clearAll: () => set({ monitors: {}, heartbeats: {}, loading: false, error: null }),
}))

/**
 * Hook to get monitors as array
 */
export function useMonitors() {
  const monitors = useMonitorStore((state) => state.monitors)
  return Object.values(monitors)
}

/**
 * Hook to get a specific monitor
 */
export function useMonitor(id: string) {
  return useMonitorStore((state) => state.monitors[id])
}

/**
 * Hook to get heartbeats for a monitor
 */
export function useHeartbeats(monitorId: string) {
  return useMonitorStore((state) => state.heartbeats[monitorId] || [])
}

/**
 * Hook to get latest heartbeat for a monitor
 */
export function useLatestHeartbeat(monitorId: string) {
  const heartbeats = useHeartbeats(monitorId)
  return heartbeats[0] || null
}

/**
 * Hook to get monitor status
 */
export function useMonitorStatus(monitorId: string) {
  const latestHeartbeat = useLatestHeartbeat(monitorId)

  if (!latestHeartbeat) {
    return {
      status: 2, // PENDING
      statusName: 'PENDING',
      ping: null,
    }
  }

  const statusNames = ['DOWN', 'UP', 'PENDING', 'MAINTENANCE']

  return {
    status: latestHeartbeat.status,
    statusName: statusNames[latestHeartbeat.status] || 'UNKNOWN',
    ping: latestHeartbeat.ping,
    time: latestHeartbeat.time,
  }
}
