import { Typography, Row, Col, Card, Statistic, Space, Button, Alert } from 'antd'
import { useNavigate } from 'react-router-dom'
import {
  ReloadOutlined,
  DatabaseOutlined,
  NodeIndexOutlined,
  EnvironmentOutlined,
  AppstoreOutlined,
} from '@ant-design/icons'
import { useAuthStore } from '@/stores/authStore'
import { useDashboard } from '@/hooks/useDashboard'
import { SystemHealthCard } from '@/components/Dashboard/SystemHealthCard'
import { QuickActions } from '@/components/Dashboard/QuickActions'
import { RoleBasedPanel } from '@/components/Dashboard/RoleBasedPanel'

const { Title } = Typography

export function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { health, systemInfo, counts, isLoading, isError, error, refetch } = useDashboard()

  if (isError) {
    return (
      <div style={{ padding: 24 }}>
        <Alert
          message="Erreur de chargement du tableau de bord"
          description={error?.message || 'Une erreur est survenue lors du chargement des données.'}
          type="error"
          showIcon
          action={
            <Button size="small" danger onClick={refetch}>
              Réessayer
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div style={{ padding: 24 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
        }}
      >
        <Title level={2} style={{ margin: 0 }}>
          Tableau de bord CMDB
        </Title>
        <Button icon={<ReloadOutlined />} onClick={refetch} loading={isLoading}>
          Actualiser
        </Button>
      </div>

      {/* Statistics Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <Card 
            loading={isLoading}
            hoverable
            onClick={() => navigate('/ci')}
            style={{ cursor: 'pointer' }}
          >
            <Statistic
              title="Éléments de Configuration"
              value={counts?.ci || 0}
              suffix="CI"
              prefix={<DatabaseOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card 
            loading={isLoading}
            hoverable
            onClick={() => navigate('/classes')}
            style={{ cursor: 'pointer' }}
          >
            <Statistic
              title="Classes"
              value={counts?.classes || 0}
              prefix={<AppstoreOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card 
            loading={isLoading}
            hoverable
            onClick={() => navigate('/relations')}
            style={{ cursor: 'pointer' }}
          >
            <Statistic
              title="Relations"
              value={counts?.relations || 0}
              prefix={<NodeIndexOutlined />}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card 
            loading={isLoading}
            hoverable
            onClick={() => navigate('/admin/environments')}
            style={{ cursor: 'pointer' }}
          >
            <Statistic
              title="Environnements"
              value={counts?.environments || 0}
              prefix={<EnvironmentOutlined />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Main Content */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <SystemHealthCard health={health} loading={isLoading} />
        </Col>
        <Col xs={24} lg={12}>
          <Card>
            <Title level={4}>Bienvenue, {user?.name || user?.email}</Title>
            <Space direction="vertical">
              <div>
                <strong>Rôles:</strong> {user?.roles?.join(', ') || 'Aucun'}
              </div>
              <div>
                <strong>Permissions:</strong> {user?.permissions?.join(', ') || 'Lecture seule'}
              </div>
              {systemInfo && (
                <div>
                  <strong>Version API:</strong> {systemInfo.version}
                </div>
              )}
            </Space>
          </Card>
        </Col>
      </Row>

      {/* Quick Actions */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24}>
          <QuickActions />
        </Col>
      </Row>

      {/* Role-based Panel */}
      <Row gutter={[16, 16]}>
        <Col xs={24}>
          <RoleBasedPanel systemInfo={systemInfo} counts={counts} />
        </Col>
      </Row>
    </div>
  )
}
