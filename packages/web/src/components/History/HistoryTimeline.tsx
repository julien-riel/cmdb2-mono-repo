import { Timeline, Tag, Typography, Card, Collapse } from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SwapOutlined,
  UserOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import 'dayjs/locale/fr'

dayjs.extend(relativeTime)
dayjs.locale('fr')

const { Text } = Typography
const { Panel } = Collapse

interface HistoryEntry {
  history_id: string
  operation: string
  changed_at: string
  changed_by?: string
  old_values?: any
  new_values?: any
  transaction_id?: string
}

interface HistoryTimelineProps {
  data: HistoryEntry[]
  loading?: boolean
  entityName?: string
}

export const HistoryTimeline = ({ data, loading, entityName }: HistoryTimelineProps) => {
  const getOperationIcon = (operation: string) => {
    switch (operation.toUpperCase()) {
      case 'CREATE':
        return <PlusOutlined className="text-green-600" />
      case 'UPDATE':
        return <EditOutlined className="text-blue-600" />
      case 'DELETE':
        return <DeleteOutlined className="text-red-600" />
      case 'ATTRIBUTE_ADD':
      case 'ATTRIBUTE_UPDATE':
      case 'ATTRIBUTE_DELETE':
        return <SwapOutlined className="text-orange-600" />
      default:
        return <ClockCircleOutlined className="text-gray-600" />
    }
  }

  const getOperationColor = (operation: string) => {
    switch (operation.toUpperCase()) {
      case 'CREATE':
        return 'green'
      case 'UPDATE':
        return 'blue'
      case 'DELETE':
        return 'red'
      case 'ATTRIBUTE_ADD':
        return 'cyan'
      case 'ATTRIBUTE_UPDATE':
        return 'orange'
      case 'ATTRIBUTE_DELETE':
        return 'magenta'
      default:
        return 'default'
    }
  }

  const getOperationText = (operation: string) => {
    switch (operation.toUpperCase()) {
      case 'CREATE':
        return 'Création'
      case 'UPDATE':
        return 'Modification'
      case 'DELETE':
        return 'Suppression'
      case 'ATTRIBUTE_ADD':
        return "Ajout d'attribut"
      case 'ATTRIBUTE_UPDATE':
        return "Modification d'attribut"
      case 'ATTRIBUTE_DELETE':
        return "Suppression d'attribut"
      default:
        return operation
    }
  }

  const renderChangeDetails = (entry: HistoryEntry) => {
    if (!entry.old_values && !entry.new_values) return null

    const oldValues = entry.old_values || {}
    const newValues = entry.new_values || {}
    const allKeys = new Set([...Object.keys(oldValues), ...Object.keys(newValues)])

    return (
      <div className="mt-3">
        <Collapse size="small" ghost>
          <Panel
            header={<Text className="text-sm">Voir les détails des changements</Text>}
            key="details"
          >
            <div className="space-y-3">
              {Array.from(allKeys).map((key) => {
                const oldValue = oldValues[key]
                const newValue = newValues[key]

                // Skip if values are identical
                if (JSON.stringify(oldValue) === JSON.stringify(newValue)) return null

                return (
                  <div key={key} className="border-l-2 border-gray-200 pl-3">
                    <div className="font-medium text-sm text-gray-700 mb-1">{key}</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                      {oldValue !== undefined && (
                        <div>
                          <Text type="secondary">Avant:</Text>
                          <div className="bg-red-50 border border-red-200 rounded p-2 mt-1">
                            <code className="text-red-800">
                              {typeof oldValue === 'object'
                                ? JSON.stringify(oldValue, null, 2)
                                : String(oldValue)}
                            </code>
                          </div>
                        </div>
                      )}
                      {newValue !== undefined && (
                        <div>
                          <Text type="secondary">Après:</Text>
                          <div className="bg-green-50 border border-green-200 rounded p-2 mt-1">
                            <code className="text-green-800">
                              {typeof newValue === 'object'
                                ? JSON.stringify(newValue, null, 2)
                                : String(newValue)}
                            </code>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </Panel>
        </Collapse>
      </div>
    )
  }

  const timelineItems = data.map((entry) => ({
    dot: getOperationIcon(entry.operation),
    color: getOperationColor(entry.operation),
    children: (
      <div className="pb-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <Tag color={getOperationColor(entry.operation)}>
              {getOperationText(entry.operation)}
            </Tag>
            {entry.changed_by && (
              <div className="flex items-center space-x-1 text-sm text-gray-600">
                <UserOutlined />
                <Text>{entry.changed_by}</Text>
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-600">
              {dayjs(entry.changed_at).format('DD/MM/YYYY HH:mm')}
            </div>
            <div className="text-xs text-gray-400">{dayjs(entry.changed_at).fromNow()}</div>
          </div>
        </div>

        {entry.transaction_id && (
          <div className="mb-2">
            <Text code className="text-xs">
              Transaction: {entry.transaction_id}
            </Text>
          </div>
        )}

        {renderChangeDetails(entry)}
      </div>
    ),
  }))

  if (loading) {
    return (
      <Card>
        <div className="flex justify-center items-center h-32">
          <Text>Chargement de l'historique...</Text>
        </div>
      </Card>
    )
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <div className="text-center py-8">
          <ClockCircleOutlined className="text-4xl text-gray-300 mb-4" />
          <Text type="secondary">
            Aucun historique disponible{entityName ? ` pour ${entityName}` : ''}
          </Text>
        </div>
      </Card>
    )
  }

  return (
    <Card
      title={
        <div className="flex items-center space-x-2">
          <ClockCircleOutlined />
          <span>Historique des modifications</span>
          {entityName && <Text type="secondary">- {entityName}</Text>}
        </div>
      }
      extra={
        <Text type="secondary" className="text-sm">
          {data.length} modification{data.length > 1 ? 's' : ''}
        </Text>
      }
    >
      <Timeline mode="left" items={timelineItems} className="mt-4" />
    </Card>
  )
}
