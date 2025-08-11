import type { InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios'

export interface TokenProvider {
  getToken: () => string | null
  getRefreshToken: () => string | null
  setTokens: (token: string, refreshToken: string) => void
  logout: () => void
}

export interface AuthMiddleware {
  requestInterceptor: (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig
  responseInterceptor: {
    onFulfilled: (response: AxiosResponse) => AxiosResponse
    onRejected: (error: AxiosError) => Promise<any>
  }
}

export const createAuthMiddleware = (
  tokenProvider: TokenProvider,
  refreshTokenFn: (
    refreshToken: string
  ) => Promise<{ access_token: string; refresh_token: string }>,
  isAuthEnabled: () => boolean
): AuthMiddleware => {
  const requestInterceptor = (config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {
    if (!isAuthEnabled()) {
      return config
    }

    const token = tokenProvider.getToken()
    if (token) {
      config.headers = config.headers || {}
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  }

  const responseInterceptor = {
    onFulfilled: (response: AxiosResponse) => response,
    onRejected: async (error: AxiosError) => {
      if (error.response?.status === 401 && isAuthEnabled()) {
        const refreshToken = tokenProvider.getRefreshToken()
        if (refreshToken && error.config) {
          try {
            const tokens = await refreshTokenFn(refreshToken)
            tokenProvider.setTokens(tokens.access_token, tokens.refresh_token)
            error.config.headers = error.config.headers || {}
            error.config.headers.Authorization = `Bearer ${tokens.access_token}`

            // Re-import api to avoid circular dependency
            const { api } = await import('@/services/api')
            return api.request(error.config)
          } catch {
            tokenProvider.logout()
            window.location.href = '/login'
          }
        } else {
          tokenProvider.logout()
          window.location.href = '/login'
        }
      }
      return Promise.reject(error)
    },
  }

  return {
    requestInterceptor,
    responseInterceptor,
  }
}
