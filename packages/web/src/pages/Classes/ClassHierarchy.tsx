import React, { useState, useMemo, useCallback } from 'react'
import {
  Card,
  Tree,
  Button,
  Space,
  Typography,
  Row,
  Col,
  Input,
  Tag,
  Tooltip,
  Spin,
  Alert,
} from 'antd'
import {
  TableOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  NodeIndexOutlined,
  FileOutlined,
  BranchesOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useClassHierarchy, useDeleteClass } from '../../hooks/useClasses'
import { useCICountByClass } from '../../hooks/useCIs'
import type { CIClass } from '../../services/class.service'
import type { TreeProps, TreeDataNode } from 'antd'

const { Title, Text } = Typography
const { Search } = Input

/**
 * Extended tree node interface that includes CI class data
 */
interface ClassTreeNode extends TreeDataNode {
  /** Unique key for the tree node */
  key: string
  /** React node to display as title */
  title: React.ReactNode
  /** Child nodes in the hierarchy */
  children?: ClassTreeNode[]
  /** Associated CI class data */
  classData: CIClass
  /** Whether this is a leaf node (no children) */
  isLeaf?: boolean
}

/**
 * Component to display CI count for a specific class
 * Shows the number of CIs that belong to this class
 *
 * @param props - Component properties
 * @param props.classId - The class ID to get count for
 * @returns Tag component with CI count or null if no CIs
 */
const CICountDisplay = ({ classId }: { classId: string }) => {
  const { data: ciCount, isLoading } = useCICountByClass(classId)

  if (isLoading) {
    return <Tag>...</Tag>
  }

  if (ciCount && ciCount > 0) {
    return (
      <Tag>
        {ciCount} CI{ciCount > 1 ? 's' : ''}
      </Tag>
    )
  }

  return null
}

/**
 * Class Hierarchy component for displaying CI classes in a tree structure
 *
 * This component provides a comprehensive view of the CI class hierarchy with:
 * - Tree view showing parent-child relationships
 * - Real-time CI counts for each class
 * - Search and filtering capabilities
 * - CRUD operations (create, edit, delete classes)
 * - Navigation to class detail and schema designer
 *
 * The component uses a recursive tree building algorithm to construct the hierarchy
 * from flat class data, properly handling inheritance relationships.
 *
 * @returns JSX element containing the class hierarchy interface
 *
 * @example
 * ```tsx
 * // Usage in a route
 * <Route path="/classes/hierarchy" component={ClassHierarchy} />
 * ```
 */
