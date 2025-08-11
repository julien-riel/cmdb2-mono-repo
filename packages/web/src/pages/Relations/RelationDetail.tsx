import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Card,
  Descriptions,
  Tag,
  Button,
  Space,
  Tabs,
  Alert,
  Skeleton,
  Typography,
  Breadcrumb,
  Empty,
} from 'antd'
import { ArrowLeftOutlined, EditOutlined, DeleteOutlined, HistoryOutlined } from '@ant-design/icons'
import { useRelation, useRelationHistory, useDeleteRelation } from '@/hooks/useRelations'
import { useAuthStore } from '@/stores/authStore'
import { EditRelationModal } from '@/components/Relations/EditRelationModal'

const { Title, Text } = Typography
// const { TabPane } = Tabs

export const RelationDetail = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { hasPermission } = useAuthStore()
  const [activeTab, setActiveTab] = useState('overview')
  const [editModalVisible, setEditModalVisible] = useState(false)

  const { data: relation, isLoading, error } = useRelation(id!)
  const { data: historyData } = useRelationHistory(id!, { limit: 20 })
  const deleteRelation = useDeleteRelation()

  const handleDelete = async () => {
    if (!relation) return

    if (window.confirm(`Êtes-vous sûr de vouloir supprimer cette relation ?`)) {
      try {
        await deleteRelation.mutateAsync(relation.rel_id)
        navigate('/relations')
      } catch (error) {
        console.error('Erreur lors de la suppression:', error)
      }
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton active />
        <Skeleton active />
        <Skeleton active />
      </div>
    )
  }

  if (error || !relation) {
    return (
      <Alert
        message="Erreur"
        description="Impossible de charger les détails de la relation."
        type="error"
        showIcon
      />
    )
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { title: <Link to="/relations">Relations</Link> },
          { title: `${relation.rel_type_name} (${relation.rel_id})` },
        ]}
      />

      {/* Header */}
      <div className="flex justify-between items-start">
        <div className="flex items-center space-x-4">
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/relations')}>
            Retour
          </Button>
          <div>
            <Title level={2} className="!mb-2">
              Relation: {relation.rel_type_name}
            </Title>
            <Space>
              <Link to={`/ci/${relation.src_ci_id}`} className="text-blue-600">
                {relation.src_ci_name || `CI ${relation.src_ci_id}`}
              </Link>
              <Text type="secondary">→</Text>
              <Link to={`/ci/${relation.dst_ci_id}`} className="text-blue-600">
                {relation.dst_ci_name || `CI ${relation.dst_ci_id}`}
              </Link>
            </Space>
          </div>
        </div>

        <Space>
          {hasPermission('relation:update') && (
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={() => {
                setEditModalVisible(true)
              }}
            >
              Modifier
            </Button>
          )}
          {hasPermission('relation:delete') && (
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={handleDelete}
              loading={deleteRelation.isPending}
            >
              Supprimer
            </Button>
          )}
        </Space>
      </div>

      {/* Content Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'overview',
            label: "Vue d'ensemble",
            children: (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Basic Information */}
                <Card title="Informations générales">
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="ID">
                      <Text code>{relation.rel_id}</Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="Type">
                      <Tag color="blue">{relation.rel_type_name}</Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Statut">
                      <Tag color={relation.status === 'active' ? 'green' : 'default'}>
                        {relation.status}
                      </Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Source">
                      <Link to={`/ci/${relation.src_ci_id}`} className="text-blue-600">
                        {relation.src_ci_name || `CI ${relation.src_ci_id}`}
                      </Link>
                    </Descriptions.Item>
                    <Descriptions.Item label="Destination">
                      <Link to={`/ci/${relation.dst_ci_id}`} className="text-blue-600">
                        {relation.dst_ci_name || `CI ${relation.dst_ci_id}`}
                      </Link>
                    </Descriptions.Item>
                    <Descriptions.Item label="Confiance">
                      {relation.confidence || 'Non définie'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Découvert par">
                      {relation.discovered_by || 'Non défini'}
                    </Descriptions.Item>
                  </Descriptions>
                </Card>

                {/* Validity Period */}
                <Card title="Période de validité">
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="Valide depuis">
                      {relation.valid_from ? (
                        new Date(relation.valid_from).toLocaleString('fr-FR')
                      ) : (
                        <Text type="secondary">Non définie</Text>
                      )}
                    </Descriptions.Item>
                    <Descriptions.Item label="Valide jusqu'à">
                      {relation.valid_to ? (
                        new Date(relation.valid_to).toLocaleString('fr-FR')
                      ) : (
                        <Text type="secondary">Non définie</Text>
                      )}
                    </Descriptions.Item>
                  </Descriptions>
                </Card>
              </div>
            ),
          },
          {
            key: 'history',
            label: (
              <span>
                <HistoryOutlined />
                Historique
              </span>
            ),
            children: (
              <Card>
                {historyData ? (
                  historyData.data && historyData.data.length > 0 ? (
                    <div className="space-y-4">
                      {historyData.data.map((entry: any) => (
                        <div key={entry.history_id} className="border-l-4 border-blue-500 pl-4">
                          <div className="flex justify-between items-start">
                            <div>
                              <Tag
                                color={
                                  entry.operation === 'CREATE'
                                    ? 'green'
                                    : entry.operation === 'DELETE'
                                      ? 'red'
                                      : 'blue'
                                }
                              >
                                {entry.operation}
                              </Tag>
                              <Text type="secondary" className="ml-2">
                                {entry.changed_by || 'Système'}
                              </Text>
                            </div>
                            <Text type="secondary">
                              {new Date(entry.changed_at).toLocaleString('fr-FR')}
                            </Text>
                          </div>
                          {(entry.old_values || entry.new_values) && (
                            <div className="mt-2 space-y-1">
                              {entry.old_values && (
                                <details className="text-sm">
                                  <summary className="cursor-pointer text-gray-600">
                                    Anciennes valeurs
                                  </summary>
                                  <pre className="bg-gray-100 p-2 rounded mt-1 overflow-auto">
                                    {JSON.stringify(entry.old_values, null, 2)}
                                  </pre>
                                </details>
                              )}
                              {entry.new_values && (
                                <details className="text-sm">
                                  <summary className="cursor-pointer text-gray-600">
                                    Nouvelles valeurs
                                  </summary>
                                  <pre className="bg-gray-100 p-2 rounded mt-1 overflow-auto">
                                    {JSON.stringify(entry.new_values, null, 2)}
                                  </pre>
                                </details>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Empty
                      description="Aucun historique disponible"
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                    />
                  )
                ) : (
                  <Skeleton active />
                )}
              </Card>
            ),
          },
        ]}
      />
      
      {/* Edit Modal */}
      <EditRelationModal
        visible={editModalVisible}
        relation={relation}
        onClose={() => setEditModalVisible(false)}
        onSuccess={() => {
          setEditModalVisible(false)
          // The query will be invalidated by the mutation hook
          window.location.reload() // Simple refresh to show updated data
        }}
      />
    </div>
  )
}
