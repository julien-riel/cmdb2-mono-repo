import { lazy } from 'react'

/**
 * Lazy-loaded page components for code splitting optimization
 *
 * These components are loaded only when needed, reducing the initial bundle size
 * and improving application startup performance.
 */

// Dashboard and main pages
export const LazyDashboard = lazy(() =>
  import('@/pages/Dashboard/Dashboard').then((module) => ({ default: module.Dashboard }))
)

// CI Management pages
export const LazyCIList = lazy(() =>
  import('@/pages/CI/CIList').then((module) => ({ default: module.CIList }))
)

export const LazyCIDetail = lazy(() =>
  import('@/pages/CI/CIDetail').then((module) => ({ default: module.CIDetail }))
)

export const LazyCICreate = lazy(() =>
  import('@/pages/CI/CICreate').then((module) => ({ default: module.CICreate }))
)

export const LazyCIEdit = lazy(() =>
  import('@/pages/CI/CIEdit').then((module) => ({ default: module.CIEdit }))
)

// Relations pages
export const LazyRelationList = lazy(() =>
  import('@/pages/Relations/RelationList').then((module) => ({ default: module.RelationList }))
)

export const LazyRelationDetail = lazy(() =>
  import('@/pages/Relations/RelationDetail').then((module) => ({ default: module.RelationDetail }))
)

export const LazyRelationCreate = lazy(() =>
  import('@/pages/Relations/RelationCreate').then((module) => ({ default: module.RelationCreate }))
)

// Class Management pages
export const LazyClassList = lazy(() =>
  import('@/pages/Classes/ClassList').then((module) => ({ default: module.ClassList }))
)

export const LazyClassDetail = lazy(() =>
  import('@/pages/Classes/ClassDetail').then((module) => ({ default: module.ClassDetail }))
)

export const LazyClassHierarchy = lazy(() =>
  import('@/pages/Classes/ClassHierarchy').then((module) => ({ default: module.ClassHierarchy }))
)

export const LazyClassSchemaDesigner = lazy(() =>
  import('@/pages/Classes/ClassSchemaDesigner').then((module) => ({
    default: module.ClassSchemaDesigner,
  }))
)

export const LazyClassForm = lazy(() =>
  import('@/pages/Classes/ClassForm').then((module) => ({ default: module.ClassForm }))
)

// Relation Types pages
export const LazyRelationTypeList = lazy(() =>
  import('@/pages/RelationTypes/RelationTypeList').then((module) => ({
    default: module.RelationTypeList,
  }))
)

export const LazyRelationTypeCreate = lazy(() =>
  import('@/pages/RelationTypes/RelationTypeCreate').then((module) => ({
    default: module.RelationTypeCreate,
  }))
)

export const LazyRelationTypeEdit = lazy(() =>
  import('@/pages/RelationTypes/RelationTypeEdit').then((module) => ({
    default: module.RelationTypeEdit,
  }))
)

// Heavy components that should be lazy-loaded
export const LazyRelationGraph = lazy(() =>
  import('@/components/Relations/RelationGraph').then((module) => ({
    default: module.RelationGraph,
  }))
)

// Audit page
export const LazyAudit = lazy(() =>
  import('@/pages/Audit/Audit').then((module) => ({ default: module.Audit }))
)

// Error and utility pages
export const LazyUnauthorized = lazy(() =>
  import('@/pages/Unauthorized/Unauthorized').then((module) => ({ default: module.Unauthorized }))
)

// Preload utilities have been moved to preloadUtils.ts to comply with
// React Fast Refresh requirements (components-only exports)
// Import { preloadComponents, preloadCriticalRoutes } from './preloadUtils'
