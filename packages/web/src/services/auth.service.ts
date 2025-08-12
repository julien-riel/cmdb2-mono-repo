import { authConfig, isKeycloakAuth, isMockAuth, isAuthEnabled } from '@/config/auth.config'
import type { TokenService, UserInfo } from './contracts/TokenService'
import { getTokenService } from './ServiceContainer'

/**
 * User credentials for authentication
 */
export interface LoginCredentials {
  /** User email address */
  email: string
  /** User password */
  password: string
}

/**
 * Authentication tokens returned after successful login
 */
export interface AuthTokens {
  /** JWT access token for API requests */
  access_token: string
  /** Refresh token for obtaining new access tokens */
  refresh_token: string
  /** Token expiration time in seconds (optional) */
  expires_in?: number
}

export type { UserInfo } from './contracts/TokenService'

/**
 * Authentication service handling login, logout, and token management
 * Supports multiple auth modes: Keycloak, mock, and disabled
 */
class AuthService {
  private tokenService: TokenService

  /**
   * Create an AuthService instance
   * @param tokenService - Optional token service for dependency injection (defaults to container service)
   */
  constructor(tokenService?: TokenService) {
    this.tokenService = tokenService || getTokenService()
  }

  /**
   * Authenticate user with provided credentials
   * Routes to appropriate auth provider based on configuration
   * @param credentials - User login credentials
   * @returns Promise resolving to authentication tokens
   * @throws Error if authentication is disabled or fails
   */
  async login(credentials: LoginCredentials): Promise<AuthTokens> {
    if (!isAuthEnabled()) {
      throw new Error('Authentication is disabled')
    }

    if (isMockAuth()) {
      return this.mockLogin(credentials)
    }

    if (isKeycloakAuth()) {
      return this.keycloakLogin(credentials)
    }

    throw new Error('Invalid authentication mode')
  }

  /**
   * Log out the current user
   * Performs external logout (Keycloak) first, then clears local tokens
   * @returns Promise that resolves when logout is complete
   */
  async logout(): Promise<void> {
    // Call external logout first (Keycloak, etc.)
    await this.logoutExternal()
    // Then clear local tokens
    await this.tokenService.logout()
  }

  async logoutExternal(): Promise<void> {
    if (isKeycloakAuth()) {
      await this.keycloakLogout()
    }
  }

  async getUserInfo(token: string): Promise<UserInfo> {
    if (isMockAuth()) {
      return this.getMockUserInfo()
    }

    if (isKeycloakAuth()) {
      return this.getKeycloakUserInfo(token)
    }

    throw new Error('Invalid authentication mode')
  }

  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    if (isMockAuth()) {
      return this.mockRefreshToken()
    }

    if (isKeycloakAuth()) {
      return this.keycloakRefreshToken(refreshToken)
    }

