/**
 * Component preloading configuration
 * 
 * This object defines the components that can be preloaded to improve
 * performance. Preloading downloads the component code in the background,
 * making it instantly available when the user navigates to that route.
 * 
 * Benefits:
 * - Eliminates loading delay when navigating to preloaded routes
 * - Better perceived performance for frequently accessed pages
 * - Improved user experience for critical user journeys
 * 
 * Usage:
 * ```typescript
 * // Preload a specific component
 * preloadComponents.dashboard()
 * 
 * // Preload critical routes after initial load
 * preloadCriticalRoutes()
 * ```
 * 
 * Note: Use preloading judiciously to avoid unnecessary bandwidth usage.
 * Focus on components that users are highly likely to visit, such as
 * the dashboard after login or common navigation destinations.
 * 
 * @example
 * // In a navigation component, preload on hover
 * <Link 
 *   to="/dashboard" 
 *   onMouseEnter={() => preloadComponents.dashboard()}
 * >
 *   Dashboard
 * </Link>
 * 
 * This approach reduces the time users wait for components to load,
 * improving perceived performance for common user workflows.
 */
export const preloadComponents = {
  dashboard: () => import('@/pages/Dashboard/Dashboard'),
  ciList: () => import('@/pages/CI/CIList'),
  relationList: () => import('@/pages/Relations/RelationList'),
  classHierarchy: () => import('@/pages/Classes/ClassHierarchy'),
} as const

/**
 * Preload critical routes that users are likely to visit
 * Call this function after the initial page load to warm up the cache
 */
export const preloadCriticalRoutes = () => {
  // Preload after a small delay to not interfere with initial rendering
  setTimeout(() => {
    preloadComponents.dashboard()
    preloadComponents.ciList()
  }, 2000)
}