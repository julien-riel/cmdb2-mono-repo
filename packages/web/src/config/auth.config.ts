/**
 * Available authentication modes for the application
 */
export type AuthMode = 'keycloak' | 'mock' | 'disabled'

/**
 * Authentication configuration structure
 */
export interface AuthConfig {
  /** Selected authentication mode */
  mode: AuthMode
  /** Keycloak configuration (required when mode is 'keycloak') */
  keycloak?: {
    /** Keycloak server URL */
    url: string
    /** Keycloak realm name */
    realm: string
    /** Keycloak client ID */
    clientId: string
  }
  /** Mock authentication configuration (used when mode is 'mock') */
  mock?: {
    /** Mock user email */
    email: string
    /** Mock user roles */
    roles: string[]
  }
}

/**
 * Global authentication configuration loaded from environment variables
 */
export const authConfig: AuthConfig = {
  mode: (import.meta.env.VITE_AUTH_MODE as AuthMode) || 'disabled',
  keycloak: {
    url: import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8080',
    realm: import.meta.env.VITE_KEYCLOAK_REALM || 'cmdb',
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID || 'cmdb-frontend',
  },
  mock: {
    email: import.meta.env.VITE_MOCK_USER_EMAIL || 'admin@cmdb.local',
    roles: (import.meta.env.VITE_MOCK_USER_ROLES || 'Admin,User').split(','),
  },
}

/**
 * Check if authentication is enabled (not disabled mode)
 * @returns true if auth mode is keycloak or mock, false if disabled
 */
export const isAuthEnabled = () => authConfig.mode !== 'disabled'
/**
 * Check if Keycloak authentication is configured
 * @returns true if auth mode is keycloak
 */
export const isKeycloakAuth = () => authConfig.mode === 'keycloak'
/**
 * Check if mock authentication is configured
 * @returns true if auth mode is mock
 */
export const isMockAuth = () => authConfig.mode === 'mock'
