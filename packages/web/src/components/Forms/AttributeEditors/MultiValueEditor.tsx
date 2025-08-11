import { useState } from 'react'
import { Button, Space, Card, Typography, Divider } from 'antd'
import { PlusOutlined, MinusOutlined, MenuOutlined } from '@ant-design/icons'
import type { AttributeEditorProps, AttributeDefinition } from '@/types/forms'
import { AttributeEditor } from './AttributeEditor'

const { Text } = Typography

interface MultiValueEditorProps extends Omit<AttributeEditorProps, 'value' | 'onChange'> {
  values: any[]
  onChange: (values: any[]) => void
  showHeader?: boolean
}

export const MultiValueEditor = ({
  definition,
  values = [],
  onChange,
  error,
  disabled,
  showHeader = true,
}: MultiValueEditorProps) => {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)

  const addValue = () => {
    const newValues = [...values, getDefaultValue(definition)]
    onChange(newValues)
  }

  const removeValue = (index: number) => {
    const newValues = values.filter((_, i) => i !== index)
    onChange(newValues)
  }

  const updateValue = (index: number, value: any) => {
    const newValues = [...values]
    newValues[index] = value
    onChange(newValues)
  }

  const moveValue = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= values.length) return

    const newValues = [...values]
    const [movedItem] = newValues.splice(fromIndex, 1)
    newValues.splice(toIndex, 0, movedItem)
    onChange(newValues)
  }

  const handleDragStart = (index: number) => {
    setDraggedIndex(index)
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    if (draggedIndex !== null && draggedIndex !== index) {
      moveValue(draggedIndex, index)
      setDraggedIndex(index)
    }
  }

  const handleDragEnd = () => {
    setDraggedIndex(null)
  }

  return (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      {showHeader && (
        <div className="flex justify-between items-center">
          <Text strong>
            {definition.name} {definition.is_required && <Text type="danger">*</Text>}
          </Text>
          <Text type="secondary" className="text-sm">
            {values.length} valeur{values.length !== 1 ? 's' : ''}
          </Text>
        </div>
      )}

      {values.length === 0 ? (
        <Card size="small" className="border-dashed">
          <div className="text-center py-4">
            <Text type="secondary">Aucune valeur définie</Text>
          </div>
        </Card>
      ) : (
        <div className="space-y-2">
          {values.map((value, index) => (
            <Card
              key={index}
              size="small"
              className="relative"
              draggable={!disabled && values.length > 1}
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragEnd={handleDragEnd}
              style={{
                opacity: draggedIndex === index ? 0.5 : 1,
                cursor: !disabled && values.length > 1 ? 'move' : 'default',
              }}
            >
              <div className="flex items-center gap-2">
                {!disabled && values.length > 1 && (
                  <MenuOutlined className="text-gray-400 cursor-move" />
                )}

                <div className="flex-1">
                  <AttributeEditor
                    definition={{ ...definition, is_multi: false }}
                    value={value}
                    onChange={(newValue) => updateValue(index, newValue)}
                    disabled={disabled}
                  />
                </div>

                {!disabled && (
                  <Button
                    type="text"
                    icon={<MinusOutlined />}
                    onClick={() => removeValue(index)}
                    size="small"
                    danger
                    className="flex-shrink-0"
                  />
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {!disabled && (
        <>
          <Divider style={{ margin: '8px 0' }} />
          <Button type="dashed" icon={<PlusOutlined />} onClick={addValue} block size="small">
            Ajouter une valeur
          </Button>
        </>
      )}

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

const getDefaultValue = (definition: AttributeDefinition): any => {
  switch (definition.data_type) {
    case 'bool':
      return false
    case 'int':
    case 'numeric':
      return 0
    case 'json':
      return {}
    default:
      return ''
  }
}
