import { useState } from 'react'
import { Input, Space, Typography, Alert } from 'antd'
import type { AttributeEditorProps } from '@/types/forms'

const { TextArea } = Input
const { Text } = Typography

export const JSONEditor = ({
  definition,
  value,
  onChange,
  error,
  disabled,
}: AttributeEditorProps) => {
  const [jsonError, setJsonError] = useState<string | null>(null)

  const displayValue = typeof value === 'string' ? value : JSON.stringify(value, null, 2)

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const inputValue = e.target.value

    if (!inputValue.trim()) {
      onChange(null)
      setJsonError(null)
      return
    }

    try {
      const parsed = JSON.parse(inputValue)
      onChange(parsed)
      setJsonError(null)
    } catch (_err) {
      onChange(inputValue)
      setJsonError('Format JSON invalide')
    }
  }

  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <TextArea
        value={displayValue || ''}
        onChange={handleChange}
        placeholder={definition.description || 'Saisir du JSON valide'}
        disabled={disabled}
        status={error || jsonError ? 'error' : undefined}
        rows={6}
        style={{ fontFamily: 'monospace' }}
      />

      {jsonError && <Alert message={jsonError} type="error" />}

      {definition.description && (
        <Text type="secondary" className="text-sm">
          {definition.description}
        </Text>
      )}

      <Text type="secondary" className="text-xs">
        Format JSON attendu. Exemple: {'{ "clé": "valeur" }'}
      </Text>
    </Space>
  )
}
