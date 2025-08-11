import { Button, Space, Typography } from 'antd'
import { PlusOutlined, ExportOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'

const { Title, Text } = Typography

interface CIListHeaderProps {
  onExport: () => void
  hasCreatePermission: boolean
}

export const CIListHeader = ({ onExport, hasCreatePermission }: CIListHeaderProps) => {
  const navigate = useNavigate()

  return (
    <div className="flex justify-between items-center">
      <div>
        <Title level={2} className="!mb-2">
          Configuration Items
        </Title>
        <Text type="secondary">Gestion des éléments de configuration</Text>
      </div>
      <Space>
        <Button icon={<ExportOutlined />} onClick={onExport}>
          Exporter
        </Button>
        {hasCreatePermission && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/ci/create')}>
            Créer un CI
          </Button>
        )}
      </Space>
    </div>
  )
}
