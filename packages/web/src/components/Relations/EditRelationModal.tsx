import { useEffect, useState } from 'react'
import {
  Modal,
  Form,
  Select,
  Input,
  DatePicker,
  Slider,
  Space,
  Alert,
  Typography,
  Divider,
  Descriptions,
  Button,
  Tag,
  App,
} from 'antd'
import { HistoryOutlined, LinkOutlined } from '@ant-design/icons'
import { useUpdateRelation, useRelationHistory } from '@/hooks/useRelations'
import { Link } from 'react-router-dom'
import type { components } from '@/types/api'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'

dayjs.extend(customParseFormat)

const { Option } = Select
const { Title, Text } = Typography
const { TextArea } = Input

type CIRelation = components['schemas']['CIRelation']
type CIRelationUpdateRequest = components['schemas']['CIRelationUpdateRequest']

interface EditRelationModalProps {
  visible: boolean
  relation: CIRelation | null
  onClose: () => void
  onSuccess?: (relation: CIRelation) => void
  onViewHistory?: (relationId: string) => void
}

export const EditRelationModal = ({
  visible,
  relation,
  onClose,
  onSuccess,
  onViewHistory,
}: EditRelationModalProps) => {
  const [form] = Form.useForm()
  const { message } = App.useApp()
  const updateRelation = useUpdateRelation()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [fromStr, setFromStr] = useState<string>('')
  const [toStr, setToStr] = useState<string>('')

  // Load history for display
  const { data: historyData } = useRelationHistory(relation?.rel_id || '', { limit: 5 })

  useEffect(() => {
    if (relation && visible) {
      form.setFieldsValue({
        status: relation.status,
        valid_from: relation.valid_from ? dayjs(relation.valid_from) : null,
        valid_to: relation.valid_to ? dayjs(relation.valid_to) : null,
        confidence: relation.confidence || 1.0,
        // Select in tags mode expects an array
        discovered_by: relation.discovered_by ? [relation.discovered_by] : [],
      })
      setFromStr(relation.valid_from ? dayjs(relation.valid_from).format('DD/MM/YYYY HH:mm') : '')
      setToStr(relation.valid_to ? dayjs(relation.valid_to).format('DD/MM/YYYY HH:mm') : '')
      setSubmitError(null)
    }
  }, [relation, visible, form])

  const parseDate = (val: any) => {
    if (!val) return null
    if (dayjs.isDayjs(val)) return val
    const parsed = dayjs(val, 'DD/MM/YYYY HH:mm', true)
    return parsed.isValid() ? parsed : null
  }

  const validateFrom = (_: any, value: any) => {
    if (submitError) setSubmitError(null)
    const from = parseDate(value)
    const to = parseDate(form.getFieldValue('valid_to'))
    if (from && to && to.isBefore(from)) {
      return Promise.reject(new Error('La date de fin doit être après la date de début'))
    }
    return Promise.resolve()
  }

  const validateTo = (_: any, value: any) => {
    if (submitError) setSubmitError(null)
    const to = parseDate(value)
    const from = parseDate(form.getFieldValue('valid_from'))
    if (from && to && to.isBefore(from)) {
      return Promise.reject(new Error('La date de fin doit être après la date de début'))
    }
    return Promise.resolve()
  }

  const handleOk = async () => {
    // Additional guard to ensure typed strings are validated
    const fromParsed = parseDate(fromStr)
    const toParsed = parseDate(toStr)
    if (fromParsed && toParsed && toParsed.isBefore(fromParsed)) {
      setSubmitError('La date de fin doit être après la date de début')
      return
    }
    form.submit()
  }

  const handleSubmit = async (values: any) => {
    if (!relation) return

    try {
      const payload: CIRelationUpdateRequest = {
        status: values.status,
        valid_from: values.valid_from ? dayjs(values.valid_from).toISOString() : null,
        valid_to: values.valid_to ? dayjs(values.valid_to).toISOString() : null,
        // Convert tags array (maxCount=1) back to single string
        discovered_by: Array.isArray(values.discovered_by)
          ? values.discovered_by[0] || null
          : values.discovered_by || null,
        confidence: values.confidence !== undefined ? values.confidence : null,
      }

      const result = await updateRelation.mutateAsync({
        id: relation.rel_id,
        data: payload,
      })

      onSuccess?.(result)
      message.success('Relation mise à jour avec succès')
      form.resetFields()
      onClose()
    } catch (_error) {
      // Error handling is done by the mutation hook
    }
  }

  if (!relation) return null

  return (
    <Modal
      title={
        <Space direction="vertical" style={{ width: '100%' }}>
          <Title level={4} style={{ margin: 0 }}>
            Modifier la relation #{relation.rel_id}
          </Title>
          <Text type="secondary">Modifiez les propriétés de la relation existante</Text>
        </Space>
      }
      open={visible}
      onCancel={onClose}
      onOk={handleOk}
      confirmLoading={updateRelation.isPending}
      okText="Enregistrer les modifications"
      cancelText="Annuler"
      width={700}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        onFinishFailed={(info) => {
          const msg = info.errorFields?.flatMap((f: any) => f.errors).find(Boolean)
          if (msg) setSubmitError(String(msg))
        }}
        className="mt-4"
      >
        {/* Validation error banner */}
        {submitError && (
          <Alert message={submitError} type="error" showIcon className="mb-4" />
        )}

        {/* Informations en lecture seule */}
        <Alert
          message="Informations de la relation"
          description={
            <Descriptions column={1} size="small" className="mt-2">
              <Descriptions.Item label="Type de relation">
                <Tag color="blue">{relation.rel_type_name || 'Non défini'}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="CI Source">
                <Space>
                  <LinkOutlined />
                  <Link
                    to={`/ci/${relation.src_ci_id}`}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    {relation.src_ci_name || `CI ${relation.src_ci_id}`}
                  </Link>
                  {relation.src_class_name && (
                    <Text type="secondary">({relation.src_class_name})</Text>
                  )}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="CI Destination">
                <Space>
                  <LinkOutlined />
                  <Link
                    to={`/ci/${relation.dst_ci_id}`}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    {relation.dst_ci_name || `CI ${relation.dst_ci_id}`}
                  </Link>
                  {relation.dst_class_name && (
                    <Text type="secondary">({relation.dst_class_name})</Text>
                  )}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Créée le">
                {dayjs(relation.created_at).format('DD/MM/YYYY HH:mm')}
              </Descriptions.Item>
              <Descriptions.Item label="Dernière modification">
                {dayjs(relation.updated_at).format('DD/MM/YYYY HH:mm')}
              </Descriptions.Item>
            </Descriptions>
          }
          type="info"
          showIcon
          className="mb-4"
        />

        {onViewHistory && historyData?.data && historyData.data.length > 0 && (
          <div className="mb-4">
            <Button
              icon={<HistoryOutlined />}
              onClick={() => onViewHistory(relation.rel_id)}
              type="link"
              className="p-0"
            >
              Voir l'historique complet ({historyData.meta?.total || 0} modifications)
            </Button>
          </div>
        )}

        <Divider>Propriétés modifiables</Divider>

        {/* Statut */}
        <Form.Item
          name="status"
          label="Statut"
          rules={[{ required: true, message: 'Veuillez sélectionner un statut' }]}
        >
          <Select>
            <Option value="active">
              <Space>
                <div className="w-2 h-2 bg-green-500 rounded-full" />
                Actif
              </Space>
            </Option>
            <Option value="inactive">
              <Space>
                <div className="w-2 h-2 bg-red-500 rounded-full" />
                Inactif
              </Space>
            </Option>
            <Option value="planned">
              <Space>
                <div className="w-2 h-2 bg-yellow-500 rounded-full" />
                Planifié
              </Space>
            </Option>
          </Select>
        </Form.Item>

        {/* Dates de validité */}
        <div className="grid grid-cols-2 gap-4">
          <Form.Item name="valid_from" label="Valide depuis" rules={[{ validator: validateFrom }]}> 
            <DatePicker
              className="w-full"
              showTime
              format="DD/MM/YYYY HH:mm"
              placeholder="Date de début (optionnel)"
              onChange={(_, ds) => setFromStr(ds as string)}
              onBlur={(e) => setFromStr((e.target as HTMLInputElement).value)}
            />
          </Form.Item>

          <Form.Item name="valid_to" label="Valide jusqu'à" rules={[{ validator: validateTo }]}> 
            <DatePicker
              className="w-full"
              showTime
              format="DD/MM/YYYY HH:mm"
              placeholder="Date de fin (optionnel)"
              onChange={(_, ds) => setToStr(ds as string)}
              onBlur={(e) => setToStr((e.target as HTMLInputElement).value)}
            />
          </Form.Item>
        </div>

        {/* Niveau de confiance */}
        <Form.Item
          name="confidence"
          label={
            <Space>
              Niveau de confiance
              <Text type="secondary">(0 = aucune confiance, 1 = confiance totale)</Text>
            </Space>
          }
        >
          <Slider
            min={0}
            max={1}
            step={0.1}
            marks={{
              0: '0%',
              0.25: '25%',
              0.5: '50%',
              0.75: '75%',
              1: '100%',
            }}
            tooltip={{
              formatter: (value) => (value !== undefined ? `${Math.round(value * 100)}%` : ''),
            }}
          />
        </Form.Item>

        {/* Source de découverte */}
        <Form.Item
          name="discovered_by"
          label="Source de découverte"
          tooltip="Comment cette relation a-t-elle été découverte ou créée ?"
        >
          <Select placeholder="Sélectionnez ou tapez une source" mode="tags" maxCount={1}>
            <Option value="manual">Saisie manuelle</Option>
            <Option value="auto-discovery">Découverte automatique</Option>
            <Option value="import">Import de données</Option>
            <Option value="sync">Synchronisation</Option>
            <Option value="migration">Migration</Option>
          </Select>
        </Form.Item>

        {/* Notes de modification */}
        <Form.Item name="update_notes" label="Notes de modification">
          <TextArea
            rows={3}
            placeholder="Ajoutez des notes sur cette modification (optionnel)"
            maxLength={500}
            showCount
          />
        </Form.Item>

        {updateRelation.isError && (
          <Alert
            message="Erreur lors de la modification"
            description={
              updateRelation.error instanceof Error
                ? updateRelation.error.message
                : "Une erreur inattendue s'est produite"
            }
            type="error"
            showIcon
            closable
            className="mt-4"
          />
        )}

        {/* Dernières modifications */}
        {historyData?.data && historyData.data.length > 0 && (
          <>
            <Divider>Dernières modifications</Divider>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {historyData.data.slice(0, 3).map((history) => (
                <div
                  key={history.history_id}
                  className="text-sm p-2 bg-gray-50 rounded border border-gray-200"
                >
                  <Space direction="vertical" size={0} style={{ width: '100%' }}>
                    <Space>
                      <Tag
                        color={
                          history.operation === 'CREATE'
                            ? 'green'
                            : history.operation === 'UPDATE'
                              ? 'blue'
                              : history.operation === 'DELETE'
                                ? 'red'
                                : 'default'
                        }
                      >
                        {history.operation}
                      </Tag>
                      <Text type="secondary">
                        {dayjs(history.changed_at).format('DD/MM/YYYY HH:mm')}
                      </Text>
                    </Space>
                    {history.changed_by && (
                      <Text type="secondary" style={{ fontSize: '12px' }}>
                        Par: {history.changed_by}
                      </Text>
                    )}
                  </Space>
                </div>
              ))}
            </div>
          </>
        )}
      </Form>
    </Modal>
  )
}
