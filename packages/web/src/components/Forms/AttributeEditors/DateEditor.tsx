import { DatePicker } from 'antd'
import dayjs from 'dayjs'
import type { AttributeEditorProps } from '@/types/forms'

export const DateEditor = ({
  definition,
  value,
  onChange,
  error,
  disabled,
}: AttributeEditorProps) => {
  const isTimestamp = definition.data_type === 'timestamp'

  const handleChange = (date: dayjs.Dayjs | null) => {
    if (date) {
      onChange(date.toISOString())
    } else {
      onChange(null)
    }
  }

  const dateValue = value ? dayjs(value) : null

  if (isTimestamp) {
    return (
      <DatePicker
        showTime
        value={dateValue}
        onChange={handleChange}
        placeholder={definition.description || `Sélectionner ${definition.name}`}
        disabled={disabled}
        status={error ? 'error' : undefined}
        style={{ width: '100%' }}
        format="DD/MM/YYYY HH:mm:ss"
      />
    )
  }

  return (
    <DatePicker
      value={dateValue}
      onChange={handleChange}
      placeholder={definition.description || `Sélectionner ${definition.name}`}
      disabled={disabled}
      status={error ? 'error' : undefined}
      style={{ width: '100%' }}
      format="DD/MM/YYYY"
    />
  )
}
