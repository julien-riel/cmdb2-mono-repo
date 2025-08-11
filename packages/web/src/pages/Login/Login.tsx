import { useState, useEffect } from 'react'
import { Form, Input, Button, Card, Alert, Typography, Space } from 'antd'
import { UserOutlined, LockOutlined } from '@ant-design/icons'
import { useAuthStore } from '@/stores/authStore'
import { useNavigate } from 'react-router-dom'
import { isAuthEnabled, authConfig } from '@/config/auth.config'
import './Login.css'

const { Title, Text } = Typography

export function Login() {
  const [form] = Form.useForm()
  const navigate = useNavigate()
  const { login, isLoading, error, clearError, isAuthenticated } = useAuthStore()
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    // Si l'authentification est désactivée, rediriger vers le dashboard
    if (!isAuthEnabled()) {
      navigate('/dashboard')
      return
    }

    // Si déjà authentifié, rediriger vers le dashboard
    if (isAuthenticated) {
      navigate('/dashboard')
    }
  }, [isAuthenticated, navigate])

  useEffect(() => {
    // Nettoyer les erreurs au démontage
    return () => {
      clearError()
    }
  }, [clearError])

  const handleSubmit = async (values: { email: string; password: string }) => {
    setLocalError(null)
    try {
      await login(values)
      navigate('/dashboard')
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Login failed')
    }
  }

  const handleFormChange = () => {
    if (localError || error) {
      setLocalError(null)
      clearError()
    }
  }

  // Afficher un message si l'auth est en mode mock
  const renderAuthModeInfo = () => {
    if (authConfig.mode === 'mock') {
      return (
        <Alert
          message="Mode développement"
          description={`Utilisez n'importe quel email/mot de passe. L'utilisateur mock sera: ${authConfig.mock?.email}`}
          type="info"
          showIcon
          style={{ marginBottom: 24 }}
        />
      )
    }
    return null
  }

  return (
    <div className="login-container">
      <Card className="login-card">
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ textAlign: 'center' }}>
            <Title level={2}>CMDB</Title>
            <Text type="secondary">Configuration Management Database</Text>
          </div>

          {renderAuthModeInfo()}

          {(error || localError) && (
            <Alert
              message="Erreur de connexion"
              description={error || localError}
              type="error"
              showIcon
              closable
              onClose={() => {
                setLocalError(null)
                clearError()
              }}
            />
          )}

          <Form
            form={form}
            name="login"
            onFinish={handleSubmit}
            onChange={handleFormChange}
            layout="vertical"
            size="large"
            autoComplete="off"
          >
            <Form.Item
              name="email"
              label="Email"
              rules={[
                { required: true, message: 'Veuillez entrer votre email' },
                { type: 'email', message: 'Email invalide' },
              ]}
            >
              <Input
                prefix={<UserOutlined />}
                placeholder="email@example.com"
                autoComplete="username"
                autoFocus
              />
            </Form.Item>

            <Form.Item
              name="password"
              label="Mot de passe"
              rules={[{ required: true, message: 'Veuillez entrer votre mot de passe' }]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                placeholder="Mot de passe"
                autoComplete="current-password"
              />
            </Form.Item>

            <Form.Item>
              <Button type="primary" htmlType="submit" loading={isLoading} block>
                Se connecter
              </Button>
            </Form.Item>
          </Form>

          {authConfig.mode === 'keycloak' && (
            <div style={{ textAlign: 'center' }}>
              <Text type="secondary">Authentification via Keycloak</Text>
            </div>
          )}
        </Space>
      </Card>
    </div>
  )
}
