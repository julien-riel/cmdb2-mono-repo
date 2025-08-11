import { useState } from 'react'
import {
  Table,
  Card,
  Button,
  Space,
  Tag,
  Input,
  Select,
  App,
  Popconfirm,
  Typography,
  Tooltip,
  Progress,
} from 'antd'
import {
  EditOutlined,
  DeleteOutlined,
  ExportOutlined,
  SearchOutlined,
  ReloadOutlined,
  HistoryOutlined,
} from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { useRelations, useRelationTypes, useDeleteRelation } from '@/hooks/useRelations'
import { EditRelationModal } from './EditRelationModal'
import { RelationHistoryModal } from './RelationHistory'
import { useAuthStore } from '@/stores/authStore'
import type { components } from '@/types/api'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'

const { Search } = Input
const { Option } = Select
const { Text } = Typography

type CIRelation = components['schemas']['CIRelation']

interface RelationTableProps {
  ciId?: string // If provided, shows relations for specific CI
}

export const RelationTable = ({ ciId }: RelationTableProps) => {
  const { hasPermission } = useAuthStore()
  const { message } = App.useApp()
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [searchText, setSearchText] = useState('')
  const [selectedRelationType, setSelectedRelationType] = useState<string>()
  const [selectedStatus, setSelectedStatus] = useState<string>()
  const [editingRelation, setEditingRelation] = useState<CIRelation | null>(null)
  const [showHistoryModal, setShowHistoryModal] = useState(false)
  const [historyRelationId, setHistoryRelationId] = useState<string | null>(null)

  // Query params based on filters
  const queryParams = {
    page: currentPage,
    limit: pageSize,
    ...(ciId && { src_ci_id: ciId }),
    ...(searchText && { search: searchText }),
    ...(selectedRelationType && { rel_type_id: selectedRelationType }),
    ...(selectedStatus && { status: selectedStatus }),
  }

  const { data: relationsData, isLoading, refetch } = useRelations(queryParams)
  const { data: relationTypes } = useRelationTypes()
  const deleteRelation = useDeleteRelation()

  const handleEditSuccess = () => {
    message.success('Relation mise à jour avec succès')
    setEditingRelation(null)
    refetch()
  }

  const handleViewHistory = (relationId: string) => {
    setHistoryRelationId(relationId)
    setShowHistoryModal(true)
  }

  const handleDelete = async (relationId: string) => {
    try {
      await deleteRelation.mutateAsync(relationId)
      message.success('Relation supprimée avec succès')
    } catch (_error) {
      message.error('Erreur lors de la suppression de la relation')
    }
  }

  const handleExport = () => {
    // TODO: Implement export functionality
    message.info("Fonctionnalité d'export en cours de développement")
  }

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active':
        return 'green'
      case 'inactive':
        return 'red'
      case 'pending':
        return 'orange'
      default:
        return 'default'
    }
  }

  const columns: ColumnsType<CIRelation> = [
    {
      title: 'ID',
      dataIndex: 'rel_id',
      key: 'rel_id',
      width: 80,
      render: (id: string) => <Text code>{id}</Text>,
    },
    {
      title: 'CI Source',
      dataIndex: 'src_ci_name',
      key: 'src_ci_name',
      render: (name: string, record: CIRelation) => (
        <Link to={`/ci/${record.src_ci_id}`} className="text-blue-600">
          {name || `CI ${record.src_ci_id}`}
        </Link>
      ),
    },
    {
      title: 'Type de Relation',
      dataIndex: 'rel_type_name',
      key: 'rel_type_name',
      render: (typeName: string) => <Tag color="blue">{typeName || 'Non défini'}</Tag>,
    },
    {
      title: 'CI Destination',
      dataIndex: 'dst_ci_name',
      key: 'dst_ci_name',
      render: (name: string, record: CIRelation) => (
        <Link to={`/ci/${record.dst_ci_id}`} className="text-blue-600">
          {name || `CI ${record.dst_ci_id}`}
        </Link>
      ),
    },
    {
      title: 'Statut',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => <Tag color={getStatusColor(status)}>{status}</Tag>,
    },
    {
      title: 'Confiance',
      dataIndex: 'confidence',
      key: 'confidence',
      width: 120,
      render: (confidence: number | null) =>
        confidence !== null ? (
          <Progress
            percent={Math.round(confidence * 100)}
            size="small"
            strokeColor={{
              '0%': '#ff4d4f',
              '50%': '#faad14',
              '100%': '#52c41a',
            }}
          />
        ) : (
          '-'
        ),
    },
    {
      title: 'Validité',
      key: 'validity',
      render: (record: CIRelation) => {
        const validFrom = record.valid_from ? dayjs(record.valid_from).format('DD/MM/YYYY') : '-'
        const validTo = record.valid_to ? dayjs(record.valid_to).format('DD/MM/YYYY') : '-'
        return (
          <div className="text-sm">
            <div>Du: {validFrom}</div>
            <div>Au: {validTo}</div>
          </div>
        )
      },
    },
    {
      title: 'Créé le',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => dayjs(date).format('DD/MM/YYYY HH:mm'),
    },
    {
      title: 'Actions',
      key: 'actions',
      fixed: 'right',
      width: 150,
      render: (record: CIRelation) => (
        <Space>
          <Tooltip title="Historique">
            <Button
              aria-label="Historique"
              icon={<HistoryOutlined />}
              size="small"
              onClick={() => handleViewHistory(record.rel_id)}
            />
          </Tooltip>
          {hasPermission('relation:update') && (
            <Tooltip title="Modifier">
              <Button
                aria-label="Modifier"
                icon={<EditOutlined />}
                size="small"
                onClick={() => setEditingRelation(record)}
              />
            </Tooltip>
          )}
          {hasPermission('relation:delete') && (
            <Popconfirm
              title="Êtes-vous sûr de vouloir supprimer cette relation ?"
              onConfirm={() => handleDelete(record.rel_id)}
              okText="Oui"
              cancelText="Non"
            >
              <Tooltip title="Supprimer">
                <Button aria-label="Supprimer" icon={<DeleteOutlined />} size="small" danger />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  return (
    <Card
      title="Relations"
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => refetch()} size="small">
            Actualiser
          </Button>
          <Button icon={<ExportOutlined />} onClick={handleExport} size="small">
            Exporter
          </Button>
        </Space>
      }
    >
      {/* Filters */}
      <div className="mb-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        <Search
          placeholder="Rechercher..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          prefix={<SearchOutlined />}
        />
        <Select
          placeholder="Type de relation"
          value={selectedRelationType}
          onChange={setSelectedRelationType}
          allowClear
        >
          {relationTypes?.map((type) => (
            <Option key={type.rel_type_id} value={type.rel_type_id}>
              {type.name}
            </Option>
          ))}
        </Select>
        <Select placeholder="Statut" value={selectedStatus} onChange={setSelectedStatus} allowClear>
          <Option value="active">Actif</Option>
          <Option value="inactive">Inactif</Option>
          <Option value="pending">En attente</Option>
        </Select>
      </div>

      {/* Table */}
      <Table
        columns={columns}
        dataSource={relationsData?.data || []}
        rowKey="rel_id"
        loading={isLoading}
        pagination={{
          current: currentPage,
          pageSize,
          total: relationsData?.meta?.total || 0,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} de ${total} relations`,
          onChange: (page, size) => {
            setCurrentPage(page)
            setPageSize(size || 20)
          },
        }}
        scroll={{ x: 1200 }}
      />

      {/* Modals */}
      <EditRelationModal
        visible={!!editingRelation}
        relation={editingRelation}
        onClose={() => setEditingRelation(null)}
        onSuccess={handleEditSuccess}
        onViewHistory={handleViewHistory}
      />

      {historyRelationId && (
        <RelationHistoryModal
          relationId={historyRelationId}
          visible={showHistoryModal}
          onClose={() => {
            setShowHistoryModal(false)
            setHistoryRelationId(null)
          }}
        />
      )}
    </Card>
  )
}
