import React, { useState } from 'react'
import {
  Card,
  Descriptions,
  Tabs,
  Table,
  Button,
  Space,
  Tag,
  Typography,
  Row,
  Col,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Popconfirm,
  Alert,
  Tooltip,
} from 'antd'
import {
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  FileOutlined,
  NodeIndexOutlined,
  SettingOutlined,
} from '@ant-design/icons'
import { useParams, useNavigate } from 'react-router-dom'
import {
  useClass,
  useClassAttributes,
  useCreateAttr,
  useUpdateAttr,
  useDeleteAttr,
} from '../../hooks/useClasses'
import { Loading } from '../../components/Loading/Loading'
import type { CIAttributeDefinition, AttributeDataType } from '../../services/class.service'
import type { ColumnsType } from 'antd/es/table'

const { Title, Text } = Typography
const { Option } = Select
const { TextArea } = Input

const DATA_TYPE_OPTIONS: { label: string; value: AttributeDataType }[] = [
  { label: 'Texte court', value: 'string' },
  { label: 'Texte long', value: 'text' },
  { label: 'Entier', value: 'int' },
  { label: 'Numérique', value: 'numeric' },
  { label: 'Booléen', value: 'bool' },
  { label: 'Date', value: 'date' },
  { label: 'Horodatage', value: 'timestamp' },
  { label: 'JSON', value: 'json' },
  { label: 'Référence', value: 'ref' },
  { label: 'Adresse IP', value: 'inet' },
  { label: 'Réseau CIDR', value: 'cidr' },
]

