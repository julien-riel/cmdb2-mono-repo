import React, { ReactNode, useState } from 'react'
import { Layout, Menu, MenuProps, Typography, Avatar, Dropdown, Space, Breadcrumb } from 'antd'
import {
  UserOutlined,
  LogoutOutlined,
  MenuUnfoldOutlined,
  MenuFoldOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  PartitionOutlined,
  SettingOutlined,
  AppstoreOutlined,
  AuditOutlined,
  BranchesOutlined,
} from '@ant-design/icons'
import { useAuthStore } from '@/stores/authStore'
import { useNavigate, useLocation } from 'react-router-dom'
import { isAuthEnabled } from '@/config/auth.config'
import { NavigationHelper } from '@/config/routes.config'

const { Header, Sider, Content } = Layout
const { Title } = Typography

/**
 * Props for the AppLayout component
 */
interface AppLayoutProps {
  /** Child components to render in the main content area */
  children: ReactNode
}

/**
 * Main application layout component providing navigation and structure
 * 
 * This component serves as the primary layout wrapper for the entire application,
 * providing:
 * - Collapsible side navigation menu
 * - Header with user information and logout
 * - Breadcrumb navigation
 * - Responsive design with mobile support
 * - Authentication-aware features
 * 
 * The layout uses Ant Design's Layout components and integrates with:
 * - Authentication store for user management
 * - Navigation helper for route management
 * - Permission-based menu rendering
 * 
 * @param props - Component properties
 * @returns JSX element containing the complete application layout
 * 
 * @example
 * ```tsx
 * <AppLayout>
 *   <Dashboard />
 * </AppLayout>
 * ```
 */
export function AppLayout({ children }: AppLayoutProps) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)

  const handleLogout = async () => {
    await logout()
    if (isAuthEnabled()) {
      navigate('/login')
    }
  }

  const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
    const routes = NavigationHelper.getRouteMapping()

    if (routes[key]) {
      navigate(routes[key])
    }
  }

  const getSelectedKeys = () => {
    return NavigationHelper.getSelectedKeys(location.pathname)
  }

  // Icon mapping for menu items
  const iconMap: Record<string, React.ReactNode> = {
    dashboard: <DashboardOutlined />,
    ci: <DatabaseOutlined />,
    classes: <AppstoreOutlined />,
    relations: <PartitionOutlined />,
    'relation-types': <BranchesOutlined />,
    audit: <AuditOutlined />,
    admin: <SettingOutlined />,
  }

  // Generate menu items with proper icons
  const baseMenuItems = NavigationHelper.getMenuItems(user?.permissions || [])
  const menuItems = baseMenuItems?.map((item) => {
    if (item && typeof item === 'object' && 'key' in item) {
      return {
        ...item,
        icon: iconMap[item.key as string],
      }
    }
    return item
  })

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Mon profil',
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Déconnexion',
      onClick: handleLogout,
    },
  ]

  const getBreadcrumbItems = () => {
    return NavigationHelper.getBreadcrumbItems(location.pathname)
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          background: '#001529',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            style={{
              fontSize: '16px',
              width: 64,
              height: 64,
              border: 'none',
              background: 'transparent',
              color: 'white',
              cursor: 'pointer',
            }}
          >
            {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          </button>
          <Title level={3} style={{ color: 'white', margin: 0, marginLeft: 16 }}>
            CMDB
          </Title>
        </div>
        <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
          <Space style={{ cursor: 'pointer' }}>
            <Avatar icon={<UserOutlined />} />
            <span style={{ color: 'white' }}>{user?.name || user?.email || 'Utilisateur'}</span>
          </Space>
        </Dropdown>
      </Header>
      <Layout>
        <Sider width={250} theme="light" collapsed={collapsed} trigger={null}>
          <Menu
            mode="inline"
            selectedKeys={getSelectedKeys()}
            defaultOpenKeys={['ci', 'classes']}
            style={{ height: '100%', borderRight: 0 }}
            items={menuItems}
            onClick={handleMenuClick}
          />
        </Sider>
        <Layout style={{ padding: '0 24px 24px' }}>
          <Breadcrumb style={{ margin: '16px 0' }} items={getBreadcrumbItems()} />
          <Content
            style={{
              padding: 24,
              margin: 0,
              minHeight: 280,
              background: '#fff',
              borderRadius: 8,
            }}
          >
            {children}
          </Content>
        </Layout>
      </Layout>
    </Layout>
  )
}
