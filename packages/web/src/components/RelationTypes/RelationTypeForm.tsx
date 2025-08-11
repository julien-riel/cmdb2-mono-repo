import React, { useEffect } from 'react'
import { Form, Input, Select, Switch, Button, Space } from 'antd'
import { useNavigate } from 'react-router-dom'
import { CardinalitySelector, type Cardinality } from './CardinalitySelector'
import { useClasses } from '@/hooks/useClasses'
import type { CIRelationType, RelationTypeCreateRequest } from '@/services/relationType.service'

const { TextArea } = Input

interface RelationTypeFormProps {
  initialValues?: Partial<CIRelationType>
  onSubmit: (values: RelationTypeCreateRequest) => Promise<void>
  loading?: boolean
}

export const RelationTypeForm: React.FC<RelationTypeFormProps> = ({
  initialValues,
  onSubmit,
  loading = false,
}) => {
  const [form] = Form.useForm()
  const navigate = useNavigate()
  const { data: classes = [], isLoading: classesLoading } = useClasses()

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        ...initialValues,
        cardinality: initialValues.cardinality || '1:N',
      })
    }
  }, [initialValues, form])

  const handleSubmit = async (values: any) => {
    try {
      const payload: RelationTypeCreateRequest = {
        name: values.name,
        description: values.description || null,
        src_class_id: values.src_class_id || null,
        dst_class_id: values.dst_class_id || null,
        cardinality: values.cardinality as Cardinality,
        is_directional: values.is_directional ?? true,
      }
      await onSubmit(payload)
      // Navigation is now handled by the parent component after success
    } catch (error) {
      console.error('Erreur lors de la soumission du formulaire:', error)
    }
  }

  const validateName = (_: any, value: string) => {
    if (!value) {
      return Promise.reject('Le nom est requis')
    }
    if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(value)) {
      return Promise.reject('Le nom doit commencer par une lettre et ne contenir que des lettres, chiffres et underscores')
    }
    return Promise.resolve()
  }

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleSubmit}
      initialValues={{
        cardinality: '1:N',
        is_directional: true,
      }}
    >
      <Form.Item
        label="Nom du type de relation"
        name="name"
        rules={[{ validator: validateName }]}
        extra="Doit commencer par une lettre et ne contenir que des lettres, chiffres et underscores"
      >
        <Input
          placeholder="Ex: depends_on, hosted_on, connected_to"
          disabled={!!initialValues}
        />
      </Form.Item>

      <Form.Item
        label="Description"
        name="description"
        rules={[{ max: 500, message: 'La description ne peut dépasser 500 caractères' }]}
      >
        <TextArea
          rows={3}
          placeholder="Description du type de relation..."
          showCount
          maxLength={500}
        />
      </Form.Item>

      <Form.Item
        label="Classe source (optionnel)"
        name="src_class_id"
        extra="Limite ce type de relation aux CI de cette classe comme source"
      >
        <Select
          placeholder="Sélectionner une classe source"
          allowClear
          loading={classesLoading}
          showSearch
          filterOption={(input, option) =>
            (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
          }
        >
          {classes.map((cls) => (
            <Select.Option key={cls.class_id} value={cls.class_id} label={cls.name}>
              {cls.name}
              {cls.is_abstract && ' (Abstraite)'}
            </Select.Option>
          ))}
        </Select>
      </Form.Item>

      <Form.Item
        label="Classe destination (optionnel)"
        name="dst_class_id"
        extra="Limite ce type de relation aux CI de cette classe comme destination"
      >
        <Select
          placeholder="Sélectionner une classe destination"
          allowClear
          loading={classesLoading}
          showSearch
          filterOption={(input, option) =>
            (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
          }
        >
          {classes.map((cls) => (
            <Select.Option key={cls.class_id} value={cls.class_id} label={cls.name}>
              {cls.name}
              {cls.is_abstract && ' (Abstraite)'}
            </Select.Option>
          ))}
        </Select>
      </Form.Item>

      <Form.Item
        label="Cardinalité"
        name="cardinality"
        rules={[{ required: true, message: 'La cardinalité est requise' }]}
      >
        <CardinalitySelector />
      </Form.Item>

      <Form.Item
        label="Relation directionnelle"
        name="is_directional"
        valuePropName="checked"
        extra="Une relation directionnelle a un sens (source → destination). Une relation bidirectionnelle fonctionne dans les deux sens."
      >
        <Switch checkedChildren="Oui" unCheckedChildren="Non" />
      </Form.Item>

      <Form.Item>
        <Space>
          <Button type="primary" htmlType="submit" loading={loading}>
            {initialValues ? 'Mettre à jour' : 'Créer'}
          </Button>
          <Button onClick={() => navigate('/relation-types')}>Annuler</Button>
        </Space>
      </Form.Item>
    </Form>
  )
}