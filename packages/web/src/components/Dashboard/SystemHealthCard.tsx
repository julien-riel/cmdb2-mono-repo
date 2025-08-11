import { Card, Statistic, Badge, Space, Typography, Progress } from 'antd'
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  DatabaseOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons'
import { SystemHealth } from '@/services/dashboard.service'
import dayjs from 'dayjs'
import duration from 'dayjs/plugin/duration'

dayjs.extend(duration)

const { Text } = Typography

interface SystemHealthCardProps {
  health?: SystemHealth
  loading?: boolean
}

export function SystemHealthCard({ health, loading }: SystemHealthCardProps) {
  const formatUptime = (seconds: number) => {
    const duration = dayjs.duration(seconds, 'seconds')
    const days = Math.floor(duration.asDays())
    const hours = duration.hours()
    const minutes = duration.minutes()

    if (days > 0) {
      return `${days}j ${hours}h ${minutes}m`
    }
    if (hours > 0) {
      return `${hours}h ${minutes}m`
    }
    return `${minutes}m`
  }

  const getStatusColor = (status: string) => {
    return status === 'healthy' ? 'success' : 'error'
  }

  const getStatusIcon = (status: string) => {
    return status === 'healthy' ? <CheckCircleOutlined /> : <CloseCircleOutlined />
  }

  return (
    <Card
      title="État du Système"
      loading={loading}
      extra={
        health && (
          <Badge
            status={getStatusColor(health.status)}
            text={health.status === 'healthy' ? 'Opérationnel' : 'Problème'}
          />
        )
      }
    >
      {health && (
        <Space direction="vertical" style={{ width: '100%' }}>
          <div>
            <Statistic
              title="Statut API"
              value={health.status === 'healthy' ? 'Opérationnel' : 'Problème'}
              prefix={getStatusIcon(health.status)}
              valueStyle={{
                color: health.status === 'healthy' ? '#3f8600' : '#cf1322',
                fontSize: '18px',
              }}
            />
          </div>

          <div>
            <Space>
              <ClockCircleOutlined />
              <Text strong>Uptime:</Text>
              <Text>{formatUptime(health.uptime)}</Text>
            </Space>
          </div>

          <div>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Space>
                <DatabaseOutlined />
                <Text strong>Base de données:</Text>
                <Badge
                  status={health.database?.status === 'connected' ? 'success' : 'error'}
                  text={health.database?.status === 'connected' ? 'Connectée' : 'Déconnectée'}
                />
              </Space>
              {health.database?.responseTime && (
                <Text type="secondary" style={{ fontSize: '12px' }}>
                  Temps de réponse: {health.database.responseTime}ms
                </Text>
              )}
            </Space>
          </div>

          {health.memory && (
            <div>
              <Text strong>Mémoire utilisée:</Text>
              <Progress
                percent={Math.round(health.memory.percentage)}
                size="small"
                status={
                  health.memory.percentage > 90
                    ? 'exception'
                    : health.memory.percentage > 70
                      ? 'active'
                      : 'success'
                }
              />
              <Text type="secondary" style={{ fontSize: '12px' }}>
                {Math.round(health.memory.used / 1024 / 1024)}MB /{' '}
                {Math.round(health.memory.total / 1024 / 1024)}MB
              </Text>
            </div>
          )}

          <Text type="secondary" style={{ fontSize: '11px' }}>
            Dernière vérification: {dayjs(health.timestamp).format('HH:mm:ss')}
          </Text>
        </Space>
      )}
    </Card>
  )
}
