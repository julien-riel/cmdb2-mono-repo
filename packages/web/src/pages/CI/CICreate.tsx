import { useState, useMemo } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Card,
  Form,
  Input,
  Select,
  Button,
  Space,
  Typography,
  Breadcrumb,
  Alert,
  Row,
  Col,
  Divider,
  message,
} from 'antd'
import { ArrowLeftOutlined, SaveOutlined } from '@ant-design/icons'
import { useCIClasses, useCIEnvironments, useCreateCI } from '@/hooks/useCIs'
import { FormBuilder } from '@/components/Forms'
import type { components } from '@/types/api'

const { Title, Text } = Typography
const { Option } = Select
const { TextArea } = Input

type CIStatus = components['schemas']['CIStatus']
type CICreateRequest = components['schemas']['CICreateRequest']

const statusOptions: { value: CIStatus; label: string }[] = [
  { value: 'identified', label: 'Identifié' },
  { value: 'planned', label: 'Planifié' },
  { value: 'approved', label: 'Approuvé' },
  { value: 'in_build', label: 'En construction' },
  { value: 'in_test', label: 'En test' },
  { value: 'in_production', label: 'En production' },
  { value: 'in_maintenance', label: 'En maintenance' },
  { value: 'retired', label: 'Retiré' },
  { value: 'archived', label: 'Archivé' },
]

