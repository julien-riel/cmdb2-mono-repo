import { Select, Radio, Space, Typography } from 'antd'
import type { AttributeEditorProps } from '@/types/forms'

const { Text } = Typography
const { Option } = Select

export const EnumEditor = ({
  definition,
  value,
  onChange,
  error,
  disabled,
}: AttributeEditorProps) => {
  const allowedValues = definition.allowed_values || []
  const useRadio = allowedValues.length <= 4 && allowedValues.length > 0

  if (useRadio) {
    return (
      <Space direction="vertical" size="small">
        <Radio.Group value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
          <Space direction="vertical">
            {allowedValues.map((option) => (
              <Radio key={option} value={option}>
                {option}
              </Radio>
            ))}
          </Space>
        </Radio.Group>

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

  return (
    <Select
      value={value}
      onChange={onChange}
      placeholder={definition.description || `Sélectionner ${definition.name}`}
      disabled={disabled}
      status={error ? 'error' : undefined}
      style={{ width: '100%' }}
      allowClear
    >
      {allowedValues.map((option) => (
        <Option key={option} value={option}>
          {option}
        </Option>
      ))}
    </Select>
  )
}
