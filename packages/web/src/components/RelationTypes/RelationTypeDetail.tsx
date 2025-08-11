import React from 'react'
import { Modal, Descriptions, Tag, Badge, Spin, Empty, List, Typography, Space } from 'antd'
import {
  ArrowRightOutlined,
  SwapOutlined,
} from '@ant-design/icons'
import { useRelationType, useRelationTypeUsage } from '@/hooks/useRelationTypes'
import { useClasses } from '@/hooks/useClasses'
import type { CIRelationType } from '@/services/relationType.service'

const { Text, Link } = Typography

interface RelationTypeDetailProps {
  relationTypeId: string | null
  visible: boolean
  onClose: () => void
  onEdit?: (relationType: CIRelationType) => void
}

export const RelationTypeDetail: React.FC<RelationTypeDetailProps> = ({
  relationTypeId,
  visible,
  onClose,
  onEdit,
}) => {
  const { data: relationType, isLoading } = useRelationType(relationTypeId || undefined)
  const { data: usage, isLoading: usageLoading } = useRelationTypeUsage(relationTypeId || undefined)
  const { data: classes = [] } = useClasses()

  const getClassName = (classId: string | null | undefined) => {
    if (!classId) return 'Toutes les classes'
    const cls = classes.find((c) => c.class_id === classId)
    return cls ? cls.name : `Classe #${classId}`
  }

  const getCardinalityLabel = (cardinality?: string) => {
    switch (cardinality) {
      case '1:1':
        return 'Un à Un'
      case '1:N':
        return 'Un à Plusieurs'
      case 'N:M':
        return 'Plusieurs à Plusieurs'
      default:
        return 'Non définie'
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

  return (
    <Modal
      title="Détails du type de relation"
      open={visible}
      onCancel={onClose}
      footer={null}
      width={700}
    >
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '20px' }}>
          <Spin size="large" />
        </div>
      ) : relationType ? (
        <>
          <Descriptions bordered column={1} style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Nom">
              <Text strong>{relationType.name}</Text>
            </Descriptions.Item>
            
            <Descriptions.Item label="Description">
              {relationType.description || <Text type="secondary">Aucune description</Text>}
            </Descriptions.Item>

            <Descriptions.Item label="Cardinalité">
              <Tag color={getCardinalityColor(relationType.cardinality)}>
                {getCardinalityLabel(relationType.cardinality)}
                {relationType.cardinality && ` (${relationType.cardinality})`}
              </Tag>
            </Descriptions.Item>

            <Descriptions.Item label="Type de relation">
              {relationType.is_directional ? (
                <Badge
                  status="processing"
                  text={
                    <Space>
                      <ArrowRightOutlined />
                      Directionnelle
                    </Space>
                  }
                />
              ) : (
                <Badge
                  status="success"
                  text={
                    <Space>
                      <SwapOutlined />
                      Bidirectionnelle
                    </Space>
                  }
                />
              )}
            </Descriptions.Item>

            <Descriptions.Item label="Classe source">
              <Tag color={relationType.src_class_id ? 'cyan' : 'default'}>
                {getClassName(relationType.src_class_id)}
              </Tag>
            </Descriptions.Item>

            <Descriptions.Item label="Classe destination">
              <Tag color={relationType.dst_class_id ? 'purple' : 'default'}>
                {getClassName(relationType.dst_class_id)}
              </Tag>
            </Descriptions.Item>
          </Descriptions>

          <div style={{ marginTop: 24 }}>
            <h4>Utilisation</h4>
            {usageLoading ? (
              <Spin />
            ) : usage && usage.count > 0 ? (
              <>
                <Badge count={usage.count} style={{ backgroundColor: '#52c41a' }}>
                  <Text>{usage.count} relation(s) active(s) utilisant ce type</Text>
                </Badge>
                {usage.relations && usage.relations.length > 0 && (
                  <List
                    size="small"
                    style={{ marginTop: 16 }}
                    dataSource={usage.relations.slice(0, 5)}
                    renderItem={(relation) => (
                      <List.Item>
                        <Text>
                          {relation.src_ci_name || `CI #${relation.src_ci_id}`}
                          {' → '}
                          {relation.dst_ci_name || `CI #${relation.dst_ci_id}`}
                        </Text>
                      </List.Item>
                    )}
                  />
                )}
                {usage.count > 5 && (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    ... et {usage.count - 5} autre(s)
                  </Text>
                )}
              </>
            ) : (
              <Empty
                description="Aucune relation n'utilise ce type"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            )}
          </div>

          {onEdit && (
            <div style={{ marginTop: 24, textAlign: 'right' }}>
              <Link onClick={() => onEdit(relationType)}>Modifier ce type de relation</Link>
            </div>
          )}
        </>
      ) : (
        <Empty description="Type de relation non trouvé" />
      )}
    </Modal>
  )
}