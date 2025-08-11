/**
 * Token service contract for dependency injection
 * This interface defines the contract for token management without coupling to Zustand
 */
export interface TokenService {
  /**
   * Get the current access token
   */
  getToken(): string | null

  /**
   * Get the current refresh token
   */
  getRefreshToken(): string | null

  /**
   * Set new authentication tokens
   */
  setTokens(accessToken: string, refreshToken: string): void

  /**
   * Clear all tokens and logout
   */
  logout(): Promise<void>
}

/**
 * User information interface
 */
export interface UserInfo {
  id: string
  email: string
  name?: string
  roles: string[]
  permissions: string[]
}

/**
 * User service contract for dependency injection
 */
export interface UserService {
  /**
   * Get current user information
   */
  getCurrentUser(): UserInfo | null

  /**
   * Set current user information
   */
  setUser(user: UserInfo): void

  /**
   * Check if user has a specific permission
   */
  hasPermission(permission: string): boolean
}
