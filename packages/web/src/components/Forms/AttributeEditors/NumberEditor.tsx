import { InputNumber } from 'antd'
import type { AttributeEditorProps } from '@/types/forms'

export const NumberEditor = ({
  definition,
  value,
  onChange,
  error,
  disabled,
}: AttributeEditorProps) => {
  const isInteger = definition.data_type === 'int'

  const handleChange = (val: number | null) => {
    onChange(val)
  }

  return (
    <InputNumber
      value={value}
      onChange={handleChange}
      placeholder={definition.description || `Saisir ${definition.name}`}
      disabled={disabled}
      status={error ? 'error' : undefined}
      precision={isInteger ? 0 : undefined}
      style={{ width: '100%' }}
      controls
    />
  )
}
