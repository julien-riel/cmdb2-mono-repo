import { useState, useEffect, useMemo } from 'react'
import { Card, Typography, Space, Alert, Skeleton, Divider } from 'antd'
import { useClassAttributes } from '@/hooks/useClasses'
import { AttributeEditor } from './AttributeEditors'
import type { FormBuilderProps, AttributeDefinition, FormValidationErrors } from '@/types/forms'
import type { components } from '@/types/api'

const { Title, Text } = Typography

/**
 * Maps API attribute definition to local format
 * 
 * @param apiDef - API attribute definition from backend
 * @returns Local attribute definition format
 */
const mapApiDefinitionToLocal = (
  apiDef: components['schemas']['CIAttributeDefinition']
): AttributeDefinition => ({
  id: apiDef.attr_id,
  name: apiDef.name,
  data_type: apiDef.data_type,
  is_required: apiDef.is_required,
  is_multi: apiDef.is_multi,
  allowed_values: apiDef.allowed_values || undefined,
  description: apiDef.description || undefined,
  units: apiDef.units || undefined,
})

/**
 * Dynamic form builder component for CI attributes
 * 
 * This component automatically generates form fields based on CI class attribute
 * definitions. It provides:
 * - Dynamic field generation based on data types
 * - Real-time validation and error handling
 * - Support for complex attribute types (JSON, multi-value, enums)
 * - Integration with CI class schema
 * - Optimized rendering with memoization
 * 
 * The component handles various attribute data types including:
 * - String, Number, Boolean, Date
 * - JSON objects and arrays
 * - CIDR networks
 * - Enumerated values
 * - Multi-value attributes
 * 
 * @param props - Component properties
 * @returns JSX element containing the dynamic form
 * 
 * @example
 * ```tsx
 * <FormBuilder
 *   classId="server-class"
 *   initialValues={{ hostname: 'web-01' }}
 *   mode="edit"
 *   onValuesChange={(values) => setFormData(values)}
 * />
 * ```
 */
