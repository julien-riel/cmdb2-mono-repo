import { Alert } from 'antd'
import type { AttributeEditorProps } from '@/types/forms'
import { StringEditor } from './StringEditor'
import { NumberEditor } from './NumberEditor'
import { BooleanEditor } from './BooleanEditor'
import { DateEditor } from './DateEditor'
import { JSONEditor } from './JSONEditor'
import { CIDREditor } from './CIDREditor'
import { EnumEditor } from './EnumEditor'
import { MultiValueEditor } from './MultiValueEditor'

export const AttributeEditor = ({
  definition,
  value,
  onChange,
  error,
  disabled,
}: AttributeEditorProps) => {
  if (definition.is_multi) {
    const values = Array.isArray(value) ? value : value ? [value] : []
    return (
      <MultiValueEditor
        definition={definition}
        values={values}
        onChange={onChange}
        error={error}
        disabled={disabled}
        showHeader={false}
      />
    )
  }

  if (definition.allowed_values && definition.allowed_values.length > 0) {
    return (
      <EnumEditor
        definition={definition}
        value={value}
        onChange={onChange}
        error={error}
        disabled={disabled}
      />
    )
  }

  switch (definition.data_type) {
    case 'string':
    case 'text':
      return (
        <StringEditor
          definition={definition}
          value={value}
          onChange={onChange}
          error={error}
          disabled={disabled}
        />
      )

    case 'int':
    case 'numeric':
      return (
        <NumberEditor
          definition={definition}
          value={value}
          onChange={onChange}
          error={error}
          disabled={disabled}
        />
      )

    case 'bool':
      return (
        <BooleanEditor
          definition={definition}
          value={value}
          onChange={onChange}
          error={error}
          disabled={disabled}
        />
      )

    case 'date':
    case 'timestamp':
      return (
        <DateEditor
          definition={definition}
          value={value}
          onChange={onChange}
          error={error}
          disabled={disabled}
        />
      )

    case 'json':
      return (
        <JSONEditor
          definition={definition}
          value={value}
          onChange={onChange}
          error={error}
          disabled={disabled}
        />
      )

    case 'cidr':
      return (
        <CIDREditor
          definition={definition}
          value={value}
          onChange={onChange}
          error={error}
          disabled={disabled}
        />
      )

    default:
      return (
        <Alert
          message="Type d'attribut non supporté"
          description={`Le type "${definition.data_type}" n'est pas encore implémenté.`}
          type="warning"
        />
      )
  }
}
