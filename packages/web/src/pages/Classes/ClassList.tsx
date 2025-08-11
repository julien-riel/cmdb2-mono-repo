import React, { useState } from 'react'
import {
  Card,
  Table,
  Button,
  Space,
  Tag,
  Popconfirm,
  Input,
  Tooltip,
  Typography,
  Row,
  Col,
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  NodeIndexOutlined,
  FileOutlined,
  BranchesOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useClasses, useDeleteClass } from '../../hooks/useClasses'
import { Loading } from '../../components/Loading/Loading'
import type { CIClass } from '../../services/class.service'
import type { ColumnsType } from 'antd/es/table'

const { Search } = Input
const { Title, Text } = Typography

export const ClassList: React.FC = () => {
  const navigate = useNavigate()
  const [searchTerm, setSearchTerm] = useState('')

  const { data: classes = [], isLoading, error } = useClasses()
  const deleteClassMutation = useDeleteClass()

  const handleDelete = (classId: string) => {
    deleteClassMutation.mutate(classId)
  }

  const filteredClasses = classes.filter(
    (cls) =>
      cls.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (cls.description && cls.description.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const columns: ColumnsType<CIClass> = [
    {
      title: 'Nom',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name: string, record: CIClass) => (
        <Space>
          {record.is_abstract ? (
            <FileOutlined style={{ color: '#faad14' }} />
          ) : (
            <NodeIndexOutlined style={{ color: '#52c41a' }} />
          )}
          <Text strong>{name}</Text>
        </Space>
      ),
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
      title: 'Type',
      dataIndex: 'is_abstract',
      key: 'is_abstract',
      filters: [
        { text: 'Abstraite', value: true },
        { text: 'Concrète', value: false },
      ],
      onFilter: (value, record) => record.is_abstract === value,
      render: (isAbstract: boolean) => (
        <Tag color={isAbstract ? 'orange' : 'green'}>{isAbstract ? 'Abstraite' : 'Concrète'}</Tag>
      ),
    },
    {
      title: 'Classe parente',
      dataIndex: 'parent_class_id',
      key: 'parent_class_id',
      render: (parentId: string | null) => {
        if (!parentId) return <Text type="secondary">Racine</Text>

        const parentClass = classes.find((c) => c.class_id === parentId)
        return parentClass ? (
          <Button type="link" size="small" onClick={() => navigate(`/classes/${parentId}`)}>
            {parentClass.name}
          </Button>
        ) : (
          <Text type="secondary">Classe #{parentId}</Text>
        )
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, record: CIClass) => (
        <Space size="small">
          <Tooltip title="Voir détails">
            <Button
              type="text"
              icon={<BranchesOutlined />}
              onClick={() => navigate(`/classes/${record.class_id}`)}
              size="small"
            />
          </Tooltip>
          <Tooltip title="Modifier">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => navigate(`/classes/${record.class_id}/edit`)}
              size="small"
            />
          </Tooltip>
          <Popconfirm
            title="Supprimer cette classe"
            description={`Êtes-vous sûr de vouloir supprimer la classe "${record.name}" ?`}
            onConfirm={() => handleDelete(record.class_id)}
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
                loading={deleteClassMutation.isPending}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  if (isLoading) return <Loading />

  if (error) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '50px 0' }}>
          <Text type="danger">Erreur lors du chargement des classes</Text>
        </div>
      </Card>
    )
  }

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Col>
          <Title level={2} style={{ margin: 0 }}>
            Classes de CI
          </Title>
          <Text type="secondary">Gestion des classes d'éléments de configuration</Text>
        </Col>
        <Col>
          <Space>
            <Button icon={<BranchesOutlined />} onClick={() => navigate('/classes/hierarchy')}>
              Vue hiérarchie
            </Button>
            <Button icon={<NodeIndexOutlined />} onClick={() => navigate('/classes/designer')}>
              Designer
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/classes/create')}
            >
              Nouvelle classe
            </Button>
          </Space>
        </Col>
      </Row>

      <Card>
        <div style={{ marginBottom: 16 }}>
          <Search
            placeholder="Rechercher par nom ou description..."
            allowClear
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: 300 }}
            prefix={<SearchOutlined />}
          />
        </div>

        <Table
          columns={columns}
          dataSource={filteredClasses}
          rowKey="class_id"
          pagination={{
            total: filteredClasses.length,
            pageSize: 20,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} de ${total} classes`,
          }}
          locale={{
            emptyText: searchTerm
              ? `Aucune classe trouvée pour "${searchTerm}"`
              : 'Aucune classe disponible',
          }}
        />
      </Card>
    </div>
  )
}