    throw new Error('Invalid authentication mode')
  }

  parseJwt(token: string): any {
    try {
      const parts = token.split('.')
      if (parts.length !== 3) return null

      const base64Url = parts[1]
      if (!base64Url) return null

      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      )
      return JSON.parse(jsonPayload)
    } catch {
      return null
    }
  }

  extractRolesFromToken(token: string): string[] {
    const payload = this.parseJwt(token)
    if (!payload) return []

    // Keycloak stocke les rôles dans realm_access.roles et resource_access
    const realmRoles = payload.realm_access?.roles || []
    const clientRoles = payload.resource_access?.[authConfig.keycloak?.clientId || '']?.roles || []

    return [...new Set([...realmRoles, ...clientRoles])]
  }

  // Mock Authentication Methods
  private async mockLogin(credentials: LoginCredentials): Promise<AuthTokens> {
    // Simuler un délai réseau
    await new Promise((resolve) => setTimeout(resolve, 500))

    if (!credentials.email || !credentials.password) {
      throw new Error('Email and password are required')
    }

    // Créer un token mock
    const mockToken = btoa(
      JSON.stringify({
        sub: 'mock-user-id',
        email: authConfig.mock?.email,
        roles: authConfig.mock?.roles,
        exp: Date.now() / 1000 + 3600, // Expire dans 1 heure
      })
    )

    return {
      access_token: `mock.${mockToken}.signature`,
      refresh_token: `mock-refresh-${mockToken}`,
      expires_in: 3600,
    }
  }

  private async mockRefreshToken(): Promise<AuthTokens> {
    return this.mockLogin({ email: authConfig.mock?.email || '', password: 'mock' })
  }

  private getMockUserInfo(): UserInfo {
    return {
      id: 'mock-user-id',
      email: authConfig.mock?.email || 'admin@cmdb.local',
      name: 'Mock User',
      roles: authConfig.mock?.roles || ['Admin'],
      permissions: this.getRolePermissions(authConfig.mock?.roles || ['Admin']),
    }
  }

  // Keycloak Authentication Methods
  private async keycloakLogin(credentials: LoginCredentials): Promise<AuthTokens> {
    const { keycloak } = authConfig
    if (!keycloak) throw new Error('Keycloak configuration is missing')

    const params = new URLSearchParams({
      grant_type: 'password',
      client_id: keycloak.clientId,
      username: credentials.email,
      password: credentials.password,
      scope: 'openid profile email',
    })

    const response = await fetch(
      `${keycloak.url}/realms/${keycloak.realm}/protocol/openid-connect/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      }
    )

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error_description || 'Authentication failed')
    }

    const data = await response.json()
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
    }
  }

  private async keycloakRefreshToken(refreshToken: string): Promise<AuthTokens> {
    const { keycloak } = authConfig
    if (!keycloak) throw new Error('Keycloak configuration is missing')

    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: keycloak.clientId,
      refresh_token: refreshToken,
    })

    const response = await fetch(
      `${keycloak.url}/realms/${keycloak.realm}/protocol/openid-connect/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      }
    )

    if (!response.ok) {
      throw new Error('Token refresh failed')
    }

    const data = await response.json()
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_in: data.expires_in,
    }
  }

  private async keycloakLogout(): Promise<void> {
    const { keycloak } = authConfig
    if (!keycloak) return

    const refreshToken = this.tokenService.getRefreshToken()
    if (!refreshToken) return

    const params = new URLSearchParams({
      client_id: keycloak.clientId,
      refresh_token: refreshToken,
    })

    await fetch(`${keycloak.url}/realms/${keycloak.realm}/protocol/openid-connect/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    })
  }

  private async getKeycloakUserInfo(token: string): Promise<UserInfo> {
    const { keycloak } = authConfig
    if (!keycloak) throw new Error('Keycloak configuration is missing')

    const response = await fetch(
      `${keycloak.url}/realms/${keycloak.realm}/protocol/openid-connect/userinfo`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    )

    if (!response.ok) {
      throw new Error('Failed to fetch user info')
    }

    const data = await response.json()
    const roles = this.extractRolesFromToken(token)

    return {
      id: data.sub,
      email: data.email,
      name: data.name || data.preferred_username,
      roles,
      permissions: this.getRolePermissions(roles),
    }
  }

  // Helper pour mapper les rôles aux permissions
  private getRolePermissions(roles: string[]): string[] {
    const permissionMap: Record<string, string[]> = {
      'cmdb-admin': [
        'ci:create',
        'ci:read',
        'ci:update',
        'ci:delete',
        'ci:admin',
        'class:manage',
        'relation:manage',
        'relation:create',
        'relation:read',
        'relation:update',
        'relation:delete',
        'admin:read',
      ],
      'cmdb-user': [
        'ci:admin',
        'ci:create',
        'ci:read',
        'ci:update',
        'relation:create',
        'relation:read',
        'relation:update',
      ],
      'cmdb-readonly': ['ci:read', 'relation:read'],
      // Support for legacy role names
      Admin: [
        'ci:create',
        'ci:read',
        'ci:update',
        'ci:delete',
        'ci:admin',
        'class:manage',
        'relation:manage',
        'relation:create',
        'relation:read',
        'relation:update',
        'relation:delete',
        'admin:read',
      ],
      User: [
        'ci:admin',
        'ci:create',
        'ci:read',
        'ci:update',
        'relation:create',
        'relation:read',
        'relation:update',
      ],
      ReadOnly: ['ci:read', 'relation:read'],
    }

    const permissions = new Set<string>()
    roles.forEach((role) => {
      const rolePerms = permissionMap[role] || []
      rolePerms.forEach((perm) => permissions.add(perm))
    })

    return Array.from(permissions)
  }
}

export const authService = new AuthService()

// Export the class for testing purposes
export { AuthService }
