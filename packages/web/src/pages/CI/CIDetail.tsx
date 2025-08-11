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
  Tooltip,
} from 'antd'
import {
  ArrowLeftOutlined,
  EditOutlined,
  DeleteOutlined,
  HistoryOutlined,
  NodeIndexOutlined,
  PlusOutlined,
  InfoCircleOutlined,
  CalendarOutlined,
  NumberOutlined,
  FileTextOutlined,
  CheckSquareOutlined,
  CodeOutlined,
} from '@ant-design/icons'
import { useCI, useCIHistory, useCIRelations, useDeleteCI } from '@/hooks/useCIs'
import { useAuthStore } from '@/stores/authStore'
import { RelationGraph } from '@/components/Relations/RelationGraph'
import type { components } from '@/types/api'

const { Title, Text } = Typography

type CIStatus = components['schemas']['CIStatus']
type CIAttribute = components['schemas']['CIAttribute']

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

const getDataTypeIcon = (dataType: string) => {
  switch (dataType) {
    case 'string':
    case 'text':
      return <FileTextOutlined />
    case 'number':
    case 'int':
    case 'float':
      return <NumberOutlined />
    case 'bool':
      return <CheckSquareOutlined />
    case 'date':
    case 'timestamp':
      return <CalendarOutlined />
    case 'json':
      return <CodeOutlined />
    default:
      return <InfoCircleOutlined />
  }
}

const AttributeValue = ({ attribute }: { attribute: CIAttribute }) => {
  const renderValue = (value: unknown) => {
    if (value === null || value === undefined) {
      return <Text type="secondary">-</Text>
    }

    switch (attribute.data_type) {
      case 'bool':
        return value ? 'Oui' : 'Non'
      case 'date':
      case 'timestamp':
        return new Date(value as string).toLocaleDateString('fr-FR')
      case 'json':
        return <Text code>{JSON.stringify(value, null, 2)}</Text>
      case 'text':
      case 'string':
      default:
        return String(value)
    }
  }

  return (
    <div>
      {Array.isArray(attribute.value)
        ? attribute.value.map((val, idx) => <div key={idx}>{renderValue(val)}</div>)
        : renderValue(attribute.value)}
      {attribute.units && <Text type="secondary"> {attribute.units}</Text>}
    </div>
  )
}

