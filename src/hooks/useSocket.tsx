import { useEffect, useState, useCallback, useRef } from 'react'
import { io, Socket } from 'socket.io-client'

interface SocketContextType {
  socket: Socket | null
  connected: boolean
  emit: (event: string, ...args: any[]) => void
  on: (event: string, callback: Function) => void
  off: (event: string, callback?: Function) => void
}

export function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [connected, setConnected] = useState(false)
  const socketRef = useRef<Socket | null>(null)

  useEffect(() => {
    // Initialize socket connection
    const token = localStorage.getItem('token')

    const newSocket = io({
      auth: {
        token: token,
      },
      transports: ['websocket', 'polling'],
    })

    newSocket.on('connect', () => {
      console.log('Socket connected:', newSocket.id)
      setConnected(true)
    })

    newSocket.on('disconnect', () => {
      console.log('Socket disconnected')
      setConnected(false)
    })

    newSocket.on('connect_error', (error) => {
      console.error('Socket connection error:', error)
    })

    socketRef.current = newSocket
    setSocket(newSocket)

    return () => {
      newSocket.close()
    }
  }, [])

  const emit = useCallback((event: string, ...args: any[]) => {
    if (socketRef.current) {
      socketRef.current.emit(event, ...args)
    }
  }, [])

  const on = useCallback((event: string, callback: Function) => {
    if (socketRef.current) {
      socketRef.current.on(event, callback as any)
    }
  }, [])

  const off = useCallback((event: string, callback?: Function) => {
    if (socketRef.current) {
      if (callback) {
        socketRef.current.off(event, callback as any)
      } else {
        socketRef.current.off(event)
      }
    }
  }, [])

  return {
    socket,
    connected,
    emit,
    on,
    off,
  }
}

/**
 * Hook for Socket.io event listener
 * @param event - Event name
 * @param callback - Callback function
 */
export function useSocketEvent(event: string, callback: Function) {
  const { on, off } = useSocket()

  useEffect(() => {
    on(event, callback)

    return () => {
      off(event, callback)
    }
  }, [event, callback, on, off])
}

/**
 * Hook for emitting Socket.io events
 * @returns emit function
 */
export function useSocketEmit() {
  const { emit } = useSocket()
  return emit
}