export const FormBuilder = ({
  classId,
  initialValues = {},
  loading = false,
  mode = 'create',
  onValuesChange,
  existingAttributes = [],
}: Omit<FormBuilderProps, 'onSubmit'> & {
  onValuesChange?: (values: Record<string, any>) => void
  existingAttributes?: Array<{ name: string; value: any }>
}) => {
  const [values, setValues] = useState<Record<string, any>>(initialValues)
  const [errors, setErrors] = useState<FormValidationErrors>({})
  const [isDirty, setIsDirty] = useState(false)

  const {
    data: apiAttributes,
    isLoading: attributesLoading,
    error: attributesError,
  } = useClassAttributes(classId)

  // Memoize attributes to prevent unnecessary re-renders
  const attributes = useMemo(() => {
    return apiAttributes?.map(mapApiDefinitionToLocal) || []
  }, [apiAttributes])

  // Memoize initialValues to prevent unnecessary re-renders
  // Using JSON.stringify to compare object content instead of reference
  const initialValuesKey = JSON.stringify(initialValues)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const memoizedInitialValues = useMemo(() => initialValues, [initialValuesKey])

  // Separate effect for handling existing attributes initialization
  useEffect(() => {
    if (existingAttributes.length > 0 && attributes.length > 0) {
      const convertedValues: Record<string, any> = {}

      existingAttributes.forEach((attr) => {
        if (attr.name && attr.value !== null && attr.value !== undefined) {
          // Find the attribute definition by name to get the attr_id
          const definition = attributes.find((def) => def.name === attr.name)
          if (definition) {
            convertedValues[definition.id] = attr.value
          }
        }
      })

      // Only update if we have values to set
      if (Object.keys(convertedValues).length > 0) {
        setValues((prev) => ({ ...prev, ...convertedValues }))
      }
    }
  }, [existingAttributes, attributes]) // Fixed: include actual dependencies

  useEffect(() => {
    setValues(memoizedInitialValues)
    setIsDirty(false)
    setErrors({})
  }, [memoizedInitialValues, classId])

  const validateField = (definition: AttributeDefinition, value: any): string[] => {
    const fieldErrors: string[] = []

    if (definition.is_required) {
      if (definition.is_multi) {
        if (!Array.isArray(value) || value.length === 0) {
          fieldErrors.push(`${definition.name} est obligatoire`)
        }
      } else {
        if (value === null || value === undefined || value === '') {
          fieldErrors.push(`${definition.name} est obligatoire`)
        }
      }
    }

    if (value !== null && value !== undefined && value !== '') {
      if (definition.allowed_values && definition.allowed_values.length > 0) {
        const valuesToCheck = definition.is_multi ? value : [value]
        for (const val of valuesToCheck) {
          if (!definition.allowed_values.includes(val)) {
            fieldErrors.push(`Valeur non autorisée pour ${definition.name}`)
          }
        }
      }

      switch (definition.data_type) {
        case 'int': {
          const intValue = definition.is_multi ? value : [value]
          for (const val of intValue) {
            if (!Number.isInteger(Number(val))) {
              fieldErrors.push(`${definition.name} doit être un nombre entier`)
            }
          }
          break
        }

        case 'numeric': {
          const numValue = definition.is_multi ? value : [value]
          for (const val of numValue) {
            if (isNaN(Number(val))) {
              fieldErrors.push(`${definition.name} doit être un nombre`)
            }
          }
          break
        }

        case 'cidr': {
          const cidrValue = definition.is_multi ? value : [value]
          for (const val of cidrValue) {
            const cidrRegex = /^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/
            if (!cidrRegex.test(val)) {
              fieldErrors.push(`${definition.name} doit être un CIDR valide`)
            }
          }
          break
        }
      }
    }

    return fieldErrors
  }

  // Validation function available for future use
  // const validateForm = (): FormValidationErrors => {
  //   const formErrors: FormValidationErrors = {}

  //   attributes.forEach(definition => {
  //     const fieldErrors = validateField(definition, values[definition.id])
  //     if (fieldErrors.length > 0) {
  //       formErrors[definition.id] = fieldErrors
  //     }
  //   })

  //   return formErrors
  // }

  const handleFieldChange = (attributeId: string, value: any) => {
    const newValues = {
      ...values,
      [attributeId]: value,
    }
    setValues(newValues)

    setIsDirty(true)

    // Notify parent component of value changes with attribute names instead of IDs
    if (onValuesChange) {
      // Convert attribute IDs to attribute names for the API
      const namedValues: Record<string, any> = {}
      Object.entries(newValues).forEach(([attrId, attrValue]) => {
        const definition = attributes.find((attr) => attr.id === attrId)
        if (definition && attrValue !== null && attrValue !== undefined && attrValue !== '') {
          namedValues[definition.name] = attrValue
        }
      })
      onValuesChange(namedValues)
    }

    const definition = attributes.find((attr) => attr.id === attributeId)
    if (definition) {
      const fieldErrors = validateField(definition, value)
      setErrors((prev) => ({
        ...prev,
        [attributeId]: fieldErrors.length > 0 ? fieldErrors : [],
      }))
    }
  }

  // Note: handleSubmit is available for future use if needed
  // const handleSubmit = () => {
  //   const formErrors = validateForm()
  //   setErrors(formErrors)

  //   if (Object.keys(formErrors).length > 0) {
  //     return
  //   }

  //   const formData = {
  //     attributes: Object.fromEntries(
  //       Object.entries(values).filter(([_, value]) => value !== null && value !== undefined && value !== '')
  //     )
  //   }

  //   onSubmit(formData as any)
  // }

  if (attributesLoading) {
    return (
      <Card>
        <Space direction="vertical" style={{ width: '100%' }} data-testid="skeleton">
          <Skeleton active />
          <Skeleton active />
          <Skeleton active />
        </Space>
      </Card>
    )
  }

  if (attributesError) {
    return (
      <Alert
        message="Erreur de chargement"
        description="Impossible de charger les définitions d'attributs pour cette classe."
        type="error"
        showIcon
      />
    )
  }

  if (attributes.length === 0) {
    return (
      <Alert
        message="Aucun attribut"
        description="Cette classe ne définit aucun attribut personnalisé."
        type="info"
        showIcon
      />
    )
  }

  const requiredAttributes = attributes.filter((attr) => attr.is_required)
  const optionalAttributes = attributes.filter((attr) => !attr.is_required)

  return (
    <Card>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <div>
          <Title level={4}>Attributs de la classe</Title>
          <Text type="secondary">Configurez les attributs spécifiques à cette classe</Text>
        </div>

        {requiredAttributes.length > 0 && (
          <div>
            <Title level={5} className="!mb-3">
              Attributs obligatoires <Text type="danger">*</Text>
            </Title>
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              {requiredAttributes.map((definition) => (
                <Card key={definition.id} size="small" className="bg-red-50 border-red-200">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Text strong>
                        {definition.name} <Text type="danger">*</Text>
                      </Text>
                      {definition.units && (
                        <Text type="secondary" className="text-sm">
                          Unité: {definition.units}
                        </Text>
                      )}
                    </div>

                    <AttributeEditor
                      definition={definition}
                      value={values[definition.id]}
                      onChange={(value) => handleFieldChange(definition.id, value)}
                      error={errors[definition.id]?.[0]}
                      disabled={loading}
                    />
                  </div>
                </Card>
              ))}
            </Space>
          </div>
        )}

        {optionalAttributes.length > 0 && (
          <>
            {requiredAttributes.length > 0 && <Divider />}
            <div>
              <Title level={5} className="!mb-3">
                Attributs optionnels
              </Title>
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                {optionalAttributes.map((definition) => (
                  <Card key={definition.id} size="small">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Text strong>{definition.name}</Text>
                        {definition.units && (
                          <Text type="secondary" className="text-sm">
                            Unité: {definition.units}
                          </Text>
                        )}
                      </div>

                      <AttributeEditor
                        definition={definition}
                        value={values[definition.id]}
                        onChange={(value) => handleFieldChange(definition.id, value)}
                        error={errors[definition.id]?.[0]}
                        disabled={loading}
                      />
                    </div>
                  </Card>
                ))}
              </Space>
            </div>
          </>
        )}

        {isDirty && mode === 'edit' && (
          <Alert
            message="Modifications non sauvegardées"
            description="Vous avez des modifications en cours. N'oubliez pas de sauvegarder."
            type="warning"
            showIcon
          />
        )}
      </Space>
    </Card>
  )
}
