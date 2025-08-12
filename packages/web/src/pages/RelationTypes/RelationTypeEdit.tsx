import React from 'react'
import { Card, Typography, Breadcrumb, Spin, Alert } from 'antd'
import { useNavigate, useParams } from 'react-router-dom'
import { HomeOutlined, BranchesOutlined } from '@ant-design/icons'
import { RelationTypeForm } from '@/components/RelationTypes/RelationTypeForm'
import { useRelationType, useUpdateRelationType } from '@/hooks/useRelationTypes'
import type { RelationTypeCreateRequest } from '@/services/relationType.service'

const { Title } = Typography

export const RelationTypeEdit: React.FC = () => {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { data: relationType, isLoading, error } = useRelationType(id)
  const updateMutation = useUpdateRelationType()

  const handleSubmit = async (values: RelationTypeCreateRequest) => {
    if (!id) return
    await updateMutation.mutateAsync({ id, data: values })
    // Navigate after mutation completes successfully
    navigate('/relation-types')
  }

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px 0' }}>
        <Spin size="large" tip="Chargement du type de relation..." />
      </div>
    )
  }

  if (error || !relationType) {
    return (
      <Alert
        message="Erreur"
        description="Impossible de charger le type de relation"
        type="error"
        showIcon
      />
    )
  }

  return (
    <div>
      <Breadcrumb
        style={{ marginBottom: 16 }}
        items={[
          {
            title: (
              <a onClick={() => navigate('/dashboard')}>
                <HomeOutlined /> Dashboard
              </a>
            ),
          },
          {
            title: (
              <a onClick={() => navigate('/relation-types')}>
                <BranchesOutlined /> Types de Relations
              </a>
            ),
          },
          {
            title: `Modifier ${relationType.name}`,
          },
        ]}
      />

      <Title level={2}>Modifier le type de relation</Title>

      <Card>
        <RelationTypeForm
          initialValues={relationType}
          onSubmit={handleSubmit}
          loading={updateMutation.isPending}
        />
      </Card>
    </div>
  )
}
