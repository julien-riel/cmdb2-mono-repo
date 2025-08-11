import React, { useEffect } from 'react'
import { Card, Form, Input, Select, Switch, Button, Space, Typography, Row, Col, Alert } from 'antd'
import { ArrowLeftOutlined, SaveOutlined } from '@ant-design/icons'
import { useParams, useNavigate } from 'react-router-dom'
import { useClasses, useClass, useCreateClass, useUpdateClass } from '../../hooks/useClasses'
import { Loading } from '../../components/Loading/Loading'

const { Title } = Typography
const { TextArea } = Input
const { Option } = Select

export const ClassForm: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const isEditing = !!id

  const { data: classes = [] } = useClasses()
  const { data: classData, isLoading: isLoadingClass } = useClass(id || '', isEditing)
  const createClassMutation = useCreateClass()
  const updateClassMutation = useUpdateClass()

  const availableParents = classes.filter(
    (cls) =>
      cls.class_id !== id && // Ne peut pas être parent de soi-même
      !isDescendant(cls.class_id, id, classes) // Ne peut pas créer de cycle
  )

  function isDescendant(
    potentialParentId: string,
    childId: string | undefined,
    allClasses: any[]
  ): boolean {
    if (!childId) return false

    const currentClass = allClasses.find((c) => c.class_id === childId)
    if (!currentClass?.parent_class_id) return false

    if (currentClass.parent_class_id === potentialParentId) return true

    return isDescendant(potentialParentId, currentClass.parent_class_id, allClasses)
  }

  useEffect(() => {
    if (isEditing && classData) {
      form.setFieldsValue({
        name: classData.name,
        description: classData.description,
        is_abstract: classData.is_abstract,
        parent_class_id: classData.parent_class_id,
      })
    }
  }, [isEditing, classData, form])

  const handleSubmit = (values: any) => {
    const data = {
      ...values,
      parent_class_id: values.parent_class_id || null,
    }

    if (isEditing) {
      updateClassMutation.mutate(
        { id: id!, data },
        {
          onSuccess: () => {
            navigate(`/classes/${id}`)
          },
        }
      )
    } else {
      createClassMutation.mutate(data, {
        onSuccess: (newClass) => {
          navigate(`/classes/${newClass.class_id}`)
        },
      })
    }
  }

  if (isEditing && isLoadingClass) return <Loading />

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Col>
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/classes')}>
              Retour
            </Button>
            <Title level={2} style={{ margin: 0 }}>
              {isEditing ? 'Modifier la classe' : 'Nouvelle classe'}
            </Title>
          </Space>
        </Col>
      </Row>

      <Row justify="center">
        <Col xs={24} sm={20} md={16} lg={12} xl={10}>
          <Card>
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              initialValues={{
                is_abstract: false,
              }}
            >
              <Form.Item
                name="name"
                label="Nom de la classe"
                rules={[
                  { required: true, message: 'Le nom est requis' },
                  {
                    pattern: /^[a-zA-Z][a-zA-Z0-9_]*$/,
                    message:
                      'Le nom doit commencer par une lettre et contenir uniquement des lettres, chiffres et _',
                  },
                ]}
              >
                <Input placeholder="Ex: Server, Application, Database" size="large" />
              </Form.Item>

              <Form.Item name="description" label="Description">
                <TextArea rows={3} placeholder="Description de la classe..." size="large" />
              </Form.Item>

              <Form.Item
                name="parent_class_id"
                label="Classe parente"
                help="Sélectionnez une classe parente pour l'héritage (optionnel)"
              >
                <Select
                  placeholder="Sélectionner une classe parente"
                  allowClear
                  size="large"
                  showSearch
                  optionFilterProp="children"
                  filterOption={(input, option) =>
                    option?.children
                      ? String(option.children).toLowerCase().includes(input.toLowerCase())
                      : false
                  }
                >
                  {availableParents.map((cls) => (
                    <Option key={cls.class_id} value={cls.class_id}>
                      {cls.name} {cls.is_abstract && '(Abstraite)'}
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="is_abstract" label="Type de classe" valuePropName="checked">
                <Switch checkedChildren="Abstraite" unCheckedChildren="Concrète" size="default" />
              </Form.Item>

              <Alert
                message="Information"
                description="Les classes abstraites ne peuvent pas avoir d'instances de CI directes, mais servent de modèles pour d'autres classes."
                type="info"
                showIcon
                style={{ marginBottom: 24 }}
              />

              <Form.Item style={{ marginBottom: 0 }}>
                <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                  <Button onClick={() => navigate('/classes')}>Annuler</Button>
                  <Button
                    type="primary"
                    htmlType="submit"
                    icon={<SaveOutlined />}
                    loading={createClassMutation.isPending || updateClassMutation.isPending}
                    size="large"
                  >
                    {isEditing ? 'Mettre à jour' : 'Créer la classe'}
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  )
}
