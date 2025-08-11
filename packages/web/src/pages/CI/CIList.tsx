import { Card } from 'antd'
import { useCIs, useCIClasses, useCIEnvironments, useCIFilters, useCISelection } from '@/hooks'
import { useAuthStore } from '@/stores/authStore'
import { CIListHeader, CIFiltersComponent, CITableComponent } from '@/components/CI'

export const CIList = () => {
  const { hasPermission } = useAuthStore()

  // Custom hooks for state management
  const { filters, actions } = useCIFilters()
  const { actions: selectionActions, deleteCI } = useCISelection()

  // Data queries
  const {
    data: ciData,
    isLoading,
    error,
    refetch,
  } = useCIs({
    page: filters.page,
    limit: filters.limit,
    search: filters.search,
    class_id: filters.classId || undefined,
    status: filters.status || undefined,
    env_id: filters.envId || undefined,
  })

  const { data: classes } = useCIClasses()
  const { data: environments } = useCIEnvironments()

  return (
    <div className="space-y-6">
      {/* Header with main actions */}
      <CIListHeader
        onExport={selectionActions.handleExport}
        hasCreatePermission={hasPermission('ci:create')}
      />

      {/* Filters */}
      <CIFiltersComponent
        filters={filters}
        actions={actions}
        classes={classes}
        environments={environments}
        isLoading={isLoading}
        onRefresh={refetch}
      />

      {/* Results Table */}
      <Card>
        <CITableComponent
          data={ciData}
          isLoading={isLoading}
          error={error}
          page={filters.page}
          limit={filters.limit}
          onTableChange={actions.handleTableChange}
          selectionActions={selectionActions}
          deleteCI={deleteCI}
          hasPermission={hasPermission}
        />
      </Card>
    </div>
  )
}
