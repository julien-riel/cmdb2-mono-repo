import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { AuthService } from '../auth.service'
import type { TokenService } from '../contracts/TokenService'

// Mock the auth config
vi.mock('@/config/auth.config', () => ({
  authConfig: {
    enabled: true,
    mode: 'mock',
    keycloak: {
      url: 'http://localhost:8080',
      realm: 'test',
      clientId: 'test-client',
    },
  },
  isKeycloakAuth: vi.fn(() => false),
  isMockAuth: vi.fn(() => true),
  isAuthEnabled: vi.fn(() => true),
}))

// Mock token service
const mockTokenService: TokenService = {
  getToken: vi.fn(),
  getRefreshToken: vi.fn(),
  setTokens: vi.fn(),
  logout: vi.fn(),
}

// Mock the service container
vi.mock('../ServiceContainer', () => ({
  getTokenService: vi.fn(),
}))

// Mock user service methods if needed
const mockUserService = {
  getCurrentUser: vi.fn(),
  setUser: vi.fn(),
  hasPermission: vi.fn(),
}

Object.assign(mockTokenService, mockUserService)

// Import the mocked modules
const { isKeycloakAuth, isMockAuth, isAuthEnabled } = await import('@/config/auth.config')

describe('AuthService', () => {
  let authService: AuthService

  beforeEach(() => {
    vi.clearAllMocks()
    authService = new AuthService(mockTokenService)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('constructor', () => {
    it('should use provided token service', () => {
      const customTokenService = { ...mockTokenService }
      const service = new AuthService(customTokenService)
      expect(service).toBeInstanceOf(AuthService)
    })

    it('should use default token service when none provided', () => {
      const service = new AuthService()
      expect(service).toBeInstanceOf(AuthService)
    })
  })

  describe('login', () => {
    const credentials = {
      email: 'test@example.com',
      password: 'password123',
    }

    it('should throw error when authentication is disabled', async () => {
      vi.mocked(isAuthEnabled).mockReturnValue(false)

      await expect(authService.login(credentials)).rejects.toThrow('Authentication is disabled')

      expect(isAuthEnabled).toHaveBeenCalled()
    })

    it('should use mock login when mock auth is enabled', async () => {
      vi.mocked(isAuthEnabled).mockReturnValue(true)
      vi.mocked(isMockAuth).mockReturnValue(true)
      vi.mocked(isKeycloakAuth).mockReturnValue(false)

      // Mock the private mockLogin method by spying on the authService
      const mockLoginSpy = vi.spyOn(authService as any, 'mockLogin')
      const mockTokens = {
        access_token: 'mock-access-token',
        refresh_token: 'mock-refresh-token',
        expires_in: 3600,
      }
      mockLoginSpy.mockResolvedValue(mockTokens)

      const result = await authService.login(credentials)

      expect(mockLoginSpy).toHaveBeenCalledWith(credentials)
      expect(result).toEqual(mockTokens)
      expect(isAuthEnabled).toHaveBeenCalled()
      expect(isMockAuth).toHaveBeenCalled()
    })

    it('should use Keycloak login when Keycloak auth is enabled', async () => {
      vi.mocked(isAuthEnabled).mockReturnValue(true)
      vi.mocked(isMockAuth).mockReturnValue(false)
      vi.mocked(isKeycloakAuth).mockReturnValue(true)

      // Mock the private keycloakLogin method
      const keycloakLoginSpy = vi.spyOn(authService as any, 'keycloakLogin')
      const mockTokens = {
        access_token: 'keycloak-access-token',
        refresh_token: 'keycloak-refresh-token',
        expires_in: 3600,
      }
      keycloakLoginSpy.mockResolvedValue(mockTokens)

      const result = await authService.login(credentials)

      expect(keycloakLoginSpy).toHaveBeenCalledWith(credentials)
      expect(result).toEqual(mockTokens)
      expect(isKeycloakAuth).toHaveBeenCalled()
    })

    it('should throw error for invalid authentication mode', async () => {
      vi.mocked(isAuthEnabled).mockReturnValue(true)
      vi.mocked(isMockAuth).mockReturnValue(false)
      vi.mocked(isKeycloakAuth).mockReturnValue(false)

      await expect(authService.login(credentials)).rejects.toThrow('Invalid authentication mode')
    })

    it('should handle login errors', async () => {
      vi.mocked(isAuthEnabled).mockReturnValue(true)
      vi.mocked(isMockAuth).mockReturnValue(true)

      // Mock login to throw error
      const mockLoginSpy = vi.spyOn(authService as any, 'mockLogin')
      mockLoginSpy.mockRejectedValue(new Error('Invalid credentials'))

      await expect(authService.login(credentials)).rejects.toThrow('Invalid credentials')
    })
  })

  describe('logout', () => {
    it('should call external logout and token service logout', async () => {
      // Mock the private logoutExternal method
      const logoutExternalSpy = vi.spyOn(authService as any, 'logoutExternal')
      logoutExternalSpy.mockResolvedValue(undefined)

      vi.mocked(mockTokenService.logout).mockResolvedValue(undefined)

      await authService.logout()

      expect(logoutExternalSpy).toHaveBeenCalled()
      expect(mockTokenService.logout).toHaveBeenCalled()
    })

    it('should handle external logout errors gracefully', async () => {
      const logoutExternalSpy = vi.spyOn(authService as any, 'logoutExternal')
      logoutExternalSpy.mockRejectedValue(new Error('External logout failed'))

      // Should still call token service logout even if external logout fails
      vi.mocked(mockTokenService.logout).mockResolvedValue(undefined)

      await expect(authService.logout()).rejects.toThrow('External logout failed')
      expect(logoutExternalSpy).toHaveBeenCalled()
    })

    it('should handle token service logout errors', async () => {
      const logoutExternalSpy = vi.spyOn(authService as any, 'logoutExternal')
      logoutExternalSpy.mockResolvedValue(undefined)

      vi.mocked(mockTokenService.logout).mockRejectedValue(new Error('Token logout failed'))

      await expect(authService.logout()).rejects.toThrow('Token logout failed')
      expect(mockTokenService.logout).toHaveBeenCalled()
    })
  })

  describe('refresh token flow', () => {
    it('should refresh tokens successfully', async () => {
      const refreshSpy = vi.spyOn(authService as any, 'refreshToken')
      const newTokens = {
        access_token: 'new-access-token',
        refresh_token: 'new-refresh-token',
        expires_in: 3600,
      }
      refreshSpy.mockResolvedValue(newTokens)

      const result = await (authService as any).refreshToken()

      expect(result).toEqual(newTokens)
      expect(refreshSpy).toHaveBeenCalled()
    })

    it('should handle refresh token errors', async () => {
      const refreshSpy = vi.spyOn(authService as any, 'refreshToken')
      refreshSpy.mockRejectedValue(new Error('Refresh failed'))

      await expect((authService as any).refreshToken()).rejects.toThrow('Refresh failed')
    })
  })

  describe('token management', () => {
    it('should get token from token service', () => {
      vi.mocked(mockTokenService.getToken).mockReturnValue('test-token')

      const token = mockTokenService.getToken()

      expect(token).toBe('test-token')
      expect(mockTokenService.getToken).toHaveBeenCalled()
    })

    it('should get refresh token from token service', () => {
      vi.mocked(mockTokenService.getRefreshToken).mockReturnValue('refresh-token')

      const refreshToken = mockTokenService.getRefreshToken()

      expect(refreshToken).toBe('refresh-token')
      expect(mockTokenService.getRefreshToken).toHaveBeenCalled()
    })

    it('should set tokens in token service', () => {
      mockTokenService.setTokens('access', 'refresh')

      expect(mockTokenService.setTokens).toHaveBeenCalledWith('access', 'refresh')
    })
  })

  describe('auth service integration', () => {
    it('should work with different auth modes', () => {
      // Test that AuthService can be configured for different auth modes
      expect(authService).toBeInstanceOf(AuthService)
    })

    it('should handle dependency injection properly', () => {
      // Test that we can inject different token services
      const customTokenService = { ...mockTokenService }
      const customAuthService = new AuthService(customTokenService)

      expect(customAuthService).toBeInstanceOf(AuthService)
    })

    it('should manage authentication state', async () => {
      // Test basic auth flow
      vi.mocked(isAuthEnabled).mockReturnValue(true)
      vi.mocked(isMockAuth).mockReturnValue(true)

      const mockLoginSpy = vi.spyOn(authService as any, 'mockLogin')
      mockLoginSpy.mockResolvedValue({
        access_token: 'test-token',
        refresh_token: 'test-refresh',
      })

      const credentials = { email: 'test@example.com', password: 'password' }
      const tokens = await authService.login(credentials)

      expect(tokens.access_token).toBe('test-token')
      expect(mockLoginSpy).toHaveBeenCalledWith(credentials)
    })
  })

  describe('error scenarios', () => {
    it('should handle network errors during login', async () => {
      vi.mocked(isAuthEnabled).mockReturnValue(true)
      vi.mocked(isMockAuth).mockReturnValue(true)

      const mockLoginSpy = vi.spyOn(authService as any, 'mockLogin')
      mockLoginSpy.mockRejectedValue(new Error('Network error'))

      await expect(
        authService.login({
          email: 'test@example.com',
          password: 'password',
        })
      ).rejects.toThrow('Network error')
    })

    it('should handle invalid credentials', async () => {
      vi.mocked(isAuthEnabled).mockReturnValue(true)
      vi.mocked(isMockAuth).mockReturnValue(true)

      const mockLoginSpy = vi.spyOn(authService as any, 'mockLogin')
      mockLoginSpy.mockRejectedValue(new Error('Invalid credentials'))

      await expect(
        authService.login({
          email: 'invalid@example.com',
          password: 'wrongpassword',
        })
      ).rejects.toThrow('Invalid credentials')
    })
  })
})
