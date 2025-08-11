import axios from 'axios'
import { createAuthMiddleware } from '@/middleware/authMiddleware'
import { createTokenProvider } from '@/services/tokenProvider'
import { isAuthEnabled } from '@/config/auth.config'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Create token provider to break circular dependency
const tokenProvider = createTokenProvider()

// Create refresh token function that imports authService dynamically
const refreshTokenFn = async (refreshToken: string) => {
  const { authService } = await import('@/services/auth.service')
  return authService.refreshToken(refreshToken)
}

// Setup auth middleware
const authMiddleware = createAuthMiddleware(tokenProvider, refreshTokenFn, isAuthEnabled)

// Apply middleware interceptors
api.interceptors.request.use(authMiddleware.requestInterceptor, (error) => Promise.reject(error))

api.interceptors.response.use(
  authMiddleware.responseInterceptor.onFulfilled,
  authMiddleware.responseInterceptor.onRejected
)

export { api }
