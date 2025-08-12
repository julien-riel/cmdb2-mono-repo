import { useState } from 'react'
import { Modal, Form, Select, Button, Space, Typography, Slider, App } from 'antd'
import type { components } from '@/types/api'
import { useRelationTypes, useCreateRelation } from '@/hooks/useRelations'
import { useCIs } from '@/hooks/useCIs'

const { Title } = Typography
const { Option } = Select

type CIRelationCreateRequest = components['schemas']['CIRelationCreateRequest']

interface CreateRelationModalProps {
  visible: boolean
  onClose: () => void
}

export const CreateRelationModal = ({ visible, onClose }: CreateRelationModalProps) => {
  const [form] = Form.useForm()
  const { message } = App.useApp()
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
      const payload: CIRelationCreateRequest = {
        rel_type_id: values.rel_type_id,
        src_ci_id: values.src_ci_id,
        dst_ci_id: values.dst_ci_id,
        status: values.status || 'active',
        confidence: values.confidence ?? 1.0,
      }
      await createRelation.mutateAsync(payload)
      message.success('Relation créée avec succès')
      form.resetFields()
      onClose()
    } catch (_e) {
      // errors surfaced via API or message in hooks
    }
  }

  return (
    <Modal
      open={visible}
      onCancel={onClose}
      title={<span>Créer une Relation</span>}
      footer={null}
      destroyOnHidden
      width={720}
    >
      {/* Keep this heading for E2E that looks for this exact text */}
      <Title level={4}>Créer une nouvelle relation</Title>

      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item
          name="rel_type_id"
          label="Type de relation"
          rules={[{ required: true, message: 'Veuillez sélectionner un type de relation' }]}
        >
          <Select
            aria-label="Type de relation"
            placeholder="Sélectionner un type de relation"
            loading={relationTypesLoading}
            showSearch
            optionFilterProp="children"
          >
            {relationTypes?.map((type) => (
              <Option key={type.rel_type_id} value={type.rel_type_id}>
                {type.name}
              </Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          name="src_ci_id"
          label="CI Source"
          rules={[{ required: true, message: 'Veuillez sélectionner un CI source' }]}
        >
          <Select
            aria-label="CI Source"
            placeholder="Rechercher et sélectionner le CI source"
            showSearch
            onSearch={setSourceSearch}
            filterOption={false}
            loading={sourceCIsLoading}
          >
            {sourceCIs?.data?.map((ci) => (
              <Option key={ci.ci_id} value={ci.ci_id}>
                {ci.name}
              </Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          name="dst_ci_id"
          label="CI Destination"
          dependencies={['src_ci_id']}
          rules={[
            { required: true, message: 'Veuillez sélectionner un CI destination' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                const src = getFieldValue('src_ci_id')
                if (value && src && value === src) {
                  return Promise.reject(
                    new Error('Les CI source et destination doivent être différents')
                  )
                }
                return Promise.resolve()
              },
            }),
          ]}
        >
          <Select
            aria-label="CI Destination"
            placeholder="Rechercher et sélectionner le CI destination"
            showSearch
            onSearch={setTargetSearch}
            filterOption={false}
            loading={targetCIsLoading}
          >
            {targetCIs?.data?.map((ci) => (
              <Option key={ci.ci_id} value={ci.ci_id}>
                {ci.name}
              </Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item name="status" label="Statut" initialValue="active">
          <Select aria-label="Statut" placeholder="Sélectionner un statut">
            <Option value="active">Actif</Option>
            <Option value="inactive">Inactif</Option>
            <Option value="pending">En attente</Option>
          </Select>
        </Form.Item>

        <Form.Item name="confidence" label="Niveau de confiance" initialValue={1.0}>
          <Slider min={0} max={1} step={0.1} />
        </Form.Item>

        <Space>
          <Button type="primary" htmlType="submit" loading={createRelation.isPending}>
            Créer la relation
          </Button>
          <Button onClick={onClose}>Annuler</Button>
        </Space>
      </Form>
    </Modal>
  )
}
