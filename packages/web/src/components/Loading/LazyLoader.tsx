import { Suspense, ComponentType } from 'react'
import { Spin } from 'antd'

/**
 * Props for the LazyLoader component
 */
interface LazyLoaderProps {
  /** The lazy-loaded component to render */
  Component: ComponentType<any>
  /** Props to pass to the component */
  componentProps?: Record<string, any>
  /** Custom loading component */
  fallback?: React.ReactNode
}

/**
 * Wrapper component for lazy-loaded components with loading fallback
 * 
 * This component provides a consistent loading experience for lazy-loaded
 * routes and components, displaying a spinner while the component is loading.
 * 
 * @param props - Component properties
 * @returns JSX element with Suspense wrapper
 * 
 * @example
 * ```tsx
 * <LazyLoader 
 *   Component={LazyDashboard}
 *   componentProps={{ userId: 123 }}
 *   fallback={<CustomSpinner />}
 * />
 * ```
 */
export const LazyLoader = ({ 
  Component, 
  componentProps = {}, 
  fallback 
}: LazyLoaderProps) => {
  const defaultFallback = (
    <div 
      style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '200px' 
      }}
    >
      <Spin size="large" />
    </div>
  )

  return (
    <Suspense fallback={fallback || defaultFallback}>
      <Component {...componentProps} />
    </Suspense>
  )
}