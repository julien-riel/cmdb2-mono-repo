import { Card, Space, Typography, List, Badge, Alert } from 'antd'
import { UserOutlined, CrownOutlined, ToolOutlined, InfoCircleOutlined } from '@ant-design/icons'
import { useAuthStore } from '@/stores/authStore'
import { SystemInfo, SystemCounts } from '@/services/dashboard.service'
import dayjs from 'dayjs'

const { Title, Text, Paragraph } = Typography

interface RoleBasedPanelProps {
  systemInfo?: SystemInfo
  counts?: SystemCounts
}

export function RoleBasedPanel({ systemInfo, counts }: RoleBasedPanelProps) {
  const { user } = useAuthStore()

  const isAdmin = user?.roles?.includes('admin')
  const isManager = user?.roles?.includes('manager') || user?.roles?.includes('gestionnaire')
  const isTechnician = user?.roles?.includes('technician') || user?.roles?.includes('technicien')

  const getRoleIcon = () => {
    if (isAdmin) return <CrownOutlined style={{ color: '#f50' }} />
    if (isManager) return <UserOutlined style={{ color: '#1890ff' }} />
    if (isTechnician) return <ToolOutlined style={{ color: '#52c41a' }} />
    return <UserOutlined />
  }

  const getRoleTitle = () => {
    if (isAdmin) return 'Panneau Administrateur'
    if (isManager) return 'Panneau Gestionnaire'
    if (isTechnician) return 'Panneau Technicien'
    return 'Panneau Utilisateur'
  }

  const getAdminContent = () => (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Alert
        message="Statistiques Système"
        description={
          <List size="small">
            <List.Item>
              <Text strong>Version API:</Text> {systemInfo?.version || 'N/A'}
            </List.Item>
            <List.Item>
              <Text strong>Uptime:</Text>{' '}
              {systemInfo?.uptime ? `${Math.round(systemInfo.uptime / 3600)}h` : 'N/A'}
            </List.Item>
            <List.Item>
              <Text strong>Dernière actualisation:</Text> {dayjs().format('HH:mm:ss')}
            </List.Item>
          </List>
        }
        type="info"
        icon={<InfoCircleOutlined />}
        showIcon
      />

      <div>
        <Title level={5}>Endpoints disponibles:</Title>
        <List size="small" bordered>
          {systemInfo?.endpoints &&
            Object.entries(systemInfo.endpoints).map(([key, value]) => (
              <List.Item key={key}>
                <Text code>{key}</Text>
                <Text type="secondary">{value}</Text>
              </List.Item>
            ))}
        </List>
      </div>
    </Space>
  )

  const getManagerContent = () => (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Alert
        message="Métriques Globales"
        description="Vue d'ensemble des ressources CMDB"
        type="success"
        showIcon
      />

      <div>
        <Title level={5}>Tendances des données:</Title>
        <List size="small">
          <List.Item>
            <Badge status="processing" />
            <Text>
              Total CI: <Text strong>{counts?.ci || 0}</Text>
            </Text>
          </List.Item>
          <List.Item>
            <Badge status="success" />
            <Text>
              Classes actives: <Text strong>{counts?.classes || 0}</Text>
            </Text>
          </List.Item>
          <List.Item>
            <Badge status="warning" />
            <Text>
              Relations: <Text strong>{counts?.relations || 0}</Text>
            </Text>
          </List.Item>
          <List.Item>
            <Badge status="default" />
            <Text>
              Environnements: <Text strong>{counts?.environments || 0}</Text>
            </Text>
          </List.Item>
        </List>
      </div>

      <Paragraph type="secondary">
        <InfoCircleOutlined /> Les données sont actualisées automatiquement.
      </Paragraph>
    </Space>
  )

  const getTechnicianContent = () => (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Alert
        message="Actions Rapides"
        description="Fonctionnalités les plus utilisées pour les tâches quotidiennes"
        type="info"
        showIcon
      />

      <div>
        <Title level={5}>Raccourcis recommandés:</Title>
        <List size="small">
          <List.Item>🔍 Utilisez la recherche globale pour trouver rapidement des CI</List.Item>
          <List.Item>📊 Consultez les relations pour comprendre les dépendances</List.Item>
          <List.Item>✏️ Créez de nouveaux CI selon les besoins</List.Item>
        </List>
      </div>

      <div>
        <Title level={5}>Statistiques personnelles:</Title>
        <Text type="secondary">Fonctionnalité à venir - historique de vos actions</Text>
      </div>
    </Space>
  )

  const getDefaultContent = () => (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Alert
        message="Bienvenue dans CMDB"
        description="Vous avez accès aux fonctionnalités de consultation"
        type="info"
        showIcon
      />

      <Paragraph>
        Utilisez le menu de navigation pour explorer les différentes sections de l'application.
      </Paragraph>
    </Space>
  )

  const getContent = () => {
    if (isAdmin) return getAdminContent()
    if (isManager) return getManagerContent()
    if (isTechnician) return getTechnicianContent()
    return getDefaultContent()
  }

  return (
    <Card
      title={
        <Space>
          {getRoleIcon()}
          {getRoleTitle()}
        </Space>
      }
    >
      {getContent()}
    </Card>
  )
}
