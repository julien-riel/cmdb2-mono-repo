import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { components } from '@/types/api'

type CIStatus = components['schemas']['CIStatus']

/**
 * CI filtering state extracted from URL parameters
 */
export interface CIFilters {
  /** Current page number for pagination */
  page: number
  /** Number of items per page */
  limit: number
  /** Search term applied to the query */
  search: string
  /** Selected class ID for filtering */
  classId: string
  /** Selected CI status for filtering */
  status: CIStatus | ''
  /** Selected environment ID for filtering */
  envId: string
  /** Local search input value (may differ from applied search) */
  localSearch: string
}

/**
 * Actions for managing CI filters and URL parameters
 */
export interface CIFiltersActions {
  /** Update URL parameters with new filter values */
  updateParams: (updates: Record<string, string | undefined>) => void
  /** Apply search term to filters */
  handleSearch: (value: string) => void
  /** Filter CIs by class ID */
  handleClassFilter: (value: string) => void
  /** Filter CIs by status */
  handleStatusFilter: (value: CIStatus | undefined) => void
  /** Filter CIs by environment ID */
  handleEnvFilter: (value: string) => void
  /** Handle pagination changes from table component */
  handleTableChange: (pagination: any) => void
  /** Clear all active filters and reset to defaults */
  clearFilters: () => void
  /** Update local search input without applying to query */
  setLocalSearch: (value: string) => void
}

/**
 * Hook for managing CI filtering state and URL parameter synchronization
 * Provides filters extracted from URL params and actions to update them
 * @returns Object containing current filters and action functions
 */
export const useCIFilters = () => {
  const [searchParams, setSearchParams] = useSearchParams()

  // Extract filters from URL parameters
  const filters: CIFilters = {
    page: parseInt(searchParams.get('page') || '1'),
    limit: parseInt(searchParams.get('limit') || '20'),
    search: searchParams.get('search') || '',
    classId: searchParams.get('class_id') || '',
    status: (searchParams.get('status') as CIStatus) || '',
    envId: searchParams.get('env_id') || '',
    localSearch: searchParams.get('search') || '',
  }

  // Local state for search input
  const [localSearch, setLocalSearch] = useState(filters.search)

  // Update URL params
  const updateParams = (updates: Record<string, string | undefined>) => {
    const newParams = new URLSearchParams(searchParams)

    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        newParams.set(key, value)
      } else {
        newParams.delete(key)
      }
    })

    // Reset page when filters change
    if (Object.keys(updates).some((key) => key !== 'page')) {
      newParams.set('page', '1')
    }

    setSearchParams(newParams)
  }

  // Handle search
  const handleSearch = (value: string) => {
    updateParams({ search: value || undefined })
  }

  // Handle filter changes
  const handleClassFilter = (value: string) => {
    updateParams({ class_id: value || undefined })
  }

  const handleStatusFilter = (value: CIStatus | undefined) => {
    updateParams({ status: value || undefined })
  }

  const handleEnvFilter = (value: string) => {
    updateParams({ env_id: value || undefined })
  }

  // Handle pagination
  const handleTableChange = (pagination: any) => {
    const updates: Record<string, string | undefined> = {}

    if (pagination.current) {
      updates.page = pagination.current.toString()
    }

    if (pagination.pageSize) {
      updates.limit = pagination.pageSize.toString()
    }

    // Don't reset page when only pagination changes
    const newParams = new URLSearchParams(searchParams)
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        newParams.set(key, value)
      } else {
        newParams.delete(key)
      }
    })

    setSearchParams(newParams)
  }

  // Clear all filters
  const clearFilters = () => {
    setLocalSearch('')
    setSearchParams({})
  }

  const actions: CIFiltersActions = {
    updateParams,
    handleSearch,
    handleClassFilter,
    handleStatusFilter,
    handleEnvFilter,
    handleTableChange,
    clearFilters,
    setLocalSearch,
  }

  return {
    filters: { ...filters, localSearch },
    actions,
  }
}
