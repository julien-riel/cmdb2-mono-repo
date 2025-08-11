import { useState } from 'react'
import { Button, Typography, Space, Select, Input } from 'antd'
import { PlusOutlined, PartitionOutlined } from '@ant-design/icons'
// import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { RelationTable, RelationGraph, CreateRelationModal } from '@/components/Relations'
import { useCIs } from '@/hooks/useCIs'

const { Title, Text } = Typography
const { Option } = Select

export const RelationList = () => {
  const { hasPermission } = useAuthStore()
  // const navigate = useNavigate() // Removed unused variable

  // Tabs state
  const [activeTab, setActiveTab] = useState<'table' | 'graph'>('table')

  // Graph CI selection
  const [ciSearch, setCiSearch] = useState('')
  const [selectedCiId, setSelectedCiId] = useState<string | undefined>()
  const { data: ciOptions, isLoading: ciLoading } = useCIs({
    search: ciSearch.length > 2 ? ciSearch : undefined,
    limit: 50,
  })

  // Create modal state (lazy import within Relations components index)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const openCreate = () => setIsCreateOpen(true)
  const closeCreate = () => setIsCreateOpen(false)

  // Create modal component

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <Title level={2}>
          <PartitionOutlined className="mr-2" />
          Gestion des Relations
        </Title>
        <Space>
          {hasPermission('relation:create') && (
            <Button type="primary" icon={<PlusOutlined />} size="large" onClick={openCreate}>
              Nouvelle Relation
            </Button>
          )}
        </Space>
      </div>

      {/* Pseudo Tabs compatible with E2E selectors */}
      <div className="ant-tabs">
        <div className="ant-tabs-nav">
          <div className="ant-tabs-nav-wrap">
            <div className="ant-tabs-nav-list">
              <div
                data-node-key="table"
                className={`ant-tabs-tab ${activeTab === 'table' ? 'ant-tabs-tab-active' : ''}`}
                onClick={() => setActiveTab('table')}
              >
                <div className="ant-tabs-tab-btn">Table</div>
              </div>
              <div
                data-node-key="graph"
                className={`ant-tabs-tab ${activeTab === 'graph' ? 'ant-tabs-tab-active' : ''}`}
                onClick={() => setActiveTab('graph')}
              >
                <div className="ant-tabs-tab-btn">Graphe</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      {activeTab === 'table' ? (
        <RelationTable />
      ) : (
        <div className="space-y-6">
          {/* Graph controls */}
          <div>
            <Text strong>CI à analyser:</Text>
            <div className="mt-2 max-w-xl space-y-2">
              <Input
                placeholder="Rechercher un CI..."
                value={ciSearch}
                onChange={(e) => setCiSearch(e.target.value)}
              />
              <Select
                showSearch
                placeholder="Sélectionner un CI"
                onSearch={setCiSearch}
                filterOption={false}
                loading={ciLoading}
                onChange={(val: string) => setSelectedCiId(val)}
                allowClear
                value={selectedCiId}
                style={{ width: '100%' }}
              >
                {ciOptions?.data?.map((ci: any) => (
                  <Option key={ci.ci_id} value={ci.ci_id}>
                    {ci.name} {ci.class_name ? `(${ci.class_name})` : ''}
                  </Option>
                ))}
              </Select>
            </div>
          </div>

          {!selectedCiId ? (
            <Text type="secondary">Sélectionnez un CI dans le sélecteur ci-dessus</Text>
          ) : (
            <RelationGraph ciId={selectedCiId} />
          )}
        </div>
      )}

      {/* Create Relation Modal */}
      {isCreateOpen && (
        <CreateRelationModal visible={isCreateOpen} onClose={closeCreate} />
      )}
    </div>
  )
}
