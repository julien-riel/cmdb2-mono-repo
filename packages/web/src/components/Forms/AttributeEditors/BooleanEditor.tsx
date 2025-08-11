import { Switch, Space, Typography } from 'antd'
import type { AttributeEditorProps } from '@/types/forms'

const { Text } = Typography

export const BooleanEditor = ({
  definition,
  value,
  onChange,
  error,
  disabled,
}: AttributeEditorProps) => {
  const handleChange = (checked: boolean) => {
    onChange(checked)
  }

  return (
    <Space direction="vertical" size="small">
      <Switch
        checked={Boolean(value)}
        onChange={handleChange}
        disabled={disabled}
        checkedChildren="Oui"
        unCheckedChildren="Non"
      />
      {definition.description && (
        <Text type="secondary" className="text-sm">
          {definition.description}
        </Text>
      )}
      {error && (
        <Text type="danger" className="text-sm">
          {error}
        </Text>
      )}
    </Space>
  )
}
