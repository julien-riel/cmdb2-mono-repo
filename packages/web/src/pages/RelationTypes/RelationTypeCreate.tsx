import React from 'react'
import { Card, Typography, Breadcrumb } from 'antd'
import { useNavigate } from 'react-router-dom'
import { HomeOutlined, BranchesOutlined } from '@ant-design/icons'
import { RelationTypeForm } from '@/components/RelationTypes/RelationTypeForm'
import { useCreateRelationType } from '@/hooks/useRelationTypes'
import type { RelationTypeCreateRequest } from '@/services/relationType.service'

const { Title } = Typography

export const RelationTypeCreate: React.FC = () => {
  const navigate = useNavigate()
  const createMutation = useCreateRelationType()

  const handleSubmit = async (values: RelationTypeCreateRequest) => {
    await createMutation.mutateAsync(values)
    // Navigate after mutation completes successfully
    navigate('/relation-types')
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
            title: 'Nouveau type',
          },
        ]}
      />

      <Title level={2}>Créer un type de relation</Title>

      <Card>
        <RelationTypeForm
          onSubmit={handleSubmit}
          loading={createMutation.isPending}
        />
      </Card>
    </div>
  )
}