export const CICreate = () => {
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [selectedClassId, setSelectedClassId] = useState<string | undefined>()
  const [dynamicAttributes, setDynamicAttributes] = useState<Record<string, any>>({})

  const { data: classes, isLoading: classesLoading } = useCIClasses()
  const { data: environments, isLoading: environmentsLoading } = useCIEnvironments()
  const createCI = useCreateCI()

  const selectedClass = classes?.find((cls) => cls.class_id === selectedClassId)

  // Memoize empty initial values to prevent re-renders
  const emptyInitialValues = useMemo(() => ({}), [])

  const handleSubmit = async (values: any) => {
    try {
      let parsedAttributes = null

      // Start with dynamic attributes from FormBuilder (already filtered)
      if (Object.keys(dynamicAttributes).length > 0) {
        parsedAttributes = dynamicAttributes
      }

      // Check for manual JSON input (which can override/supplement dynamic attributes)
      if (values.attributes && typeof values.attributes === 'string' && values.attributes.trim()) {
        try {
          const jsonAttributes = JSON.parse(values.attributes)
          // Merge JSON attributes with dynamic attributes, JSON takes precedence
          parsedAttributes = { ...parsedAttributes, ...jsonAttributes }
        } catch (_e) {
          message.error('Format JSON invalide pour les attributs')
          return
        }
      } else if (values.attributes && typeof values.attributes === 'object') {
        // Merge object attributes with dynamic attributes, object takes precedence
        parsedAttributes = { ...parsedAttributes, ...values.attributes }
      }

      const createData: CICreateRequest = {
        class_id: values.class_id,
        name: values.name,
        external_key: values.external_key || null,
        status: values.status || 'identified',
        env_id: values.env_id || null,
        org_id: values.org_id ? parseInt(values.org_id) : null,
        attributes: parsedAttributes,
      }

      const newCI = await createCI.mutateAsync(createData)
      message.success('CI créé avec succès')
      navigate(`/ci/${newCI.ci_id}`)
    } catch (error: any) {
      console.error('Erreur lors de la création:', error)
      message.error('Erreur lors de la création du CI')
    }
  }

  const handleClassChange = (classId: string) => {
    setSelectedClassId(classId)
    // Reset any existing attribute values when class changes
    setDynamicAttributes({})
    form.setFieldsValue({ attributes: '' })
  }

  const handleAttributesChange = (newAttributes: Record<string, any>) => {
    setDynamicAttributes(newAttributes)
    // Update the JSON field to show current attribute values
    if (Object.keys(newAttributes).length > 0) {
      form.setFieldsValue({ attributes: JSON.stringify(newAttributes, null, 2) })
    }
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { title: <Link to="/ci">Configuration Items</Link> },
          { title: 'Créer' },
        ]}
      />

      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/ci')}>
            Retour
          </Button>
          <div>
            <Title level={2} className="!mb-0">
              Créer un nouveau CI
            </Title>
            <Text type="secondary">
              Remplissez les informations ci-dessous pour créer un élément de configuration
            </Text>
          </div>
        </div>
      </div>

      {/* Form */}
      <Card>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            status: 'identified',
          }}
        >
          <Row gutter={[24, 0]}>
            {/* Basic Information */}
            <Col xs={24} lg={12}>
              <Title level={4}>Informations générales</Title>

              <Form.Item
                name="class_id"
                label="Classe"
                rules={[{ required: true, message: 'Veuillez sélectionner une classe' }]}
              >
                <Select
                  placeholder="Sélectionner une classe"
                  loading={classesLoading}
                  onChange={handleClassChange}
                  showSearch
                  optionFilterProp="children"
                  aria-label="* Classe"
                >
                  {classes?.map((cls) => (
                    <Option key={cls.class_id} value={cls.class_id}>
                      {cls.name}
                      {cls.description && (
                        <Text type="secondary" className="ml-2">
                          - {cls.description}
                        </Text>
                      )}
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                name="name"
                label="Nom"
                rules={[
                  { required: true, message: 'Veuillez saisir un nom' },
                  { min: 2, message: 'Le nom doit contenir au moins 2 caractères' },
                ]}
              >
                <Input placeholder="Nom du CI" aria-label="* Nom" />
              </Form.Item>

              <Form.Item
                name="external_key"
                label="Clé externe"
                tooltip="Identifiant externe unique (optionnel)"
              >
                <Input placeholder="Clé externe" />
              </Form.Item>

              <Form.Item name="status" label="Statut">
                <Select placeholder="Sélectionner un statut" aria-label="Statut">
                  {statusOptions.map((option) => (
                    <Option key={option.value} value={option.value}>
                      {option.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            {/* Additional Information */}
            <Col xs={24} lg={12}>
              <Title level={4}>Informations complémentaires</Title>

              <Form.Item
                name="env_id"
                label="Environnement"
              >
                <Select
                  placeholder="Sélectionner un environnement"
                  loading={environmentsLoading}
                  allowClear
                  aria-label="Environnement"
                >
                  {environments?.map((env) => (
                    <Option key={env.env_id} value={env.env_id}>
                      {env.name}
                      {env.description && (
                        <Text type="secondary" className="ml-2">
                          - {env.description}
                        </Text>
                      )}
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                name="org_id"
                label="ID Organisation"
                tooltip="Identifiant numérique de l'organisation (optionnel)"
              >
                <Input type="number" placeholder="ID Organisation" />
              </Form.Item>

              {selectedClass && (
                <div>
                  <Text strong>Classe sélectionnée :</Text>
                  <div className="mt-2 p-3 bg-gray-50 rounded">
                    <Text strong>{selectedClass.name}</Text>
                    {selectedClass.description && (
                      <div>
                        <Text type="secondary">{selectedClass.description}</Text>
                      </div>
                    )}
                    <div className="mt-2">
                      <Text type="secondary" className="text-sm">
                        Abstract: {selectedClass.is_abstract ? 'Oui' : 'Non'}
                      </Text>
                    </div>
                  </div>
                </div>
              )}
            </Col>
          </Row>

          <Divider />

          {/* Dynamic Attributes Section */}
          <Row gutter={[24, 0]}>
            <Col xs={24}>
              {selectedClassId ? (
                <FormBuilder
                  classId={selectedClassId}
                  initialValues={emptyInitialValues}
                  loading={createCI.isPending}
                  mode="create"
                  onValuesChange={handleAttributesChange}
                />
              ) : (
                <Alert
                  message="Sélectionnez une classe"
                  description="Veuillez d'abord sélectionner une classe pour voir ses attributs spécifiques."
                  type="info"
                  showIcon
                />
              )}

              {/* Fallback JSON editor for advanced users */}
              <Divider />
              <Title level={5}>Attributs JSON (avancé)</Title>
              <Form.Item
                name="attributes"
                label="Format JSON direct"
                tooltip="Pour les utilisateurs avancés : saisie directe au format JSON"
              >
                <TextArea rows={4} placeholder='{"attribute_name": "value"}' />
              </Form.Item>
            </Col>
          </Row>

          <Divider />

          {/* Actions */}
          <Row>
            <Col xs={24}>
              <Space>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  htmlType="submit"
                  loading={createCI.isPending}
                >
                  Créer le CI
                </Button>
                <Button onClick={() => navigate('/ci')}>Annuler</Button>
              </Space>
            </Col>
          </Row>
        </Form>
      </Card>
    </div>
  )
}
