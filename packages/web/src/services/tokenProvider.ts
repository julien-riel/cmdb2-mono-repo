import type { TokenProvider } from '@/middleware/authMiddleware'
import { getTokenService } from './ServiceContainer'

/**
 * Token provider that uses dependency injection
 * This bridges the middleware interface with our service container
 */
export const createTokenProvider = (): TokenProvider => {
  const tokenService = getTokenService()

  return {
    getToken: () => tokenService.getToken(),

    getRefreshToken: () => tokenService.getRefreshToken(),

    setTokens: (token: string, refreshToken: string) => {
      tokenService.setTokens(token, refreshToken)
    },

    logout: () => {
      return tokenService.logout()
    },
  }
}
