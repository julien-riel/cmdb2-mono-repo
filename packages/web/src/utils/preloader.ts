/**
 * Preloader utility for optimizing component loading performance
 * 
 * This module provides functions to preload critical components and routes
 * that users are likely to navigate to, improving perceived performance.
 */

/**
 * Map of route names to their dynamic import functions
 */
const routeImports = {
  dashboard: () => import('@/pages/Dashboard'),
  ciList: () => import('@/pages/CI/CIList'),
  ciCreate: () => import('@/pages/CI/CICreate'),
  relationList: () => import('@/pages/Relations/RelationList'),
  relationCreate: () => import('@/pages/Relations/RelationCreate'),
  classHierarchy: () => import('@/pages/Classes/ClassHierarchy'),
  classSchemaDesigner: () => import('@/pages/Classes/ClassSchemaDesigner'),
  relationGraph: () => import('@/components/Relations/RelationGraph'),
} as const

/**
 * Preload a specific route component
 * 
 * @param routeName - Name of the route to preload
 * @returns Promise that resolves when the component is loaded
 */
export const preloadRoute = async (routeName: keyof typeof routeImports) => {
  try {
    await routeImports[routeName]()
    console.debug(`✓ Preloaded route: ${routeName}`)
  } catch (error) {
    console.warn(`Failed to preload route ${routeName}:`, error)
  }
}

/**
 * Preload multiple routes in parallel
 * 
 * @param routeNames - Array of route names to preload
 */
export const preloadRoutes = async (routeNames: (keyof typeof routeImports)[]) => {
  const promises = routeNames.map(route => preloadRoute(route))
  await Promise.allSettled(promises)
}

/**
 * Preload critical routes that most users will visit
 * This should be called after the initial page load to avoid blocking
 */
export const preloadCriticalRoutes = () => {
  // Use requestIdleCallback if available, otherwise setTimeout
  const schedulePreload = (callback: () => void) => {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(callback, { timeout: 2000 })
    } else {
      setTimeout(callback, 1000)
    }
  }

  schedulePreload(() => {
    preloadRoutes(['dashboard', 'ciList', 'relationList'])
  })
}

/**
 * Preload routes based on user navigation patterns
 * This function can be enhanced with analytics to predict user behavior
 * 
 * @param currentRoute - The current route the user is on
 */
export const preloadBasedOnContext = (currentRoute: string) => {
  const contextualPreloads: Record<string, (keyof typeof routeImports)[]> = {
    '/dashboard': ['ciList', 'relationList'],
    '/ci': ['ciCreate', 'relationCreate'],
    '/ci/create': ['dashboard'],
    '/relations': ['relationCreate', 'ciList'],
    '/classes': ['classSchemaDesigner'],
  }

  const routesToPreload = contextualPreloads[currentRoute]
  if (routesToPreload) {
    setTimeout(() => {
      preloadRoutes(routesToPreload)
    }, 500)
  }
}

/**
 * Preload on hover for navigation links
 * Call this function on mouseenter events for navigation items
 * 
 * @param routeName - Route to preload on hover
 */
export const preloadOnHover = (routeName: keyof typeof routeImports) => {
  // Debounce to avoid excessive preloading
  let hoverTimeout: NodeJS.Timeout
  
  return () => {
    clearTimeout(hoverTimeout)
    hoverTimeout = setTimeout(() => {
      preloadRoute(routeName)
    }, 100)
  }
}