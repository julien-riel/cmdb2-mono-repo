import { Card, Row, Col, Input, Select, Button, Space } from 'antd'
import { SearchOutlined, ReloadOutlined } from '@ant-design/icons'
import type { components } from '@/types/api'
import type { CIFilters, CIFiltersActions } from '@/hooks/useCIFilters'

const { Option } = Select

type CIStatus = components['schemas']['CIStatus']
type CIClass = components['schemas']['CIClass']
type CIEnvironment = components['schemas']['CIEnvironment']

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

interface CIFiltersProps {
  filters: CIFilters
  actions: CIFiltersActions
  classes?: CIClass[]
  environments?: CIEnvironment[]
  isLoading?: boolean
  onRefresh?: () => void
}

export const CIFiltersComponent = ({
  filters,
  actions,
  classes,
  environments,
  isLoading,
  onRefresh,
}: CIFiltersProps) => {
  return (
    <Card>
      <Row gutter={[16, 16]} align="middle">
        <Col xs={24} sm={12} md={6}>
          <Input
            placeholder="Rechercher..."
            prefix={<SearchOutlined />}
            value={filters.localSearch}
            onChange={(e) => actions.setLocalSearch(e.target.value)}
            onPressEnter={() => actions.handleSearch(filters.localSearch)}
            allowClear
          />
        </Col>

        <Col xs={24} sm={12} md={4}>
          <Select
            placeholder="Classe"
            value={filters.classId || undefined}
            onChange={actions.handleClassFilter}
            allowClear
            style={{ width: '100%' }}
          >
            {classes?.map((cls) => (
              <Option key={cls.class_id} value={cls.class_id}>
                {cls.name}
              </Option>
            ))}
          </Select>
        </Col>

        <Col xs={24} sm={12} md={4}>
          <Select
            placeholder="Statut"
            value={filters.status || undefined}
            onChange={actions.handleStatusFilter}
            allowClear
            style={{ width: '100%' }}
          >
            {Object.entries(statusLabels).map(([key, label]) => (
              <Option key={key} value={key}>
                {label}
              </Option>
            ))}
          </Select>
        </Col>

        <Col xs={24} sm={12} md={4}>
          <Select
            placeholder="Environnement"
            value={filters.envId || undefined}
            onChange={actions.handleEnvFilter}
            allowClear
            style={{ width: '100%' }}
          >
            {environments?.map((env) => (
              <Option key={env.env_id} value={env.env_id}>
                {env.name}
              </Option>
            ))}
          </Select>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Space>
            <Button onClick={() => actions.handleSearch(filters.localSearch)}>Rechercher</Button>
            <Button onClick={actions.clearFilters}>Effacer</Button>
            <Button icon={<ReloadOutlined />} onClick={onRefresh} loading={isLoading}>
              Actualiser
            </Button>
          </Space>
        </Col>
      </Row>
    </Card>
  )
}