export const ClassDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [isAttrModalOpen, setIsAttrModalOpen] = useState(false)
  const [editingAttr, setEditingAttr] = useState<CIAttributeDefinition | null>(null)
  const [form] = Form.useForm()

  const { data: classData, isLoading: isLoadingClass, error: classError } = useClass(id!)
  const { data: attributes = [], isLoading: isLoadingAttrs } = useClassAttributes(id!)
  const createAttrMutation = useCreateAttr()
  const updateAttrMutation = useUpdateAttr()
  const deleteAttrMutation = useDeleteAttr()

  const handleCreateAttr = () => {
    setEditingAttr(null)
    form.resetFields()
    setIsAttrModalOpen(true)
  }

  const handleEditAttr = (attr: CIAttributeDefinition) => {
    setEditingAttr(attr)
    form.setFieldsValue({
      name: attr.name,
      data_type: attr.data_type,
      is_required: attr.is_required,
      is_multi: attr.is_multi,
      allowed_values: attr.allowed_values?.join('\n') || '',
      units: attr.units,
      description: attr.description,
    })
    setIsAttrModalOpen(true)
  }

  const handleDeleteAttr = (attrId: string) => {
    deleteAttrMutation.mutate({ attrId, classId: id! })
  }

  const handleModalOk = () => {
    form.validateFields().then((values) => {
      const attrData = {
        ...values,
        allowed_values: values.allowed_values
          ? values.allowed_values.split('\n').filter((v: string) => v.trim())
          : null,
      }

      if (editingAttr) {
        updateAttrMutation.mutate({
          attrId: editingAttr.attr_id,
          data: attrData,
          classId: id!,
        })
      } else {
        createAttrMutation.mutate({
          classId: id!,
          data: attrData,
        })
      }
      setIsAttrModalOpen(false)
    })
  }

  const attributeColumns: ColumnsType<CIAttributeDefinition> = [
    {
      title: 'Nom',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name: string, record) => (
        <Space>
          <Text strong>{name}</Text>
          {record.is_required && <Tag color="red">Requis</Tag>}
          {record.is_multi && <Tag color="blue">Multi</Tag>}
        </Space>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'data_type',
      key: 'data_type',
      filters: DATA_TYPE_OPTIONS.map((opt) => ({ text: opt.label, value: opt.value })),
      onFilter: (value, record) => record.data_type === value,
      render: (dataType: AttributeDataType) => {
        const option = DATA_TYPE_OPTIONS.find((opt) => opt.value === dataType)
        return <Tag>{option?.label || dataType}</Tag>
      },
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (description: string | null) => (
        <Text type="secondary">{description || 'Aucune description'}</Text>
      ),
    },
    {
      title: 'Unité',
      dataIndex: 'units',
      key: 'units',
      render: (units: string | null) => units || <Text type="secondary">-</Text>,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Modifier">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => handleEditAttr(record)}
              size="small"
            />
          </Tooltip>
          <Popconfirm
            title="Supprimer cet attribut"
            description={`Êtes-vous sûr de vouloir supprimer l'attribut "${record.name}" ?`}
            onConfirm={() => handleDeleteAttr(record.attr_id)}
            okText="Supprimer"
            cancelText="Annuler"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Supprimer">
              <Button
                type="text"
                icon={<DeleteOutlined />}
                danger
                size="small"
                loading={deleteAttrMutation.isPending}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  if (isLoadingClass) return <Loading />

  if (classError || !classData) {
    return (
      <Card>
        <Alert
          message="Erreur"
          description="Impossible de charger les détails de la classe"
          type="error"
          showIcon
        />
      </Card>
    )
  }

  const tabItems = [
    {
      key: 'overview',
      label: "Vue d'ensemble",
      children: (
        <Card>
          <Descriptions bordered column={2}>
            <Descriptions.Item label="ID" span={1}>
              {classData.class_id}
            </Descriptions.Item>
            <Descriptions.Item label="Type" span={1}>
              <Space>
                {classData.is_abstract ? (
                  <>
                    <FileOutlined style={{ color: '#faad14' }} />
                    <Tag color="orange">Abstraite</Tag>
                  </>
                ) : (
                  <>
                    <NodeIndexOutlined style={{ color: '#52c41a' }} />
                    <Tag color="green">Concrète</Tag>
                  </>
                )}
              </Space>
            </Descriptions.Item>
            <Descriptions.Item label="Nom" span={2}>
              <Text strong>{classData.name}</Text>
            </Descriptions.Item>
            <Descriptions.Item label="Description" span={2}>
              {classData.description || <Text type="secondary">Aucune description</Text>}
            </Descriptions.Item>
            <Descriptions.Item label="Classe parente" span={2}>
              {classData.parent_class_id ? (
                <Button
                  type="link"
                  onClick={() => navigate(`/classes/${classData.parent_class_id}`)}
                >
                  Classe #{classData.parent_class_id}
                </Button>
              ) : (
                <Text type="secondary">Classe racine</Text>
              )}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      ),
    },
    {
      key: 'attributes',
      label: (
        <Space>
          <SettingOutlined />
          Attributs ({attributes.length})
        </Space>
      ),
      children: (
        <Card>
          <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
            <Col>
              <Title level={4} style={{ margin: 0 }}>
                Attributs de la classe
              </Title>
            </Col>
            <Col>
              <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateAttr}>
                Nouvel attribut
              </Button>
            </Col>
          </Row>

          <Table
            columns={attributeColumns}
            dataSource={attributes}
            rowKey="attr_id"
            loading={isLoadingAttrs}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: (total) => `${total} attributs`,
            }}
            locale={{
              emptyText: 'Aucun attribut défini pour cette classe',
            }}
          />
        </Card>
      ),
    },
  ]

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Col>
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/classes')}>
              Retour
            </Button>
            <Title level={2} style={{ margin: 0 }}>
              {classData.name}
            </Title>
          </Space>
        </Col>
        <Col>
          <Space>
            <Button icon={<EditOutlined />} onClick={() => navigate(`/classes/${id}/edit`)}>
              Modifier
            </Button>
          </Space>
        </Col>
      </Row>

      <Tabs defaultActiveKey="overview" items={tabItems} />

      <Modal
        title={editingAttr ? "Modifier l'attribut" : 'Nouvel attribut'}
        open={isAttrModalOpen}
        onOk={handleModalOk}
        onCancel={() => setIsAttrModalOpen(false)}
        confirmLoading={createAttrMutation.isPending || updateAttrMutation.isPending}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Nom de l'attribut"
            rules={[{ required: true, message: 'Le nom est requis' }]}
          >
            <Input placeholder="Nom de l'attribut" />
          </Form.Item>

          <Form.Item
            name="data_type"
            label="Type de données"
            rules={[{ required: true, message: 'Le type est requis' }]}
          >
            <Select placeholder="Sélectionner un type">
              {DATA_TYPE_OPTIONS.map((option) => (
                <Option key={option.value} value={option.value}>
                  {option.label}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="is_required" label="Obligatoire" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_multi" label="Multi-valeurs" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="units" label="Unité de mesure">
            <Input placeholder="Ex: MB, secondes, %" />
          </Form.Item>

          <Form.Item
            name="allowed_values"
            label="Valeurs autorisées"
            help="Une valeur par ligne (optionnel)"
          >
            <TextArea
              rows={4}
              placeholder="Valeur 1&#10;Valeur 2&#10;Valeur 3"
            />
          </Form.Item>

          <Form.Item name="description" label="Description">
            <TextArea rows={3} placeholder="Description de l'attribut" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
