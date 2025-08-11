import { useMemo } from 'react'
import { Table, Tag, Typography, Empty, Alert } from 'antd'
import { Link } from 'react-router-dom'
import type { ColumnsType } from 'antd/es/table'
import type { components } from '@/types/api'
import { CIActions } from './CIActions'
import type { CISelectionActions } from '@/hooks/useCISelection'

const { Text } = Typography

type ConfigurationItem = components['schemas']['ConfigurationItem']
type CIStatus = components['schemas']['CIStatus']

/**
 * Data structure for CI table containing items and pagination metadata
 */
interface CITableData {
  /** Array of configuration items to display */
  data?: ConfigurationItem[]
  /** Pagination and metadata information */
  meta?: {
    /** Total number of items across all pages */
    total?: number
    /** Current page number */
    page?: number
    /** Number of items per page */
    limit?: number
  }
}

const statusColors: Record<CIStatus, string> = {
  identified: 'default',
  planned: 'processing',
  approved: 'success',
  in_build: 'warning',
  in_test: 'orange',
  in_production: 'green',
  in_maintenance: 'cyan',
  retired: 'red',
  archived: 'default',
}

const statusLabels: Record<CIStatus, string> = {
  identified: 'Identifié',
  planned: 'Planifié',
  approved: 'Approuvé',
  in_build: 'En construction',
  in_test: 'En test',
  in_production: 'En production',
  in_maintenance: 'En maintenance',
  retired: 'Retiré',
  archived: 'Archivé',
}

/**
 * Props for the CI table component
 */
interface CITableProps {
  /** CI data with pagination metadata */
  data?: CITableData
  /** Loading state indicator */
  isLoading: boolean
  /** Error object if request failed */
  error: any
  /** Current page number */
  page: number
  /** Number of items per page */
  limit: number
  /** Callback for pagination/sorting changes */
  onTableChange: (pagination: any) => void
  /** Actions for row selection and operations */
  selectionActions: CISelectionActions
  /** Delete CI mutation function */
  deleteCI: any
  /** Permission checker function */
  hasPermission: (permission: string) => boolean
}

export const CITableComponent = ({
  data,
  isLoading,
  error,
  page,
  limit,
  onTableChange,
  selectionActions,
  deleteCI,
  hasPermission,
}: CITableProps) => {
  // Table columns
  const columns: ColumnsType<ConfigurationItem> = useMemo(
    () => [
      {
        title: 'Nom',
        dataIndex: 'name',
        key: 'name',
        render: (name: string, record: ConfigurationItem) => (
          <Link to={`/ci/${record.ci_id}`} className="text-blue-600 hover:text-blue-800">
            <strong>{name}</strong>
          </Link>
        ),
        sorter: true,
      },
      {
        title: 'Classe',
        dataIndex: 'class_name',
        key: 'class_name',
        render: (className: string) => <Tag color="blue">{className}</Tag>,
      },
      {
        title: 'Statut',
        dataIndex: 'status',
        key: 'status',
        render: (status: CIStatus) => (
          <Tag color={statusColors[status]}>{statusLabels[status]}</Tag>
        ),
      },
      {
        title: 'Environnement',
        dataIndex: 'environment',
        key: 'environment',
        render: (env: string | null) =>
          env ? <Tag color="green">{env}</Tag> : <Text type="secondary">-</Text>,
      },
      {
        title: 'Clé externe',
        dataIndex: 'external_key',
        key: 'external_key',
        render: (key: string | null) =>
          key ? <Text code>{key}</Text> : <Text type="secondary">-</Text>,
      },
      {
        title: 'Modifié le',
        dataIndex: 'updated_at',
        key: 'updated_at',
        render: (date: string) => new Date(date).toLocaleDateString('fr-FR'),
        sorter: true,
      },
      {
        title: 'Actions',
        key: 'actions',
        render: (_, record: ConfigurationItem) => (
          <CIActions
            record={record}
            actions={selectionActions}
            deleteCI={deleteCI}
            hasPermission={hasPermission}
          />
        ),
      },
    ],
    [selectionActions, deleteCI, hasPermission]
  )

  return (
    <>
      {error && (
        <Alert
          message="Erreur de chargement"
          description="Impossible de charger les CIs. Veuillez réessayer."
          type="error"
          showIcon
          className="mb-4"
        />
      )}

      {data?.meta && (
        <div className="mb-4">
          <Text type="secondary">
            {data.meta.total} résultat{(data.meta.total || 0) > 1 ? 's' : ''} trouvé
            {(data.meta.total || 0) > 1 ? 's' : ''}
          </Text>
        </div>
      )}

      <Table<ConfigurationItem>
        columns={columns}
        dataSource={data?.data}
        rowKey="ci_id"
        loading={isLoading}
        pagination={{
          current: page,
          pageSize: limit,
          total: data?.meta?.total || 0,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} sur ${total} éléments`,
          pageSizeOptions: ['10', '20', '50', '100'],
        }}
        onChange={onTableChange}
        locale={{
          emptyText: <Empty description="Aucun CI trouvé" image={Empty.PRESENTED_IMAGE_SIMPLE} />,
        }}
        scroll={{ x: 800 }}
      />
    </>
  )
}
