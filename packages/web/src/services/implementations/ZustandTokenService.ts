import type { TokenService, UserService, UserInfo } from '../contracts/TokenService'

/**
 * Zustand-based implementation of TokenService
 * This implementation bridges the contract with the actual Zustand store
 */
export class ZustandTokenService implements TokenService, UserService {
  private getAuthStore() {
    // Use dynamic import to avoid circular dependencies
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useAuthStore } = require('@/stores/authStore')
    return useAuthStore
  }

  getToken(): string | null {
    return this.getAuthStore().getState().token
  }

  getRefreshToken(): string | null {
    return this.getAuthStore().getState().refreshToken
  }

  setTokens(accessToken: string, refreshToken: string): void {
    this.getAuthStore().getState().setTokens(accessToken, refreshToken)
  }

  async logout(): Promise<void> {
    await this.getAuthStore().getState().logout()
  }

  getCurrentUser(): UserInfo | null {
    return this.getAuthStore().getState().user
  }

  setUser(user: UserInfo): void {
    this.getAuthStore().getState().setUser(user)
  }

  hasPermission(permission: string): boolean {
    return this.getAuthStore().getState().hasPermission(permission)
  }
}
