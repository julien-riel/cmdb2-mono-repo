import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { UserInfo, LoginCredentials } from '@/services/auth.service'
import { isAuthEnabled } from '@/config/auth.config'

interface AuthState {
  token: string | null
  refreshToken: string | null
  user: UserInfo | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  setTokens: (token: string, refreshToken: string) => void
  setUser: (user: UserInfo) => void
  login: (credentials: LoginCredentials) => Promise<void>
  logout: () => Promise<void>
  checkAuth: () => Promise<void>
  clearError: () => void
  hasPermission: (permission: string) => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      setTokens: (token, refreshToken) => set({ token, refreshToken, isAuthenticated: true }),

      setUser: (user) => set({ user }),

      login: async (credentials) => {
        set({ isLoading: true, error: null })
        try {
          const { authService } = await import('@/services/auth.service')
          const tokens = await authService.login(credentials)
          set({
            token: tokens.access_token,
            refreshToken: tokens.refresh_token,
            isAuthenticated: true,
          })

          // Récupérer les informations utilisateur
          const userInfo = await authService.getUserInfo(tokens.access_token)
          set({ user: userInfo, isLoading: false })
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Login failed',
            isLoading: false,
            isAuthenticated: false,
          })
          throw error
        }
      },

      logout: async () => {
        set({ isLoading: true })
        try {
          // Call logout service only for external cleanup (like Keycloak)
          const { authService } = await import('@/services/auth.service')
          await authService.logoutExternal()
        } finally {
          set({
            token: null,
            refreshToken: null,
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
          })
        }
      },

      checkAuth: async () => {
        // Si l'auth est désactivée, considérer l'utilisateur comme authentifié
        if (!isAuthEnabled()) {
          set({
            isAuthenticated: true,
            user: {
              id: 'no-auth',
              email: 'user@local',
              name: 'Local User',
              roles: ['Admin'],
              permissions: [
                'ci:create',
                'ci:read',
                'ci:update',
                'ci:delete',
                'class:manage',
                'relation:manage',
                'relation:create',
                'relation:read',
                'relation:update',
                'relation:delete',
              ],
            },
          })
          return
        }

        const { token } = get()
        if (!token) {
          set({ isAuthenticated: false })
          return
        }

        try {
          const { authService } = await import('@/services/auth.service')
          const userInfo = await authService.getUserInfo(token)
          set({ user: userInfo, isAuthenticated: true })
        } catch {
          set({ isAuthenticated: false, token: null, refreshToken: null })
        }
      },

      clearError: () => set({ error: null }),

      hasPermission: (permission: string) => {
        const { user } = get()
        return user?.permissions?.includes(permission) ?? false
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        token: state.token,
        refreshToken: state.refreshToken,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)
