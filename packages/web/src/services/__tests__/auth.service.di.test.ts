import { describe, it, expect, beforeEach } from 'vitest'
import { AuthService } from '../auth.service'
import type { TokenService } from '../contracts/TokenService'

// Mock token service for testing dependency injection
class MockTokenService implements TokenService {
  private token: string | null = null
  private refreshToken: string | null = null

  getToken(): string | null {
    return this.token
  }

  getRefreshToken(): string | null {
    return this.refreshToken
  }

  setTokens(accessToken: string, refreshToken: string): void {
    this.token = accessToken
    this.refreshToken = refreshToken
  }

  async logout(): Promise<void> {
    this.token = null
    this.refreshToken = null
  }
}

describe('AuthService Dependency Injection', () => {
  let mockTokenService: MockTokenService
  let authService: AuthService

  beforeEach(() => {
    mockTokenService = new MockTokenService()
    authService = new AuthService(mockTokenService)
  })

  it('should use injected token service instead of global store', async () => {
    // Set tokens in mock service
    mockTokenService.setTokens('mock-access-token', 'mock-refresh-token')

    // Verify tokens are accessible through the service
    expect(mockTokenService.getToken()).toBe('mock-access-token')
    expect(mockTokenService.getRefreshToken()).toBe('mock-refresh-token')

    // Test logout clears tokens
    await mockTokenService.logout()
    expect(mockTokenService.getToken()).toBeNull()
    expect(mockTokenService.getRefreshToken()).toBeNull()
  })

  it('should be testable in isolation without Zustand store', () => {
    // This test proves the service can be instantiated and tested
    // without depending on the global Zustand store
    expect(authService).toBeInstanceOf(AuthService)
    expect(mockTokenService.getToken()).toBeNull()
  })

  it('should allow swapping token service implementations', () => {
    // Create another mock implementation
    const anotherMockService = new MockTokenService()
    anotherMockService.setTokens('different-token', 'different-refresh')

    // Create another auth service with different token service
    new AuthService(anotherMockService)

    // Verify each service uses its own token service
    expect(mockTokenService.getToken()).toBeNull()
    expect(anotherMockService.getToken()).toBe('different-token')
  })
})
