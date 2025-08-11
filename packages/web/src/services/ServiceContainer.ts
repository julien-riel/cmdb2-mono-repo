import type { TokenService, UserService } from './contracts/TokenService'
import { ZustandTokenService } from './implementations/ZustandTokenService'

/**
 * Service container for dependency injection
 * This allows us to swap implementations easily for testing or different state management solutions
 */
export class ServiceContainer {
  private static instance: ServiceContainer
  private tokenService: TokenService
  private userService: UserService

  private constructor() {
    // Default implementations - can be swapped out for testing
    const zustandService = new ZustandTokenService()
    this.tokenService = zustandService
    this.userService = zustandService
  }

  /**
   * Get the singleton instance of the service container
   * @returns The singleton ServiceContainer instance
   */
  static getInstance(): ServiceContainer {
    if (!ServiceContainer.instance) {
      ServiceContainer.instance = new ServiceContainer()
    }
    return ServiceContainer.instance
  }

  /**
   * Get the current token service implementation
   * @returns TokenService instance for managing authentication tokens
   */
  getTokenService(): TokenService {
    return this.tokenService
  }

  /**
   * Get the current user service implementation
   * @returns UserService instance for managing user data
   */
  getUserService(): UserService {
    return this.userService
  }

  /**
   * Set a custom token service implementation (primarily for testing)
   * @param service - The TokenService implementation to use
   */
  setTokenService(service: TokenService): void {
    this.tokenService = service
  }

  /**
   * Set a custom user service implementation (primarily for testing)
   * @param service - The UserService implementation to use
   */
  setUserService(service: UserService): void {
    this.userService = service
  }

  /**
   * Reset services to their default Zustand implementations
   * Useful for cleaning up after tests
   */
  reset(): void {
    const zustandService = new ZustandTokenService()
    this.tokenService = zustandService
    this.userService = zustandService
  }
}

/**
 * Convenience function to get the token service from the container
 * @returns TokenService instance
 */
export const getTokenService = (): TokenService => ServiceContainer.getInstance().getTokenService()

/**
 * Convenience function to get the user service from the container
 * @returns UserService instance
 */
export const getUserService = (): UserService => ServiceContainer.getInstance().getUserService()
