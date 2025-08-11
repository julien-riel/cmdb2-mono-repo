import type { components } from './api'

export type AttributeDataType = components['schemas']['AttributeDataType']
export type CIAttributeDefinition = components['schemas']['CIAttributeDefinition']

export interface AttributeDefinition {
  id: string
  name: string
  data_type: AttributeDataType
  is_required: boolean
  is_multi: boolean
  allowed_values?: string[]
  description?: string
  units?: string
}

export interface ValidationRule {
  type: 'required' | 'minLength' | 'maxLength' | 'pattern' | 'min' | 'max' | 'allowedValues'
  value?: any
  message: string
}

export interface DynamicFormField {
  attributeId: string
  value: any | any[]
  validation: ValidationRule[]
  errors?: string[]
}

export interface CIFormData {
  name: string
  class_id: string
  status: components['schemas']['CIStatus']
  environment_id?: string
  external_key?: string
  org_id?: number
  attributes: Record<string, DynamicFormField>
}

export interface AttributeEditorProps {
  definition: AttributeDefinition
  value: any | any[]
  onChange: (value: any | any[]) => void
  error?: string
  disabled?: boolean
}

export interface FormBuilderProps {
  classId: string
  initialValues?: Record<string, any>
  onSubmit: (data: CIFormData) => void | Promise<void>
  loading?: boolean
  mode?: 'create' | 'edit'
}

export type FormValidationErrors = Record<string, string[]>

export interface FormBuilderState {
  attributes: AttributeDefinition[]
  values: Record<string, any>
  errors: FormValidationErrors
  isValidating: boolean
  isDirty: boolean
}
