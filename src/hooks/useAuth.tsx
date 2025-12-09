import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useSocket } from './useSocket'

interface User {
  id: string
  username: string
  role: string
  active: boolean
  twoFactorAuth: boolean
}

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  setUser: (user: User) => void
  setToken: (token: string) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,

      login: async (username: string, password: string) => {
        // TODO: Implement actual login logic
        // This should emit socket event or make API call
        console.log('Login:', username, password)
      },

      logout: () => {
        set({ user: null, token: null, isAuthenticated: false })
        localStorage.removeItem('token')
      },

      setUser: (user: User) => {
        set({ user, isAuthenticated: true })
      },

      setToken: (token: string) => {
        set({ token, isAuthenticated: true })
        localStorage.setItem('token', token)
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)

/**
 * Hook for authentication
 */
export function useAuth() {
  const { user, token, isAuthenticated, login, logout, setUser, setToken } = useAuthStore()
  const { emit, on } = useSocket()

  const loginWithSocket = async (username: string, password: string) => {
    return new Promise<void>((resolve, reject) => {
      emit('login', { username, password }, (response: any) => {
        if (response.ok) {
          setUser(response.data.user)
          setToken(response.data.token)
          resolve()
        } else {
          reject(new Error(response.msg || 'Login failed'))
        }
      })
    })
  }

  const setupUser = async () => {
    if (!isAuthenticated || !token) {
      return
    }

    // Get user info from server
    emit('getUser', (response: any) => {
      if (response.ok) {
        setUser(response.data)
      }
    })
  }

  return {
    user,
    token,
    isAuthenticated,
    login: loginWithSocket,
    logout,
    setupUser,
  }
}

/**
 * Hook to protect routes (require authentication)
 */
export function useRequireAuth() {
  const { isAuthenticated } = useAuth()
  return isAuthenticated
}
