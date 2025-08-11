import { Button, Space, Tooltip } from 'antd'
import { EyeOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import type { components } from '@/types/api'
import type { CISelectionActions } from '@/hooks/useCISelection'

type ConfigurationItem = components['schemas']['ConfigurationItem']

interface CIActionsProps {
  record: ConfigurationItem
  actions: CISelectionActions
  deleteCI: any
  hasPermission: (permission: string) => boolean
}

export const CIActions = ({ record, actions, deleteCI, hasPermission }: CIActionsProps) => {
  return (
    <Space size="small">
      <Tooltip title="Voir détails">
        <Button
          type="text"
          icon={<EyeOutlined />}
          onClick={() => actions.handleView(record.ci_id)}
        />
      </Tooltip>

      {hasPermission('ci:update') && (
        <Tooltip title="Modifier">
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => actions.handleEdit(record.ci_id)}
          />
        </Tooltip>
      )}

      {hasPermission('ci:delete') && (
        <Tooltip title="Supprimer">
          <Button
            type="text"
            danger
            icon={<DeleteOutlined />}
            loading={deleteCI.isPending}
            onClick={() => actions.handleDelete(record.ci_id, record.name)}
          />
        </Tooltip>
      )}
    </Space>
  )
}
