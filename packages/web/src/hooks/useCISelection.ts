import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDeleteCI } from '@/hooks/useCIs'
import type { components } from '@/types/api'

type ConfigurationItem = components['schemas']['ConfigurationItem']

/**
 * Actions available for selected Configuration Items
 */
export interface CISelectionActions {
  /** Delete a CI with confirmation dialog */
  handleDelete: (id: string, name: string) => Promise<void>
  /** Navigate to CI detail view */
  handleView: (id: string) => void
  /** Navigate to CI edit form */
  handleEdit: (id: string) => void
  /** Export selected CIs to CSV format (default export method) */
  handleExport: (data?: ConfigurationItem[]) => void
  /** Export selected CIs to CSV format */
  handleExportCSV: (data: ConfigurationItem[]) => void
  /** Export selected CIs to JSON format */
  handleExportJSON: (data: ConfigurationItem[]) => void
}

/**
 * Hook for managing CI selection state and row actions
 * Provides selection state, row selection config, and action handlers
 * @returns Object containing selection state, actions, and delete mutation
 */
export const useCISelection = () => {
  const navigate = useNavigate()
  const deleteCI = useDeleteCI()
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])

  // Handle actions
  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Êtes-vous sûr de vouloir supprimer le CI "${name}" ?`)) {
      try {
        await deleteCI.mutateAsync(id)
      } catch (error) {
        console.error('Erreur lors de la suppression:', error)
      }
    }
  }

  const handleView = (id: string) => {
    navigate(`/ci/${id}`)
  }

  const handleEdit = (id: string) => {
    navigate(`/ci/${id}/edit`)
  }

  /**
   * Export data to CSV format
   */
  const handleExportCSV = (data: ConfigurationItem[]) => {
    if (data.length === 0) {
      console.warn('No data to export')
      return
    }

    // Create CSV headers
    const headers = [
      'ID',
      'Name',
      'Class',
      'Status',
      'Environment',
      'External Key',
      'Created At',
      'Updated At',
    ]

    // Convert data to CSV rows
    const csvRows = data.map((ci) => [
      ci.ci_id,
      ci.name,
      ci.class_name || '',
      ci.status,
      ci.environment || '',
      ci.external_key || '',
      new Date(ci.created_at).toISOString(),
      new Date(ci.updated_at).toISOString(),
    ])

    // Combine headers and rows
    const csvContent = [headers, ...csvRows]
      .map((row) => row.map((field) => `"${String(field).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    // Create and download file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `ci_export_${new Date().toISOString().split('T')[0]}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  /**
   * Export data to JSON format
   */
  const handleExportJSON = (data: ConfigurationItem[]) => {
    if (data.length === 0) {
      console.warn('No data to export')
      return
    }

    // Create export object with metadata
    const exportData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        totalRecords: data.length,
        exportedBy: 'CMDB Web Interface',
      },
      data: data.map((ci) => ({
        id: ci.ci_id,
        name: ci.name,
        class: {
          id: ci.class_id,
          name: ci.class_name,
        },
        status: ci.status,
        environment: ci.environment,
        externalKey: ci.external_key,
        organizationId: ci.org_id,
        attributes: ci.attributes,
        timestamps: {
          createdAt: ci.created_at,
          updatedAt: ci.updated_at,
        },
      })),
    }

    // Create and download file
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json;charset=utf-8;',
    })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `ci_export_${new Date().toISOString().split('T')[0]}.json`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  // Row selection
  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys: React.Key[]) => {
      setSelectedRowKeys(newSelectedRowKeys)
    },
    onSelect: (record: ConfigurationItem, selected: boolean, selectedRows: ConfigurationItem[]) => {
      console.log(`record ${record.name} is ${selected ? 'selected' : 'deselected'}`, selectedRows)
    },
    onSelectAll: (
      selected: boolean,
      selectedRows: ConfigurationItem[],
      changeRows: ConfigurationItem[]
    ) => {
      console.log(`select all ${selected}`, selectedRows, changeRows)
    },
  }

  /**
   * Generic export function (defaults to CSV)
   */
  const handleExport = (data: ConfigurationItem[] = []) => {
    handleExportCSV(data)
  }

  const actions: CISelectionActions = {
    handleDelete,
    handleView,
    handleEdit,
    handleExport,
    handleExportCSV,
    handleExportJSON,
  }

  return {
    selectedRowKeys,
    rowSelection,
    actions,
    deleteCI,
  }
}
