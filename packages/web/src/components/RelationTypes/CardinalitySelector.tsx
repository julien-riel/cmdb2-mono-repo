import React from 'react'
import { Radio, Space, Typography } from 'antd'
import {
  BranchesOutlined,
  ForkOutlined,
  ShareAltOutlined,
} from '@ant-design/icons'
import type { RadioChangeEvent } from 'antd'

const { Text } = Typography

export type Cardinality = '1:1' | '1:N' | 'N:M'

interface CardinalitySelectorProps {
  value?: Cardinality
  onChange?: (value: Cardinality) => void
  disabled?: boolean
}

const cardinalityOptions = [
  {
    value: '1:1',
    label: 'Un à Un',
    icon: <BranchesOutlined />,
    description: 'Une instance source vers une instance destination',
  },
  {
    value: '1:N',
    label: 'Un à Plusieurs',
    icon: <ForkOutlined />,
    description: 'Une instance source vers plusieurs instances destination',
  },
  {
    value: 'N:M',
    label: 'Plusieurs à Plusieurs',
    icon: <ShareAltOutlined />,
    description: 'Plusieurs instances source vers plusieurs instances destination',
  },
]

export const CardinalitySelector: React.FC<CardinalitySelectorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const handleChange = (e: RadioChangeEvent) => {
    onChange?.(e.target.value as Cardinality)
  }

  return (
    <Radio.Group value={value} onChange={handleChange} disabled={disabled}>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        {cardinalityOptions.map((option) => (
          <Radio value={option.value} key={option.value}>
            <Space align="start">
              <span style={{ fontSize: 20, marginTop: 2 }}>{option.icon}</span>
              <div>
                <div>
                  <Text strong>{option.label}</Text>
                  <Text type="secondary" style={{ marginLeft: 8 }}>
                    ({option.value})
                  </Text>
                </div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {option.description}
                </Text>
              </div>
            </Space>
          </Radio>
        ))}
      </Space>
    </Radio.Group>
  )
}