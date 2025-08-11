import { Input } from 'antd'
import type { AttributeEditorProps } from '@/types/forms'

const { TextArea } = Input

export const StringEditor = ({
  definition,
  value,
  onChange,
  error,
  disabled,
}: AttributeEditorProps) => {
  const isTextArea = definition.data_type === 'text'

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    onChange(e.target.value)
  }

  const commonProps = {
    value: value || '',
    onChange: handleChange,
    placeholder: definition.description || `Saisir ${definition.name}`,
    disabled,
    status: error ? ('error' as const) : undefined,
  }

  if (isTextArea) {
    return <TextArea {...commonProps} rows={4} />
  }

  return <Input {...commonProps} />
}