export const ClassHierarchy: React.FC = () => {
  const navigate = useNavigate()
  const [, setSearchValue] = useState('')
  const [expandedKeys, setExpandedKeys] = useState<string[]>([])
  const [selectedKeys, setSelectedKeys] = useState<string[]>([])
  const [autoExpandParent, setAutoExpandParent] = useState(true)

  const { data: classes = [], isLoading, error } = useClassHierarchy()
  const deleteClassMutation = useDeleteClass()

  /**
   * Builds a hierarchical tree structure from flat class data
   *
   * This function processes a flat array of CI classes and constructs a tree
   * representation that shows parent-child relationships. It handles:
   * - Root classes (classes without parent)
   * - Nested inheritance hierarchies
   * - Dynamic node titles with class actions
   * - CI count integration
   *
   * @param classes - Array of CI classes to organize into hierarchy
   * @returns Tree node array ready for Ant Design Tree component
   */
  const buildHierarchy = useCallback(
    (classes: CIClass[]): ClassTreeNode[] => {
      const classMap = new Map<string, CIClass>()
      const rootClasses: CIClass[] = []

      classes.forEach((cls) => {
        classMap.set(cls.class_id, cls)
      })

      classes.forEach((cls) => {
        if (!cls.parent_class_id) {
          rootClasses.push(cls)
        }
      })

      const buildNode = (classItem: CIClass): ClassTreeNode => {
        const children = classes
          .filter((c) => c.parent_class_id === classItem.class_id)
          .map(buildNode)

        const hasChildren = children.length > 0

        const titleContent = (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              padding: '4px 8px',
              borderRadius: 4,
              transition: 'background-color 0.2s',
            }}
          >
            <Space size="small">
              {classItem.is_abstract ? (
                <FileOutlined style={{ color: '#faad14' }} />
              ) : (
                <NodeIndexOutlined style={{ color: '#52c41a' }} />
              )}
              <Text strong>{classItem.name}</Text>
              <Tag color={classItem.is_abstract ? 'orange' : 'green'}>
                {classItem.is_abstract ? 'Abstraite' : 'Concrète'}
              </Tag>
              <CICountDisplay classId={classItem.class_id} />
            </Space>

            <Space size="small" onClick={(e) => e.stopPropagation()}>
              <Tooltip title="Voir détails">
                <Button
                  type="text"
                  size="small"
                  icon={<BranchesOutlined />}
                  onClick={(e) => {
                    e.stopPropagation()
                    navigate(`/classes/${classItem.class_id}`)
                  }}
                />
              </Tooltip>
              <Tooltip title="Modifier">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={(e) => {
                    e.stopPropagation()
                    navigate(`/classes/${classItem.class_id}/edit`)
                  }}
                />
              </Tooltip>
              {!hasChildren && (
                <Tooltip title="Supprimer">
                  <Button
                    type="text"
                    size="small"
                    icon={<DeleteOutlined />}
                    danger
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteClassMutation.mutate(classItem.class_id)
                    }}
                    loading={deleteClassMutation.isPending}
                  />
                </Tooltip>
              )}
            </Space>
          </div>
        )

        return {
          key: classItem.class_id,
          title: titleContent,
          children: children.length > 0 ? children : undefined,
          classData: classItem,
          isLeaf: !hasChildren,
        }
      }

      return rootClasses.map(buildNode)
    },
    [navigate, deleteClassMutation]
  )

  const treeData = useMemo(() => buildHierarchy(classes), [buildHierarchy, classes])

  const getMatchedKeys = (searchValue: string, data: ClassTreeNode[]): string[] => {
    const keys: string[] = []

    const findMatchedKeys = (nodes: ClassTreeNode[]) => {
      nodes.forEach((node) => {
        if (
          node.classData.name.toLowerCase().includes(searchValue.toLowerCase()) ||
          (node.classData.description &&
            node.classData.description.toLowerCase().includes(searchValue.toLowerCase()))
        ) {
          keys.push(node.key)
        }
        if (node.children) {
          findMatchedKeys(node.children)
        }
      })
    }

    findMatchedKeys(data)
    return keys
  }

  const onSearch = (value: string) => {
    if (value) {
      const matchedKeys = getMatchedKeys(value, treeData)
      setExpandedKeys(matchedKeys)
      setAutoExpandParent(true)
    } else {
      setExpandedKeys([])
      setAutoExpandParent(false)
    }
    setSearchValue(value)
  }

  const onExpand: TreeProps['onExpand'] = (keys) => {
    setExpandedKeys(keys as string[])
    setAutoExpandParent(false)
  }

  if (isLoading) {
    return (
      <Card style={{ minHeight: 400 }}>
        <div
          style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}
        >
          <Spin size="large" />
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <Alert
          message="Erreur de chargement"
          description="Impossible de charger la hiérarchie des classes"
          type="error"
          showIcon
        />
      </Card>
    )
  }

  return (
    <div>
      <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
        <Col>
          <Title level={2} style={{ margin: 0 }}>
            Hiérarchie des Classes
          </Title>
          <Text type="secondary">Vue arborescente des classes avec relations parent-enfant</Text>
        </Col>
        <Col>
          <Space>
            <Button icon={<TableOutlined />} onClick={() => navigate('/classes')}>
              Vue liste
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
            placeholder="Rechercher dans la hiérarchie..."
            allowClear
            onChange={(e) => onSearch(e.target.value)}
            style={{ width: 300 }}
            prefix={<SearchOutlined />}
          />
        </div>

        {treeData.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Text type="secondary">Aucune classe définie</Text>
          </div>
        ) : (
          <Tree
            showLine
            showIcon={false}
            expandedKeys={expandedKeys}
            autoExpandParent={autoExpandParent}
            selectedKeys={selectedKeys}
            onExpand={onExpand}
            onSelect={(keys) => setSelectedKeys(keys as string[])}
            treeData={treeData}
            height={600}
            style={{
              background: '#fafafa',
              padding: 16,
              borderRadius: 6,
            }}
          />
        )}
      </Card>
    </div>
  )
}
