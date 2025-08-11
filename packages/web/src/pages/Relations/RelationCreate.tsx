import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Card,
  Form,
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
  Input,
} from 'antd'
import { ArrowLeftOutlined, SaveOutlined } from '@ant-design/icons'
import { useCIs } from '@/hooks/useCIs'
import { useRelationTypes, useCreateRelation } from '@/hooks/useRelations'
import type { components } from '@/types/api'

const { Title, Text } = Typography
const { Option } = Select
const { TextArea } = Input

type CIRelationCreateRequest = components['schemas']['CIRelationCreateRequest']

export const RelationCreate = () => {
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [sourceSearch, setSourceSearch] = useState('')
  const [targetSearch, setTargetSearch] = useState('')

  const { data: relationTypes, isLoading: relationTypesLoading } = useRelationTypes()
  const { data: sourceCIs, isLoading: sourceCIsLoading } = useCIs({
    search: sourceSearch.length > 2 ? sourceSearch : undefined,
    limit: 50,
  })
  const { data: targetCIs, isLoading: targetCIsLoading } = useCIs({
    search: targetSearch.length > 2 ? targetSearch : undefined,
    limit: 50,
  })
  const createRelation = useCreateRelation()

  const handleSubmit = async (values: any) => {
    try {
      const createData: CIRelationCreateRequest = {
        rel_type_id: values.rel_type_id,
        src_ci_id: values.src_ci_id,
        dst_ci_id: values.dst_ci_id,
        status: values.status || 'active',
        confidence: values.confidence || 1.0,
      }

      await createRelation.mutateAsync(createData)
      message.success('Relation créée avec succès')
      navigate(`/relations`)
    } catch (error: any) {
      console.error('Erreur lors de la création:', error)
      if (error.response?.data?.detail) {
        message.error(error.response.data.detail)
      } else {
        message.error('Erreur lors de la création de la relation')
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { title: <Link to="/relations">Relations</Link> },
          { title: 'Créer' },
        ]}
      />

      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/relations')}>
            Retour
          </Button>
          <div>
            <Title level={2} className="!mb-0">
              Créer une nouvelle relation
            </Title>
            <Text type="secondary">
              Définissez une relation entre deux éléments de configuration
            </Text>
          </div>
        </div>
      </div>

      {/* Form */}
      <Card>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Row gutter={[24, 0]}>
            {/* Source and Target CIs */}
            <Col xs={24}>
              <Title level={4}>Éléments de configuration</Title>

              <Row gutter={[16, 0]}>
                <Col xs={24} md={12}>
                  <Form.Item
                    name="src_ci_id"
                    label="CI Source"
                    rules={[{ required: true, message: 'Veuillez sélectionner un CI source' }]}
                  >
                    <Select
                      placeholder="Rechercher et sélectionner le CI source"
                      showSearch
                      onSearch={setSourceSearch}
                      filterOption={false}
                      loading={sourceCIsLoading}
                      notFoundContent={sourceCIsLoading ? 'Recherche...' : 'Aucun résultat'}
                    >
                      {sourceCIs?.data?.map((ci) => (
                        <Option key={ci.ci_id} value={ci.ci_id}>
                          <div>
                            <Text strong>{ci.name}</Text>
                            <br />
                            <Text type="secondary" className="text-sm">
                              {ci.class_name} • {ci.status}
                            </Text>
                          </div>
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                  <Form.Item
                    name="dst_ci_id"
                    label="CI Cible"
                    rules={[{ required: true, message: 'Veuillez sélectionner un CI cible' }]}
                  >
                    <Select
                      placeholder="Rechercher et sélectionner le CI cible"
                      showSearch
                      onSearch={setTargetSearch}
                      filterOption={false}
                      loading={targetCIsLoading}
                      notFoundContent={targetCIsLoading ? 'Recherche...' : 'Aucun résultat'}
                    >
                      {targetCIs?.data?.map((ci) => (
                        <Option key={ci.ci_id} value={ci.ci_id}>
                          <div>
                            <Text strong>{ci.name}</Text>
                            <br />
                            <Text type="secondary" className="text-sm">
                              {ci.class_name} • {ci.status}
                            </Text>
                          </div>
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            </Col>
          </Row>

          <Divider />

          <Row gutter={[24, 0]}>
            {/* Relation Details */}
            <Col xs={24} lg={12}>
              <Title level={4}>Détails de la relation</Title>

              <Form.Item
                name="rel_type_id"
                label="Type de relation"
                rules={[{ required: true, message: 'Veuillez sélectionner un type de relation' }]}
              >
                <Select
                  placeholder="Sélectionner un type de relation"
                  loading={relationTypesLoading}
                  showSearch
                  optionFilterProp="children"
                >
                  {relationTypes?.map((type) => (
                    <Option key={type.rel_type_id} value={type.rel_type_id}>
                      <div>
                        <Text strong>{type.name}</Text>
                        {type.description && (
                          <div>
                            <Text type="secondary" className="text-sm">
                              {type.description}
                            </Text>
                          </div>
                        )}
                      </div>
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="status" label="Statut" initialValue="active">
                <Select placeholder="Sélectionner un statut">
                  <Option value="active">Actif</Option>
                  <Option value="inactive">Inactif</Option>
                  <Option value="pending">En attente</Option>
                </Select>
              </Form.Item>

              <Form.Item
                name="confidence"
                label="Niveau de confiance"
                tooltip="Niveau de confiance dans cette relation (0.0 à 1.0)"
                initialValue={1.0}
              >
                <Select placeholder="Sélectionner un niveau">
                  <Option value={1.0}>Élevé (1.0)</Option>
                  <Option value={0.8}>Moyen-élevé (0.8)</Option>
                  <Option value={0.6}>Moyen (0.6)</Option>
                  <Option value={0.4}>Moyen-faible (0.4)</Option>
                  <Option value={0.2}>Faible (0.2)</Option>
                </Select>
              </Form.Item>
            </Col>

            {/* Additional Information */}
            <Col xs={24} lg={12}>
              <Title level={4}>Informations supplémentaires</Title>

              <Alert
                message="Conseil"
                description="Les relations permettent de modéliser les dépendances et les interactions entre les éléments de configuration."
                type="info"
                showIcon
                className="mb-4"
              />

              <Form.Item
                name="attributes"
                label="Attributs JSON (optionnel)"
                tooltip="Attributs supplémentaires au format JSON"
              >
                <TextArea rows={4} placeholder='{"priority": "high", "impact": "critical"}' />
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
                  loading={createRelation.isPending}
                >
                  Créer la relation
                </Button>
                <Button onClick={() => navigate('/relations')}>Annuler</Button>
              </Space>
            </Col>
          </Row>
        </Form>
      </Card>
    </div>
  )
}
