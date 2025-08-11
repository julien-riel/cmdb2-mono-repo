import { useState } from 'react'
import {
  Card,
  Table,
  Input,
  Select,
  DatePicker,
  Button,
  Space,
  Tag,
  Typography,
  Modal,
  Alert,
  Tabs,
  Statistic,
  Row,
  Col,
  Progress,
} from 'antd'
import {
  AuditOutlined,
  SearchOutlined,
  ExportOutlined,
  ReloadOutlined,
  HistoryOutlined,
  UserOutlined,
  ClockCircleOutlined,
  DashboardOutlined,
  BarChartOutlined,
  RiseOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { Link } from 'react-router-dom'
import type { ColumnsType } from 'antd/es/table'
import dayjs, { type Dayjs } from 'dayjs'

const { Title, Text } = Typography
const { Search } = Input
const { Option } = Select
const { RangePicker } = DatePicker

// Mock data - In real app, this would come from API
interface AuditEntry {
  id: string
  timestamp: string
  operation:
    | 'CREATE'
    | 'UPDATE'
    | 'DELETE'
    | 'ATTRIBUTE_ADD'
    | 'ATTRIBUTE_UPDATE'
    | 'ATTRIBUTE_DELETE'
  entityType: 'CI' | 'RELATION' | 'CLASS' | 'ATTRIBUTE'
  entityId: string
  entityName: string
  userId: string
  userName: string
  changes?: {
    field: string
    oldValue: any
    newValue: any
  }[]
  transactionId?: string
}

const mockAuditData: AuditEntry[] = [
  {
    id: '1',
    timestamp: '2024-01-15T10:30:00Z',
    operation: 'CREATE',
    entityType: 'CI',
    entityId: '101',
    entityName: 'Server-Web-01',
    userId: 'user1',
    userName: 'John Doe',
    transactionId: 'tx_001',
  },
  {
    id: '2',
    timestamp: '2024-01-15T09:15:00Z',
    operation: 'UPDATE',
    entityType: 'CI',
    entityId: '102',
    entityName: 'Database-Main',
    userId: 'user2',
    userName: 'Jane Smith',
    changes: [
      { field: 'status', oldValue: 'active', newValue: 'maintenance' },
      { field: 'environment', oldValue: 'production', newValue: 'staging' },
    ],
    transactionId: 'tx_002',
  },
  {
    id: '3',
    timestamp: '2024-01-15T08:45:00Z',
    operation: 'DELETE',
    entityType: 'RELATION',
    entityId: '201',
    entityName: 'depends_on',
    userId: 'user1',
    userName: 'John Doe',
    transactionId: 'tx_003',
  },
  {
    id: '4',
    timestamp: '2024-01-15T08:00:00Z',
    operation: 'ATTRIBUTE_ADD',
    entityType: 'CLASS',
    entityId: '301',
    entityName: 'Server',
    userId: 'user2',
    userName: 'Jane Smith',
    transactionId: 'tx_004',
  },
  {
    id: '5',
    timestamp: '2024-01-14T16:22:00Z',
    operation: 'CREATE',
    entityType: 'RELATION',
    entityId: '202',
    entityName: 'hosts',
    userId: 'user1',
    userName: 'John Doe',
    transactionId: 'tx_005',
  },
  {
    id: '6',
    timestamp: '2024-01-14T15:45:00Z',
    operation: 'UPDATE',
    entityType: 'CI',
    entityId: '103',
    entityName: 'Load-Balancer-01',
    userId: 'user3',
    userName: 'Admin User',
    changes: [{ field: 'ip_address', oldValue: '192.168.1.10', newValue: '192.168.1.15' }],
    transactionId: 'tx_006',
  },
]

// Mock des métriques pour le dashboard
const mockMetrics = {
  today: {
    total: 45,
    creates: 12,
    updates: 28,
    deletes: 5,
  },
  thisWeek: {
    total: 342,
    creates: 89,
    updates: 198,
    deletes: 34,
    attributeChanges: 21,
  },
  thisMonth: {
    total: 1456,
    creates: 387,
    updates: 834,
    deletes: 142,
    attributeChanges: 93,
  },
  topUsers: [
    { name: 'John Doe', count: 67, percentage: 35 },
    { name: 'Jane Smith', count: 45, percentage: 24 },
    { name: 'Admin User', count: 38, percentage: 20 },
    { name: 'Bob Wilson', count: 25, percentage: 13 },
    { name: 'Alice Brown', count: 15, percentage: 8 },
  ],
  entityDistribution: {
    CI: 156,
    RELATION: 87,
    CLASS: 23,
    ATTRIBUTE: 34,
  },
  recentTrends: [
    { date: '2024-01-15', creates: 12, updates: 28, deletes: 5 },
    { date: '2024-01-14', creates: 18, updates: 32, deletes: 3 },
    { date: '2024-01-13', creates: 15, updates: 25, deletes: 7 },
    { date: '2024-01-12', creates: 9, updates: 19, deletes: 2 },
    { date: '2024-01-11', creates: 22, updates: 31, deletes: 8 },
  ],
}

export const Audit = () => {
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [searchText, setSearchText] = useState('')
  const [selectedOperation, setSelectedOperation] = useState<string>()
  const [selectedEntityType, setSelectedEntityType] = useState<string>()
  const [selectedUser, setSelectedUser] = useState<string>()
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null)
  const [selectedEntry, setSelectedEntry] = useState<AuditEntry | null>(null)
  const [activeTab, setActiveTab] = useState('dashboard')

  // Mock loading state
  const isLoading = false

  // Filter data based on current filters
  const filteredData = mockAuditData.filter((entry) => {
    if (searchText) {
      const searchLower = searchText.toLowerCase()
      const matchesEntity = entry.entityName.toLowerCase().includes(searchLower)
      const matchesUser = entry.userName.toLowerCase().includes(searchLower)
      const matchesUserId = entry.userId.toLowerCase().includes(searchLower)
      const matchesEntityId = entry.entityId.toLowerCase().includes(searchLower)
      const matchesTransaction = entry.transactionId?.toLowerCase().includes(searchLower)

      if (
        !matchesEntity &&
        !matchesUser &&
        !matchesUserId &&
        !matchesEntityId &&
        !matchesTransaction
      ) {
        return false
      }
    }
    if (selectedOperation && entry.operation !== selectedOperation) return false
    if (selectedEntityType && entry.entityType !== selectedEntityType) return false
    if (selectedUser && entry.userId !== selectedUser) return false
    if (dateRange) {
      const entryDate = dayjs(entry.timestamp)
      if (
        !entryDate.isAfter(dateRange[0]) ||
        !entryDate.isBefore(dayjs(dateRange[1]).add(1, 'second'))
      )
        return false
    }
    return true
  })

  const getOperationColor = (operation: string) => {
    switch (operation) {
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

  const getEntityTypeIcon = (entityType: string) => {
    switch (entityType) {
      case 'CI':
        return '🖥️'
      case 'RELATION':
        return '🔗'
      case 'CLASS':
        return '📋'
      case 'ATTRIBUTE':
        return '🏷️'
      default:
        return '📄'
    }
  }

  const handleExport = () => {
    if (filteredData.length === 0) {
      Modal.warning({
        title: 'Aucune donnée à exporter',
        content: "Aucune entrée d'audit ne correspond aux filtres actuels.",
        okText: 'Compris',
      })
      return
    }

    const exportData = filteredData.map((entry) => ({
      'Date/Heure': dayjs(entry.timestamp).format('DD/MM/YYYY HH:mm:ss'),
      Opération: entry.operation,
      "Type d'Entité": entry.entityType,
      "Nom de l'Entité": entry.entityName,
      'ID Entité': entry.entityId,
      Utilisateur: entry.userName,
      'ID Utilisateur': entry.userId,
      'ID Transaction': entry.transactionId || '',
      'Nombre de Changements': entry.changes ? entry.changes.length : 0,
      'Détails des Changements': entry.changes
        ? entry.changes.map((c) => `${c.field}: ${c.oldValue} → ${c.newValue}`).join(' | ')
        : '',
    }))

    // Create CSV content
    const firstRow = exportData[0]
    if (!firstRow) return

    const csvHeaders = Object.keys(firstRow).join(',')
    const csvRows = exportData
      .map((row) =>
        Object.values(row)
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n')
    const csvContent = `${csvHeaders}\n${csvRows}`

    // Create and download file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `audit-export-${dayjs().format('YYYY-MM-DD-HH-mm')}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    // Show success message
    Modal.success({
      title: 'Export réussi',
      content: `${exportData.length} entrées d'audit ont été exportées avec succès.`,
      okText: 'Parfait',
    })
  }

  const columns: ColumnsType<AuditEntry> = [
    {
      title: 'Horodatage',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 200,
      render: (timestamp: string) => (
        <div>
          <div>{dayjs(timestamp).format('DD/MM/YYYY')}</div>
          <Text type="secondary" className="text-xs">
            {dayjs(timestamp).format('HH:mm:ss')}
          </Text>
        </div>
      ),
      sorter: (a, b) => dayjs(a.timestamp).unix() - dayjs(b.timestamp).unix(),
      defaultSortOrder: 'descend',
    },
    {
      title: 'Opération',
      dataIndex: 'operation',
      key: 'operation',
      width: 120,
      render: (operation: string) => <Tag color={getOperationColor(operation)}>{operation}</Tag>,
    },
    {
      title: 'Entité',
      key: 'entity',
      width: 200,
      render: (record: AuditEntry) => (
        <div className="flex items-center space-x-2">
          <span>{getEntityTypeIcon(record.entityType)}</span>
          <div>
            <div className="font-medium">
              {record.entityType === 'CI' ? (
                <Link to={`/ci/${record.entityId}`} className="text-blue-600">
                  {record.entityName}
                </Link>
              ) : (
                record.entityName
              )}
            </div>
            <Text type="secondary" className="text-xs">
              {record.entityType} #{record.entityId}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Utilisateur',
      key: 'user',
      width: 150,
      render: (record: AuditEntry) => (
        <div>
          <div className="flex items-center space-x-1">
            <UserOutlined className="text-gray-400" />
            <Text>{record.userName}</Text>
          </div>
          <Text type="secondary" className="text-xs">
            {record.userId}
          </Text>
        </div>
      ),
    },
    {
      title: 'Détails',
      key: 'details',
      render: (record: AuditEntry) => (
        <div>
          {record.changes ? (
            <Button size="small" type="link" onClick={() => setSelectedEntry(record)}>
              Voir changements ({record.changes.length})
            </Button>
          ) : (
            <Text type="secondary">-</Text>
          )}
          {record.transactionId && (
            <div>
              <Text type="secondary" className="text-xs">
                TX: {record.transactionId}
              </Text>
            </div>
          )}
        </div>
      ),
    },
  ]

  // Render Dashboard Tab Content
  const renderDashboard = () => (
    <div className="space-y-6">
      {/* Stats Cards Row 1 - Activité Aujourd'hui */}
      <div>
        <Title level={4}>Activité Aujourd'hui</Title>
        <Row gutter={16}>
          <Col span={6}>
            <Card>
              <Statistic
                title="Total des Actions"
                value={mockMetrics.today.total}
                prefix={<HistoryOutlined />}
                valueStyle={{ color: '#1890ff' }}
                suffix="actions"
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="Créations"
                value={mockMetrics.today.creates}
                valueStyle={{ color: '#52c41a' }}
                suffix="nouveaux"
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="Modifications"
                value={mockMetrics.today.updates}
                valueStyle={{ color: '#1890ff' }}
                suffix="mises à jour"
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="Suppressions"
                value={mockMetrics.today.deletes}
                valueStyle={{ color: '#ff4d4f' }}
                suffix="supprimés"
              />
            </Card>
          </Col>
        </Row>
      </div>

      {/* Stats Cards Row 2 - Cette Semaine */}
      <div>
        <Title level={4}>Cette Semaine</Title>
        <Row gutter={16}>
          <Col span={8}>
            <Card>
              <Statistic
                title="Total des Actions"
                value={mockMetrics.thisWeek.total}
                prefix={<RiseOutlined />}
                valueStyle={{ color: '#1890ff' }}
              />
              <Progress
                percent={Math.round(
                  (mockMetrics.today.total / mockMetrics.thisWeek.total) * 100 * 7
                )}
                size="small"
                showInfo={false}
                strokeColor="#1890ff"
              />
              <div className="text-xs text-gray-500 mt-1">Tendance hebdomadaire</div>
            </Card>
          </Col>
          <Col span={8}>
            <Card>
              <Statistic
                title="Modifications Attributs"
                value={mockMetrics.thisWeek.attributeChanges}
                prefix={<WarningOutlined />}
                valueStyle={{ color: '#fa8c16' }}
              />
              <div className="text-xs text-gray-500 mt-1">Changements de configuration</div>
            </Card>
          </Col>
          <Col span={8}>
            <Card>
              <Statistic
                title="Taux de Suppression"
                value={Math.round(
                  (mockMetrics.thisWeek.deletes / mockMetrics.thisWeek.total) * 100
                )}
                suffix="%"
                valueStyle={{
                  color:
                    mockMetrics.thisWeek.deletes / mockMetrics.thisWeek.total > 0.1
                      ? '#ff4d4f'
                      : '#52c41a',
                }}
              />
              <div className="text-xs text-gray-500 mt-1">
                {mockMetrics.thisWeek.deletes} suppressions sur {mockMetrics.thisWeek.total}
              </div>
            </Card>
          </Col>
        </Row>
      </div>

      {/* Row 3 - Analysis */}
      <Row gutter={16}>
        {/* Top Users */}
        <Col span={12}>
          <Card title="Utilisateurs les Plus Actifs" extra={<BarChartOutlined />}>
            <div className="space-y-3">
              {mockMetrics.topUsers.map((user, index) => (
                <div key={index} className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <span className="font-medium">{user.name}</span>
                    <Tag color={index === 0 ? 'gold' : index === 1 ? 'silver' : 'default'}>
                      #{index + 1}
                    </Tag>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-500">{user.count} actions</span>
                    <Progress
                      percent={user.percentage}
                      size="small"
                      style={{ width: '60px' }}
                      format={() => `${user.percentage}%`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </Col>

        {/* Entity Distribution */}
        <Col span={12}>
          <Card title="Répartition par Type d'Entité" extra={<DashboardOutlined />}>
            <div className="space-y-3">
              {Object.entries(mockMetrics.entityDistribution).map(([type, count]) => (
                <div key={type} className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <span>{getEntityTypeIcon(type)}</span>
                    <span className="font-medium">{type}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-500">{count} changements</span>
                    <Progress
                      percent={Math.round(
                        (count /
                          Object.values(mockMetrics.entityDistribution).reduce(
                            (a, b) => a + b,
                            0
                          )) *
                          100
                      )}
                      size="small"
                      style={{ width: '60px' }}
                      strokeColor={
                        type === 'CI'
                          ? '#52c41a'
                          : type === 'RELATION'
                            ? '#1890ff'
                            : type === 'CLASS'
                              ? '#fa8c16'
                              : '#722ed1'
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>

      {/* Row 4 - Recent Activity Timeline */}
      <Card title="Activité Récente (5 derniers jours)" extra={<ClockCircleOutlined />}>
        <Row gutter={16}>
          <Col span={16}>
            <div className="space-y-4">
              {mockMetrics.recentTrends.map((day, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded"
                >
                  <div className="font-medium">
                    {dayjs(day.date).format('DD/MM/YYYY')}
                    {index === 0 && (
                      <Tag color="blue" className="ml-2">
                        Aujourd'hui
                      </Tag>
                    )}
                  </div>
                  <div className="flex space-x-4 text-sm">
                    <span className="text-green-600">+{day.creates} créations</span>
                    <span className="text-blue-600">~{day.updates} modifications</span>
                    <span className="text-red-600">-{day.deletes} suppressions</span>
                  </div>
                  <div className="font-bold text-lg">
                    {day.creates + day.updates + day.deletes} total
                  </div>
                </div>
              ))}
            </div>
          </Col>
          <Col span={8}>
            <div className="h-full flex flex-col justify-center">
              <div className="text-center space-y-4">
                <div>
                  <Statistic
                    title="Moyenne/Jour (5j)"
                    value={Math.round(
                      mockMetrics.recentTrends.reduce(
                        (acc, day) => acc + day.creates + day.updates + day.deletes,
                        0
                      ) / 5
                    )}
                    suffix="actions"
                    valueStyle={{ color: '#1890ff' }}
                  />
                </div>
                <div className="text-xs text-gray-500">
                  Tendance :{' '}
                  {mockMetrics.recentTrends[0] &&
                  mockMetrics.recentTrends[0].creates +
                    mockMetrics.recentTrends[0].updates +
                    mockMetrics.recentTrends[0].deletes >
                    Math.round(
                      mockMetrics.recentTrends.reduce(
                        (acc, day) => acc + day.creates + day.updates + day.deletes,
                        0
                      ) / 5
                    )
                    ? '📈 En hausse'
                    : '📉 En baisse'}
                </div>
              </div>
            </div>
          </Col>
        </Row>
      </Card>
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <Title level={2}>
          <AuditOutlined className="mr-2" />
          Centre d'Audit et de Conformité
        </Title>
        <Space>
          <Button icon={<ReloadOutlined />} size="small">
            Actualiser
          </Button>
          <Button icon={<ExportOutlined />} onClick={handleExport} size="small">
            Exporter
          </Button>
        </Space>
      </div>

      {/* Quick Stats Summary */}
      <Row gutter={16}>
        <Col span={6}>
          <Card>
            <Statistic
              title="Activité Aujourd'hui"
              value={mockMetrics.today.total}
              prefix={<HistoryOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Cette Semaine"
              value={mockMetrics.thisWeek.total}
              prefix={<RiseOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Ce Mois"
              value={mockMetrics.thisMonth.total}
              prefix={<BarChartOutlined />}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Taux d'Erreurs"
              value={2.3}
              suffix="%"
              precision={1}
              prefix={<WarningOutlined />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Main Content */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'dashboard',
            label: (
              <span>
                <DashboardOutlined />
                Dashboard
              </span>
            ),
            children: renderDashboard(),
          },
          {
            key: 'list',
            label: (
              <span>
                <AuditOutlined />
                Journal Unifié
              </span>
            ),
            children: (
              <Card>
                {/* Advanced Filters Section */}
                <div className="mb-6 space-y-4">
                  {/* Quick Filter Presets */}
                  <div className="flex items-center space-x-2 mb-4">
                    <span className="font-medium text-gray-700">Filtres rapides:</span>
                    <Button
                      size="small"
                      onClick={() => setDateRange([dayjs().startOf('day'), dayjs().endOf('day')])}
                    >
                      Aujourd'hui
                    </Button>
                    <Button
                      size="small"
                      onClick={() => setDateRange([dayjs().subtract(7, 'days'), dayjs()])}
                    >
                      7 derniers jours
                    </Button>
                    <Button size="small" onClick={() => setSelectedOperation('DELETE')}>
                      Suppressions
                    </Button>
                    <Button size="small" onClick={() => setSelectedOperation('CREATE')}>
                      Créations
                    </Button>
                    <Button size="small" onClick={() => setSelectedEntityType('CI')}>
                      CI seulement
                    </Button>
                  </div>

                  {/* Main Filters */}
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                    <Search
                      placeholder="Rechercher entité, utilisateur, transaction..."
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      prefix={<SearchOutlined />}
                      allowClear
                    />
                    <Select
                      placeholder="Type d'opération"
                      value={selectedOperation}
                      onChange={setSelectedOperation}
                      allowClear
                      showSearch
                    >
                      <Option value="CREATE">
                        <Tag color="green">CREATE</Tag> Création
                      </Option>
                      <Option value="UPDATE">
                        <Tag color="blue">UPDATE</Tag> Modification
                      </Option>
                      <Option value="DELETE">
                        <Tag color="red">DELETE</Tag> Suppression
                      </Option>
                      <Option value="ATTRIBUTE_ADD">
                        <Tag color="cyan">ATTR_ADD</Tag> Ajout Attribut
                      </Option>
                      <Option value="ATTRIBUTE_UPDATE">
                        <Tag color="orange">ATTR_UPD</Tag> Maj Attribut
                      </Option>
                      <Option value="ATTRIBUTE_DELETE">
                        <Tag color="magenta">ATTR_DEL</Tag> Supp Attribut
                      </Option>
                    </Select>
                    <Select
                      placeholder="Type d'entité"
                      value={selectedEntityType}
                      onChange={setSelectedEntityType}
                      allowClear
                      showSearch
                    >
                      <Option value="CI">🖥️ Configuration Items</Option>
                      <Option value="RELATION">🔗 Relations</Option>
                      <Option value="CLASS">📋 Classes</Option>
                      <Option value="ATTRIBUTE">🏷️ Attributs</Option>
                    </Select>
                    <Select
                      placeholder="Utilisateur"
                      value={selectedUser}
                      onChange={setSelectedUser}
                      allowClear
                      showSearch
                      filterOption={(input, option) =>
                        (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                      }
                      options={[
                        { value: 'user1', label: 'John Doe' },
                        { value: 'user2', label: 'Jane Smith' },
                        { value: 'user3', label: 'Admin User' },
                      ]}
                    />
                    <Button
                      icon={<ExportOutlined />}
                      onClick={handleExport}
                      disabled={filteredData.length === 0}
                    >
                      Exporter ({filteredData.length})
                    </Button>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <span className="font-medium text-gray-700">Période:</span>
                      <RangePicker
                        value={dateRange}
                        onChange={(dates) => setDateRange(dates as [Dayjs, Dayjs] | null)}
                        showTime
                        format="DD/MM/YYYY HH:mm"
                        placeholder={['Date début', 'Date fin']}
                        presets={[
                          {
                            label: 'Dernière heure',
                            value: [dayjs().subtract(1, 'hour'), dayjs()],
                          },
                          {
                            label: "Aujourd'hui",
                            value: [dayjs().startOf('day'), dayjs().endOf('day')],
                          },
                          {
                            label: 'Hier',
                            value: [
                              dayjs().subtract(1, 'day').startOf('day'),
                              dayjs().subtract(1, 'day').endOf('day'),
                            ],
                          },
                          {
                            label: '7 derniers jours',
                            value: [dayjs().subtract(7, 'days'), dayjs()],
                          },
                          {
                            label: '30 derniers jours',
                            value: [dayjs().subtract(30, 'days'), dayjs()],
                          },
                        ]}
                      />
                    </div>

                    {(searchText ||
                      selectedOperation ||
                      selectedEntityType ||
                      selectedUser ||
                      dateRange) && (
                      <Button
                        onClick={() => {
                          setSearchText('')
                          setSelectedOperation(undefined)
                          setSelectedEntityType(undefined)
                          setSelectedUser(undefined)
                          setDateRange(null)
                        }}
                        icon={<ReloadOutlined />}
                      >
                        Réinitialiser tous les filtres
                      </Button>
                    )}
                  </div>
                </div>

                {/* Results Info */}
                <div className="mb-4">
                  <Alert
                    message={`${filteredData.length} entrée(s) trouvée(s)`}
                    type="info"
                    showIcon
                    className="mb-4"
                  />
                </div>

                {/* Table */}
                <Table
                  columns={columns}
                  dataSource={filteredData}
                  rowKey="id"
                  loading={isLoading}
                  pagination={{
                    current: currentPage,
                    pageSize,
                    total: filteredData.length,
                    showSizeChanger: true,
                    showQuickJumper: true,
                    showTotal: (total, range) => `${range[0]}-${range[1]} de ${total} entrées`,
                    onChange: (page, size) => {
                      setCurrentPage(page)
                      setPageSize(size || 20)
                    },
                  }}
                  scroll={{ x: 1000 }}
                />
              </Card>
            ),
          },
          {
            key: 'timeline',
            label: (
              <span>
                <ClockCircleOutlined />
                Vue Timeline
              </span>
            ),
            children: (
              <Card>
                <Alert
                  message="Vue Timeline"
                  description="La vue timeline visuelle sera implémentée dans une version future avec des graphiques interactifs."
                  type="info"
                  showIcon
                />
              </Card>
            ),
          },
        ]}
      />

      {/* Detail Modal */}
      <Modal
        title={`Détails des changements - ${selectedEntry?.entityName}`}
        open={!!selectedEntry}
        onCancel={() => setSelectedEntry(null)}
        footer={[
          <Button key="close" onClick={() => setSelectedEntry(null)}>
            Fermer
          </Button>,
        ]}
        width={800}
      >
        {selectedEntry && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded">
              <div>
                <Text strong>Opération:</Text>
                <div>
                  <Tag color={getOperationColor(selectedEntry.operation)}>
                    {selectedEntry.operation}
                  </Tag>
                </div>
              </div>
              <div>
                <Text strong>Horodatage:</Text>
                <div>{dayjs(selectedEntry.timestamp).format('DD/MM/YYYY HH:mm:ss')}</div>
              </div>
              <div>
                <Text strong>Utilisateur:</Text>
                <div>
                  {selectedEntry.userName} ({selectedEntry.userId})
                </div>
              </div>
              <div>
                <Text strong>Transaction:</Text>
                <div>
                  <Text code>{selectedEntry.transactionId}</Text>
                </div>
              </div>
            </div>

            {selectedEntry.changes && (
              <div>
                <Title level={5}>Changements détaillés:</Title>
                <div className="space-y-3">
                  {selectedEntry.changes.map((change, index) => (
                    <div key={index} className="border-l-4 border-blue-500 pl-4">
                      <div className="font-medium">{change.field}</div>
                      <div className="grid grid-cols-2 gap-4 mt-2">
                        <div>
                          <Text type="secondary">Ancienne valeur:</Text>
                          <pre className="bg-red-50 p-2 rounded text-sm mt-1">
                            {JSON.stringify(change.oldValue, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <Text type="secondary">Nouvelle valeur:</Text>
                          <pre className="bg-green-50 p-2 rounded text-sm mt-1">
                            {JSON.stringify(change.newValue, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
