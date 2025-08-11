import { Card, Button, Space } from 'antd'
import {
  PlusOutlined,
  UnorderedListOutlined,
  SettingOutlined,
  SearchOutlined,
  NodeIndexOutlined,
  DatabaseOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

export function QuickActions() {
  const navigate = useNavigate()
  const { user } = useAuthStore()

  const hasPermission = (permission: string) => {
    return user?.permissions?.includes(permission) || user?.roles?.includes('admin')
  }

  const quickActions = [
    {
      key: 'view-ci',
      title: 'Voir les CI',
      icon: <UnorderedListOutlined />,
      onClick: () => navigate('/ci'),
      permission: 'ci:read',
    },
    {
      key: 'create-ci',
      title: 'Créer un CI',
      icon: <PlusOutlined />,
      onClick: () => navigate('/ci/create'),
      permission: 'ci:create',
      type: 'primary' as const,
    },
    {
      key: 'search',
      title: 'Recherche Globale',
      icon: <SearchOutlined />,
      onClick: () => navigate('/search'),
      permission: 'ci:read',
    },
    {
      key: 'relations',
      title: 'Relations',
      icon: <NodeIndexOutlined />,
      onClick: () => navigate('/relations'),
      permission: 'relations:read',
    },
    {
      key: 'classes',
      title: 'Gérer les Classes',
      icon: <DatabaseOutlined />,
      onClick: () => navigate('/classes'),
      permission: 'classes:read',
    },
    {
      key: 'admin',
      title: 'Administration',
      icon: <SettingOutlined />,
      onClick: () => navigate('/admin'),
      permission: 'admin',
    },
  ]

  const availableActions = quickActions.filter((action) => hasPermission(action.permission))

  return (
    <Card title="Actions Rapides">
      <Space wrap>
        {availableActions.map((action) => (
          <Button
            key={action.key}
            type={action.type || 'default'}
            icon={action.icon}
            onClick={action.onClick}
            size="large"
          >
            {action.title}
          </Button>
        ))}
      </Space>
    </Card>
  )
}
