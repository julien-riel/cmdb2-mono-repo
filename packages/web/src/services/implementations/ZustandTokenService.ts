import type { TokenService, UserService, UserInfo } from '../contracts/TokenService'
import { useAuthStore } from '@/stores/authStore'

/**
 * Zustand-based implementation of TokenService
 * This implementation bridges the contract with the actual Zustand store
 */
export class ZustandTokenService implements TokenService, UserService {
  getToken(): string | null {
    return useAuthStore.getState().token
  }

  getRefreshToken(): string | null {
    return useAuthStore.getState().refreshToken
  }

  setTokens(accessToken: string, refreshToken: string): void {
    useAuthStore.getState().setTokens(accessToken, refreshToken)
  }

  async logout(): Promise<void> {
    await useAuthStore.getState().logout()
  }

  getCurrentUser(): UserInfo | null {
    return useAuthStore.getState().user
  }

  setUser(user: UserInfo): void {
    useAuthStore.getState().setUser(user)
  }

  hasPermission(permission: string): boolean {
    return useAuthStore.getState().hasPermission(permission)
  }
}
