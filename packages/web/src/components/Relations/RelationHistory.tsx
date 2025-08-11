import { useState } from 'react'
import {
  Modal,
  Timeline,
  Tag,
  Typography,
  Space,
  Spin,
  Alert,
  Button,
  Select,
  DatePicker,
  Empty,
  Descriptions,
} from 'antd'
import {
  HistoryOutlined,
  ClockCircleOutlined,
  UserOutlined,
  FilterOutlined,
  DownloadOutlined,
} from '@ant-design/icons'
import { useRelationHistory } from '@/hooks/useRelations'
import dayjs, { Dayjs } from 'dayjs'

const { Text, Title } = Typography
const { RangePicker } = DatePicker
const { Option } = Select

interface RelationHistoryProps {
  relationId: string
  visible: boolean
  onClose: () => void
}

export const RelationHistoryModal = ({ relationId, visible, onClose }: RelationHistoryProps) => {
  const [page, setPage] = useState(1)
  const [operationFilter, setOperationFilter] = useState<string>()
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)

  const { data: historyData, isLoading } = useRelationHistory(relationId, {
    page,
    limit: 20,
  })

  const getOperationColor = (operation: string) => {
    switch (operation) {
      case 'CREATE':
        return 'green'
      case 'UPDATE':
        return 'blue'
      case 'DELETE':
        return 'red'
      default:
        return 'default'
    }
  }

  const getOperationIcon = (operation: string) => {
    switch (operation) {
      case 'CREATE':
        return '➕'
      case 'UPDATE':
        return '✏️'
      case 'DELETE':
        return '🗑️'
      default:
        return '📝'
    }
  }

  const formatChanges = (oldValues: any, newValues: any) => {
    if (!oldValues && !newValues) return null

    const changes: string[] = []
    const allKeys = new Set([...Object.keys(oldValues || {}), ...Object.keys(newValues || {})])

    allKeys.forEach((key) => {
      const oldVal = oldValues?.[key]
      const newVal = newValues?.[key]

      if (oldVal !== newVal) {
        if (key === 'status') {
          changes.push(`Statut: ${oldVal || 'N/A'} → ${newVal || 'N/A'}`)
        } else if (key === 'confidence') {
          changes.push(
            `Confiance: ${oldVal ? `${Math.round(oldVal * 100)}%` : 'N/A'} → ${newVal ? `${Math.round(newVal * 100)}%` : 'N/A'}`
          )
        } else if (key === 'valid_from' || key === 'valid_to') {
          const label = key === 'valid_from' ? 'Valide depuis' : "Valide jusqu'à"
          changes.push(
            `${label}: ${oldVal ? dayjs(oldVal).format('DD/MM/YYYY') : 'N/A'} → ${newVal ? dayjs(newVal).format('DD/MM/YYYY') : 'N/A'}`
          )
        } else if (key === 'discovered_by') {
          changes.push(`Source: ${oldVal || 'N/A'} → ${newVal || 'N/A'}`)
        }
      }
    })

    return changes
  }

  const handleExport = () => {
    if (!historyData?.data) return

    // Prepare CSV data
    const csvData = historyData.data.map((item) => ({
      ID: item.history_id,
      Opération: item.operation,
      Date: dayjs(item.changed_at).format('DD/MM/YYYY HH:mm:ss'),
      Utilisateur: item.changed_by || 'Système',
      'Anciennes valeurs': JSON.stringify(item.old_values),
      'Nouvelles valeurs': JSON.stringify(item.new_values),
    }))

    // Convert to CSV string
    const headers = csvData[0] ? Object.keys(csvData[0]) : []
    const csvContent = [
      headers.join(','),
      ...csvData.map((row) =>
        headers
          .map((header) => {
            const value = row[header as keyof typeof row]
            return typeof value === 'string' && value.includes(',') ? `"${value}"` : value
          })
          .join(',')
      ),
    ].join('\n')

    // Download CSV
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `relation_${relationId}_history_${dayjs().format('YYYYMMDD_HHmmss')}.csv`
    link.click()
  }

  // Filter history data based on filters
  const filteredData = historyData?.data?.filter((item) => {
    if (operationFilter && item.operation !== operationFilter) {
      return false
    }
    if (dateRange && dateRange[0] && dateRange[1]) {
      const itemDate = dayjs(item.changed_at)
      if (itemDate.isBefore(dateRange[0]) || itemDate.isAfter(dateRange[1])) {
        return false
      }
    }
    return true
  })

  return (
    <Modal
      title={
        <Space direction="vertical" style={{ width: '100%' }}>
          <Title level={4} style={{ margin: 0 }}>
            <HistoryOutlined /> Historique de la relation #{relationId}
          </Title>
          <Text type="secondary">
            Consultez toutes les modifications apportées à cette relation
          </Text>
        </Space>
      }
      open={visible}
      onCancel={onClose}
      footer={[
        <Button
          key="export"
          icon={<DownloadOutlined />}
          onClick={handleExport}
          disabled={!filteredData || filteredData.length === 0}
        >
          Exporter CSV
        </Button>,
        <Button key="close" type="primary" onClick={onClose}>
          Fermer
        </Button>,
      ]}
      width={800}
      bodyStyle={{ maxHeight: '600px', overflowY: 'auto' }}
    >
      {/* Filters */}
      <div className="mb-4 p-3 bg-gray-50 rounded-lg">
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <Text strong>
            <FilterOutlined /> Filtres
          </Text>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Select
              placeholder="Filtrer par opération"
              allowClear
              value={operationFilter}
              onChange={setOperationFilter}
              style={{ width: '100%' }}
            >
              <Option value="CREATE">Création</Option>
              <Option value="UPDATE">Modification</Option>
              <Option value="DELETE">Suppression</Option>
            </Select>
            <RangePicker
              placeholder={['Date début', 'Date fin']}
              value={dateRange}
              onChange={(dates) => setDateRange(dates)}
              style={{ width: '100%' }}
              format="DD/MM/YYYY"
            />
          </div>
        </Space>
      </div>

      {/* Statistics */}
      {historyData?.meta && (
        <Alert
          message={
            <Space>
              <Text>
                Total des modifications: <strong>{historyData.meta.total}</strong>
              </Text>
              <Text>•</Text>
              <Text>
                Page {page} sur {historyData.meta.totalPages}
              </Text>
            </Space>
          }
          type="info"
          showIcon
          className="mb-4"
        />
      )}

      {/* History Timeline */}
      {isLoading ? (
        <div className="text-center py-8">
          <Spin size="large" />
        </div>
      ) : filteredData && filteredData.length > 0 ? (
        <Timeline mode="left">
          {filteredData.map((item) => {
            const changes = formatChanges(item.old_values, item.new_values)

            return (
              <Timeline.Item
                key={item.history_id}
                label={
                  <Space direction="vertical" size={0}>
                    <Text type="secondary" style={{ fontSize: '12px' }}>
                      {dayjs(item.changed_at).format('DD/MM/YYYY')}
                    </Text>
                    <Text type="secondary" style={{ fontSize: '12px' }}>
                      {dayjs(item.changed_at).format('HH:mm:ss')}
                    </Text>
                  </Space>
                }
                dot={<ClockCircleOutlined style={{ fontSize: '16px' }} />}
                color={getOperationColor(item.operation)}
              >
                <div className="p-3 bg-white rounded-lg border border-gray-200 shadow-sm">
                  <Space direction="vertical" style={{ width: '100%' }} size="small">
                    {/* Operation header */}
                    <Space>
                      <span>{getOperationIcon(item.operation)}</span>
                      <Tag color={getOperationColor(item.operation)}>{item.operation}</Tag>
                      {item.changed_by && (
                        <Text type="secondary">
                          <UserOutlined /> {item.changed_by}
                        </Text>
                      )}
                    </Space>

                    {/* Transaction ID */}
                    {item.transaction_id && (
                      <Text type="secondary" style={{ fontSize: '12px' }}>
                        Transaction: {item.transaction_id}
                      </Text>
                    )}

                    {/* Changes */}
                    {changes && changes.length > 0 && (
                      <div className="mt-2 p-2 bg-gray-50 rounded">
                        <Text strong style={{ fontSize: '13px' }}>
                          Modifications:
                        </Text>
                        <ul className="mt-1 mb-0 pl-4">
                          {changes.map((change, idx) => (
                            <li key={idx}>
                              <Text style={{ fontSize: '12px' }}>{change}</Text>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Context */}
                    {item.context && Object.keys(item.context).length > 0 && (
                      <Descriptions
                        size="small"
                        column={1}
                        title={<Text style={{ fontSize: '13px' }}>Contexte</Text>}
                      >
                        {Object.entries(item.context).map(([key, value]) => (
                          <Descriptions.Item key={key} label={key}>
                            {String(value)}
                          </Descriptions.Item>
                        ))}
                      </Descriptions>
                    )}
                  </Space>
                </div>
              </Timeline.Item>
            )
          })}
        </Timeline>
      ) : (
        <Empty description="Aucun historique trouvé" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      )}

      {/* Pagination */}
      {historyData?.meta && historyData.meta.totalPages && historyData.meta.totalPages > 1 && (
        <div className="mt-4 flex justify-center space-x-2">
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Précédent
          </Button>
          <Text>
            Page {page} sur {historyData.meta?.totalPages || 1}
          </Text>
          <Button
            disabled={page === (historyData.meta?.totalPages || 1)}
            onClick={() => setPage(page + 1)}
          >
            Suivant
          </Button>
        </div>
      )}
    </Modal>
  )
}