export const CIDetail = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { hasPermission } = useAuthStore()
  const [activeTab, setActiveTab] = useState('overview')

  const { data: ci, isLoading, error } = useCI(id!)
  const { data: historyData } = useCIHistory(id!, { limit: 20 })
  const { data: relations } = useCIRelations(id!)
  const deleteCI = useDeleteCI()

  const handleDelete = async () => {
    if (!ci) return

    if (window.confirm(`Êtes-vous sûr de vouloir supprimer le CI "${ci.name}" ?`)) {
      try {
        await deleteCI.mutateAsync(ci.ci_id)
        navigate('/ci')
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

  if (error || !ci) {
    return (
      <Alert
        message="Erreur"
        description="Impossible de charger les détails du CI."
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
          { title: <Link to="/ci">Configuration Items</Link> },
          { title: ci.name },
        ]}
      />

      {/* Header */}
      <div className="flex justify-between items-start">
        <div className="flex items-center space-x-4">
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/ci')}>
            Retour
          </Button>
          <div>
            <Title level={2} className="!mb-2">
              {ci.name}
            </Title>
            <Space>
              <Tag color="blue">{ci.class_name}</Tag>
              <Tag color={statusColors[ci.status]}>{statusLabels[ci.status]}</Tag>
              {ci.environment && <Tag color="green">{ci.environment}</Tag>}
            </Space>
          </div>
        </div>

        <Space>
          {hasPermission('ci:update') && (
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={() => navigate(`/ci/${ci.ci_id}/edit`)}
            >
              Modifier
            </Button>
          )}
          {hasPermission('ci:delete') && (
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={handleDelete}
              loading={deleteCI.isPending}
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
                      <Text code>{ci.ci_id}</Text>
                    </Descriptions.Item>
                    <Descriptions.Item label="Nom">
                      <strong>{ci.name}</strong>
                    </Descriptions.Item>
                    <Descriptions.Item label="Classe">
                      <Tag color="blue">{ci.class_name}</Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Statut">
                      <Tag color={statusColors[ci.status]}>{statusLabels[ci.status]}</Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Environnement">
                      {ci.environment ? (
                        <Tag color="green">{ci.environment}</Tag>
                      ) : (
                        <Text type="secondary">Non défini</Text>
                      )}
                    </Descriptions.Item>
                    <Descriptions.Item label="Clé externe">
                      {ci.external_key ? (
                        <Text code>{ci.external_key}</Text>
                      ) : (
                        <Text type="secondary">Non définie</Text>
                      )}
                    </Descriptions.Item>
                  </Descriptions>
                </Card>

                {/* Metadata */}
                <Card title="Métadonnées">
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="Créé le">
                      {new Date(ci.created_at).toLocaleString('fr-FR')}
                    </Descriptions.Item>
                    <Descriptions.Item label="Modifié le">
                      {new Date(ci.updated_at).toLocaleString('fr-FR')}
                    </Descriptions.Item>
                    <Descriptions.Item label="Organisation">
                      {ci.org_id || <Text type="secondary">Non définie</Text>}
                    </Descriptions.Item>
                  </Descriptions>
                </Card>
              </div>
            ),
          },
          {
            key: 'attributes',
            label: 'Attributs',
            children: (
              ci.attributes && ci.attributes.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {ci.attributes.map((attr) => (
                    <Card
                      key={attr.attr_id}
                      size="small"
                      className="hover:shadow-md transition-shadow"
                      title={
                        <div className="flex items-center space-x-2">
                          <span className="text-blue-600">{getDataTypeIcon(attr.data_type)}</span>
                          <Text strong className="truncate">
                            {attr.name}
                          </Text>
                          {attr.description && (
                            <Tooltip title={attr.description} placement="top">
                              <InfoCircleOutlined className="text-gray-400 cursor-help" title={attr.description} />
                            </Tooltip>
                          )}
                        </div>
                      }
                      extra={
                        <div className="flex space-x-1">
                          <Tag color="purple">
                            {attr.data_type}
                          </Tag>
                          {attr.is_multi && (
                            <Tag color="orange">
                              Multi
                            </Tag>
                          )}
                        </div>
                      }
                    >
                      <div className="pt-2">
                        <AttributeValue attribute={attr} />
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <Empty description="Aucun attribut défini" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                </Card>
              )
            ),
          },
          {
            key: 'relations',
            label: (
              <span>
                <NodeIndexOutlined />
                Relations
              </span>
            ),
            children: (
              <div className="space-y-6">
                {/* Graph View */}
                <RelationGraph ciId={ci.ci_id} onNodeClick={(ciId) => navigate(`/ci/${ciId}`)} />

                {/* List View */}
                <Card
                  title="Liste des relations"
                  extra={
                    hasPermission('relation:create') && (
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => navigate(`/relations/create?sourceCI=${ci.ci_id}`)}
                      >
                        Ajouter une relation
                      </Button>
                    )
                  }
                >
                  {relations ? (
                    <div className="space-y-4">
                      {relations.outgoing_relations.length > 0 && (
                        <div>
                          <Title level={4}>Relations sortantes</Title>
                          <div className="space-y-2">
                            {relations.outgoing_relations.map((rel) => (
                              <div
                                key={rel.rel_id}
                                className="flex items-center justify-between p-2 bg-gray-50 rounded hover:bg-gray-100 transition-colors"
                              >
                                <div className="flex items-center space-x-2">
                                  <Text>{ci.name}</Text>
                                  <Text type="secondary">→</Text>
                                  <Link
                                    to={`/relations/${rel.rel_id}`}
                                    className="text-blue-600 hover:text-blue-800"
                                  >
                                    <Tag color="blue">{rel.rel_type_name}</Tag>
                                  </Link>
                                  <Text type="secondary">→</Text>
                                  <Link to={`/ci/${rel.dst_ci_id}`} className="text-blue-600">
                                    {rel.dst_ci_name}
                                  </Link>
                                </div>
                                <Tag color={rel.status === 'active' ? 'green' : 'default'}>
                                  {rel.status}
                                </Tag>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {relations.incoming_relations.length > 0 && (
                        <div>
                          <Title level={4}>Relations entrantes</Title>
                          <div className="space-y-2">
                            {relations.incoming_relations.map((rel) => (
                              <div
                                key={rel.rel_id}
                                className="flex items-center justify-between p-2 bg-gray-50 rounded hover:bg-gray-100 transition-colors"
                              >
                                <div className="flex items-center space-x-2">
                                  <Link to={`/ci/${rel.src_ci_id}`} className="text-blue-600">
                                    {rel.src_ci_name}
                                  </Link>
                                  <Text type="secondary">→</Text>
                                  <Link
                                    to={`/relations/${rel.rel_id}`}
                                    className="text-blue-600 hover:text-blue-800"
                                  >
                                    <Tag color="blue">{rel.rel_type_name}</Tag>
                                  </Link>
                                  <Text type="secondary">→</Text>
                                  <Text>{ci.name}</Text>
                                </div>
                                <Tag color={rel.status === 'active' ? 'green' : 'default'}>
                                  {rel.status}
                                </Tag>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {relations.outgoing_relations.length === 0 &&
                        relations.incoming_relations.length === 0 && (
                          <Empty
                            description="Aucune relation trouvée"
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                          />
                        )}
                    </div>
                  ) : (
                    <Skeleton active />
                  )}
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
    </div>
  )
}
