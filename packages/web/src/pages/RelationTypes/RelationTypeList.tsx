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
  Badge,
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  EyeOutlined,
  BranchesOutlined,
  ForkOutlined,
  ShareAltOutlined,
  ArrowRightOutlined,
  SwapOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useRelationTypes, useDeleteRelationType } from '@/hooks/useRelationTypes'
import { useClasses } from '@/hooks/useClasses'
import { Loading } from '@/components/Loading/Loading'
import { RelationTypeDetail } from '@/components/RelationTypes/RelationTypeDetail'
import type { CIRelationType } from '@/services/relationType.service'
import type { ColumnsType } from 'antd/es/table'

const { Search } = Input
const { Title, Text } = Typography

export const RelationTypeList: React.FC = () => {
  const navigate = useNavigate()
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRelationType, setSelectedRelationType] = useState<string | null>(null)
  const [detailVisible, setDetailVisible] = useState(false)

  const { data: relationTypes = [], isLoading, error } = useRelationTypes()
  const { data: classes = [] } = useClasses()
  const deleteRelationTypeMutation = useDeleteRelationType()

  const handleDelete = async (relationTypeId: string) => {
    try {
      await deleteRelationTypeMutation.mutateAsync(relationTypeId)
    } catch (error) {
      console.error('Erreur lors de la suppression:', error)
    }
  }

  const showDetail = (relationTypeId: string) => {
    setSelectedRelationType(relationTypeId)
    setDetailVisible(true)
  }

  const hideDetail = () => {
    setDetailVisible(false)
    setSelectedRelationType(null)
  }

  const handleEdit = (relationType: CIRelationType) => {
    hideDetail()
    navigate(`/relation-types/${relationType.rel_type_id}/edit`)
  }

  const getClassName = (classId: string | null | undefined) => {
    if (!classId) return null
    const cls = classes.find((c) => c.class_id === classId)
    return cls ? cls.name : `Classe #${classId}`
  }

  const getCardinalityIcon = (cardinality?: string) => {
    switch (cardinality) {
      case '1:1':
        return <BranchesOutlined />
      case '1:N':
        return <ForkOutlined />
      case 'N:M':
        return <ShareAltOutlined />
      default:
        return null
    }
  }

  const getCardinalityColor = (cardinality?: string) => {
    switch (cardinality) {
      case '1:1':
        return 'blue'
      case '1:N':
        return 'green'
      case 'N:M':
        return 'orange'
      default:
        return 'default'
    }
  }

  const filteredRelationTypes = relationTypes.filter(
    (rt) =>
      rt.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (rt.description && rt.description.toLowerCase().includes(searchTerm.toLowerCase()))
  )

  const columns: ColumnsType<CIRelationType> = [
    {
      title: 'Nom',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: 'Cardinalité',
      dataIndex: 'cardinality',
      key: 'cardinality',
      width: 150,
      filters: [
        { text: 'Un à Un (1:1)', value: '1:1' },
        { text: 'Un à Plusieurs (1:N)', value: '1:N' },
        { text: 'Plusieurs à Plusieurs (N:M)', value: 'N:M' },
      ],
      onFilter: (value, record) => record.cardinality === value,
      render: (cardinality?: string) => {
        if (!cardinality) return <Text type="secondary">Non définie</Text>
        return (
          <Tag icon={getCardinalityIcon(cardinality)} color={getCardinalityColor(cardinality)}>
            {cardinality}
          </Tag>
        )
      },
    },
    {
      title: 'Directionnel',
      dataIndex: 'is_directional',
      key: 'is_directional',
      width: 120,
      filters: [
        { text: 'Directionnel', value: true },
        { text: 'Bidirectionnel', value: false },
      ],
      onFilter: (value, record) => record.is_directional === value,
      render: (isDirectional: boolean) => (
        <Badge
          status={isDirectional ? 'processing' : 'success'}
          text={
            <Space size={4}>
              {isDirectional ? <ArrowRightOutlined /> : <SwapOutlined />}
              {isDirectional ? 'Oui' : 'Non'}
            </Space>
          }
        />
      ),
    },
    {
      title: 'Classe source',
      dataIndex: 'src_class_id',
      key: 'src_class_id',
      render: (srcClassId: string | null) => {
        const className = getClassName(srcClassId)
        return className ? (
          <Tag color="cyan">{className}</Tag>
        ) : (
          <Text type="secondary">Toutes</Text>
        )
      },
    },
    {
      title: 'Classe destination',
      dataIndex: 'dst_class_id',
      key: 'dst_class_id',
      render: (dstClassId: string | null) => {
        const className = getClassName(dstClassId)
        return className ? (
          <Tag color="purple">{className}</Tag>
        ) : (
          <Text type="secondary">Toutes</Text>
        )
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, record: CIRelationType) => (
        <Space size="small">
          <Tooltip title="Voir détails">
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => showDetail(record.rel_type_id)}
              size="small"
            />
          </Tooltip>
          <Tooltip title="Modifier">
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => navigate(`/relation-types/${record.rel_type_id}/edit`)}
              size="small"
            />
          </Tooltip>
          <Popconfirm
            title="Supprimer ce type de relation"
            description={`Êtes-vous sûr de vouloir supprimer le type "${record.name}" ?`}
            onConfirm={() => handleDelete(record.rel_type_id)}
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
                loading={deleteRelationTypeMutation.isPending}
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
          <Text type="danger">Erreur lors du chargement des types de relations</Text>
        </div>
      </Card>
    )
  }

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Col>
          <Title level={2} style={{ margin: 0 }}>
            Types de Relations
          </Title>
          <Text type="secondary">Gestion des types de relations entre les CI</Text>
        </Col>
        <Col>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/relation-types/create')}
          >
            Nouveau type
          </Button>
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
          dataSource={filteredRelationTypes}
          rowKey="rel_type_id"
          pagination={{
            total: filteredRelationTypes.length,
            pageSize: 20,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} de ${total} types`,
          }}
          locale={{
            emptyText: searchTerm
              ? `Aucun type trouvé pour "${searchTerm}"`
              : 'Aucun type de relation disponible',
          }}
        />
      </Card>

      <RelationTypeDetail
        relationTypeId={selectedRelationType}
        visible={detailVisible}
        onClose={hideDetail}
        onEdit={handleEdit}
      />
    </div>
  )
}
