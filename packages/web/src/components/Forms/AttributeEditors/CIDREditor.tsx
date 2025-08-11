import { useState } from 'react'
import { Input, Space, Typography } from 'antd'
import type { AttributeEditorProps } from '@/types/forms'

const { Text } = Typography

const validateCIDR = (value: string): boolean => {
  if (!value) return true

  const cidrRegex = /^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/
  if (!cidrRegex.test(value)) return false

  const parts = value.split('/')
  if (parts.length !== 2) return false

  const [ip, prefix] = parts
  if (!ip || !prefix) return false

  const prefixNum = parseInt(prefix, 10)

  if (prefixNum < 0 || prefixNum > 32) return false

  const ipParts = ip.split('.').map((part) => parseInt(part, 10))
  return ipParts.every((part) => part >= 0 && part <= 255)
}

export const CIDREditor = ({
  definition,
  value,
  onChange,
  error,
  disabled,
}: AttributeEditorProps) => {
  const [validationError, setValidationError] = useState<string | null>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value
    onChange(inputValue)

    if (inputValue && !validateCIDR(inputValue)) {
      setValidationError('Format CIDR invalide (ex: 192.168.1.0/24)')
    } else {
      setValidationError(null)
    }
  }

  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <Input
        value={value || ''}
        onChange={handleChange}
        placeholder="192.168.1.0/24"
        disabled={disabled}
        status={error || validationError ? 'error' : undefined}
        style={{ width: '100%' }}
      />

      {validationError && (
        <Text type="danger" className="text-sm">
          {validationError}
        </Text>
      )}

      {definition.description && (
        <Text type="secondary" className="text-sm">
          {definition.description}
        </Text>
      )}

      <Text type="secondary" className="text-xs">
        Format CIDR attendu (ex: 192.168.1.0/24, 10.0.0.0/8)
      </Text>
    </Space>
  )
}
