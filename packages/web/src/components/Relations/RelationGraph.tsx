import { useEffect, useRef, useState } from 'react'
import { Card, Slider, Switch, Select, Button, Space, Typography, Spin, Alert } from 'antd'
import { FullscreenOutlined, FullscreenExitOutlined, ReloadOutlined } from '@ant-design/icons'
import { useTransitiveRelations, useRelationTypes } from '@/hooks/useRelations'
import { useCI } from '@/hooks/useCIs'
import type { components } from '@/types/api'

const { Title, Text } = Typography
const { Option } = Select

/**
 * Props for the RelationGraph component
 */
interface RelationGraphProps {
  /** The CI ID to display relations for */
  ciId: string
  /** Callback function when a node is clicked */
  onNodeClick?: (ciId: string) => void
}

/**
 * Represents a node in the relationship graph
 */
interface GraphNode {
  /** Unique identifier for the node */
  id: string
  /** Display name of the CI */
  name: string
  /** CI class name */
  className: string
  /** X coordinate for positioning */
  x: number
  /** Y coordinate for positioning */
  y: number
  /** Whether this is the center node */
  isCenter: boolean
  /** Distance level from center node */
  level: number
}

/**
 * Represents an edge (relationship) in the graph
 */
interface GraphEdge {
  /** Unique identifier for the edge */
  id: string
  /** Source node ID */
  source: string
  /** Target node ID */
  target: string
  /** Relationship type label */
  label: string
  /** Relationship type */
  type: string
  /** Relationship status */
  status: string
}

/**
 * Canvas dimensions for the graph
 */
interface CanvasSize {
  /** Canvas width in pixels */
  width: number
  /** Canvas height in pixels */
  height: number
}

const NODE_RADIUS = 30
const NODE_SPACING = 120
const COLORS = {
  center: '#1890ff',
  level1: '#52c41a',
  level2: '#146cfaff',
  level3: '#ff7875',
  level4: '#b37feb',
  level5: '#87e8de',
  abstract: '#faad14',
  edge: '#d9d9d9',
  edgeActive: '#1890ff',
  text: '#000000',
  background: '#ffffff',
}

const getLevelColor = (level: number): string => {
  const levelColors = [
    COLORS.center,
    COLORS.level1,
    COLORS.level2,
    COLORS.level3,
    COLORS.level4,
    COLORS.level5,
  ]
  return levelColors[Math.min(level, levelColors.length - 1)] || COLORS.level5
}

/**
 * Interactive graph component for visualizing CI relationships
 *
 * This component renders a dynamic graph showing a CI and all its related CIs
 * up to a specified distance. It uses HTML5 Canvas for rendering and supports
 * various interaction modes and visualization options.
 *
 * Features:
 * - Interactive zooming and distance control
 * - Force-based and hierarchical layout algorithms
 * - Node click interactions
 * - Fullscreen mode
 * - Real-time data updates
 *
 * @param props - Component properties
 * @returns JSX element containing the relation graph
 *
 * @example
 * ```tsx
 * <RelationGraph
 *   ciId="server-01"
 *   onNodeClick={(nodeId) => navigate(`/ci/${nodeId}`)}
 * />
 * ```
 */
export const RelationGraph = ({ ciId, onNodeClick }: RelationGraphProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const [zoom, setZoom] = useState(1)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showIncoming, setShowIncoming] = useState(true)
  const [showOutgoing, setShowOutgoing] = useState(true)
  const [depth, setDepth] = useState(2)
  const [selectedRelationType, setSelectedRelationType] = useState<string | undefined>()
  const [canvasSize, setCanvasSize] = useState<CanvasSize>({ width: 800, height: 600 })
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)

  const { data: centerCI } = useCI(ciId)
  const {
    data: transitiveData,
    isLoading,
    error,
    refetch,
  } = useTransitiveRelations(ciId, {
    depth,
    ...(selectedRelationType && { rel_type_id: selectedRelationType }),
  })
  const { data: relationTypes } = useRelationTypes()

  // Update canvas size when container size changes
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        const newSize = {
          width: Math.max(800, rect.width - 48), // Account for padding
          height: isFullscreen ? window.innerHeight - 200 : 600,
        }
        setCanvasSize(newSize)
      }
    }

    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [isFullscreen])

  type CIRelation = components['schemas']['CIRelation']

  // Process data and create graph nodes/edges
  const processGraphData = () => {
    if (!transitiveData || !centerCI) return { nodes: [], edges: [] }

    const nodes: GraphNode[] = []
    const edges: GraphEdge[] = []
    const nodeMap = new Map<string, GraphNode>()
    const levelMap = new Map<string, number>() // Track CI levels
    const nodesByLevel = new Map<number, string[]>() // Group CIs by level

    // Add center node
    const centerNode: GraphNode = {
      id: ciId,
      name: centerCI.name,
      className: centerCI.class_name || 'Unknown',
      x: canvasSize.width / 2,
      y: canvasSize.height / 2,
      isCenter: true,
      level: 0,
    }
    nodes.push(centerNode)
    nodeMap.set(ciId, centerNode)
    levelMap.set(ciId, 0)
    nodesByLevel.set(0, [ciId])

    // Collect all CIs with their information from relations
    const allCIs = new Map<string, { name: string; className: string }>()
    allCIs.set(ciId, { name: centerCI.name, className: centerCI.class_name || 'Unknown' })

    // Build the full relation list from API shape
    const allRelations: CIRelation[] = []
    
    // Handle depth=1 structure (flat structure with direct relations)
    if ((transitiveData as any).outgoing_relations || (transitiveData as any).incoming_relations) {
      if (Array.isArray((transitiveData as any).outgoing_relations)) {
        allRelations.push(...(transitiveData as any).outgoing_relations)
      }
      if (Array.isArray((transitiveData as any).incoming_relations)) {
        allRelations.push(...(transitiveData as any).incoming_relations)
      }
    } else {
      // Handle depth>=2 structure (nested structure with direct and transitive)
      
      // Add direct relations (from direct.outgoing_relations and direct.incoming_relations)
      if (transitiveData.direct) {
        if (Array.isArray((transitiveData.direct as any).outgoing_relations)) {
          allRelations.push(...(transitiveData.direct as any).outgoing_relations)
        }
        if (Array.isArray((transitiveData.direct as any).incoming_relations)) {
          allRelations.push(...(transitiveData.direct as any).incoming_relations)
        }
      }
      
      // Add transitive relations (from each CI's nested relations)
      if (Array.isArray(transitiveData.transitive)) {
        transitiveData.transitive.forEach((transitiveCI: any) => {
          if (transitiveCI.relations) {
            if (Array.isArray(transitiveCI.relations.outgoing_relations)) {
              allRelations.push(...transitiveCI.relations.outgoing_relations)
            }
            if (Array.isArray(transitiveCI.relations.incoming_relations)) {
              allRelations.push(...transitiveCI.relations.incoming_relations)
            }
          }
        })
      }
    }

    // Enrich CI info map from relations
    allRelations.forEach((rel) => {
      if (!allCIs.has(rel.src_ci_id)) {
        allCIs.set(rel.src_ci_id, {
          name: rel.src_ci_name || `CI ${rel.src_ci_id}`,
          className: rel.src_class_name || 'Unknown',
        })
      }
      if (!allCIs.has(rel.dst_ci_id)) {
        allCIs.set(rel.dst_ci_id, {
          name: rel.dst_ci_name || `CI ${rel.dst_ci_id}`,
          className: rel.dst_class_name || 'Unknown',
        })
      }
    })

    // Compute CI levels via BFS (undirected) from center
    const adjacency = new Map<string, Set<string>>()
    const addEdge = (a: string, b: string) => {
      if (!adjacency.has(a)) adjacency.set(a, new Set())
      adjacency.get(a)!.add(b)
    }
    allRelations.forEach((rel) => {
      addEdge(rel.src_ci_id, rel.dst_ci_id)
      addEdge(rel.dst_ci_id, rel.src_ci_id)
    })

    const queue: string[] = [ciId]
    const visited = new Set<string>([ciId])
    while (queue.length) {
      const current = queue.shift()!
      const currentLevel = levelMap.get(current) ?? 0
      const neighbors = Array.from(adjacency.get(current) ?? [])
      neighbors.forEach((n) => {
        if (!visited.has(n)) {
          visited.add(n)
          levelMap.set(n, currentLevel + 1)
          queue.push(n)
        }
      })
    }

    // Group nodes by level for positioning
    levelMap.forEach((level, id) => {
      if (!nodesByLevel.has(level)) nodesByLevel.set(level, [])
      nodesByLevel.get(level)!.push(id)
    })

    // Create nodes with proper positioning
    const centerX = canvasSize.width / 2
    const centerY = canvasSize.height / 2

    levelMap.forEach((level, nodeId) => {
      if (nodeId === centerNode.id) return // Skip center node, already added

      const ciInfo = allCIs.get(nodeId) || { name: `CI ${nodeId}`, className: 'Unknown' }
      const levelNodes = nodesByLevel.get(level) || []
      const nodeIndex = levelNodes.indexOf(nodeId)
      const totalNodesInLevel = levelNodes.length

      // Position nodes in concentric circles
      const radius = NODE_SPACING * (1.2 + level * 0.8)
      const angle = (nodeIndex / Math.max(totalNodesInLevel, 1)) * 2 * Math.PI

      const node: GraphNode = {
        id: nodeId,
        name: ciInfo.name,
        className: ciInfo.className,
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
        isCenter: false,
        level: level,
      }

      nodes.push(node)
      nodeMap.set(nodeId, node)
    })

    // Create edges
    allRelations.forEach((rel) => {
      const sourceNode = nodeMap.get(rel.src_ci_id)
      const targetNode = nodeMap.get(rel.dst_ci_id)

      if (sourceNode && targetNode) {
        // Apply filtering
        if (!showOutgoing && rel.src_ci_id === ciId) return
        if (!showIncoming && rel.dst_ci_id === ciId) return

        edges.push({
          id: rel.rel_id || `${rel.src_ci_id}-${rel.dst_ci_id}`,
          source: rel.src_ci_id,
          target: rel.dst_ci_id,
          label: rel.rel_type_name || 'Unknown',
          type: rel.rel_type_name || 'Unknown',
          status: rel.status || 'active',
        })
      }
    })

    return { nodes, edges }
  }

  const { nodes, edges } = processGraphData()

  // Draw the graph
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || nodes.length === 0) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Set canvas size
    canvas.width = canvasSize.width * window.devicePixelRatio
    canvas.height = canvasSize.height * window.devicePixelRatio
    canvas.style.width = `${canvasSize.width}px`
    canvas.style.height = `${canvasSize.height}px`
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio)

    // Clear canvas
    ctx.fillStyle = COLORS.background
    ctx.fillRect(0, 0, canvasSize.width, canvasSize.height)

    // Apply zoom and center
    ctx.save()
    ctx.scale(zoom, zoom)
    const offsetX = (canvasSize.width * (1 - zoom)) / (2 * zoom)
    const offsetY = (canvasSize.height * (1 - zoom)) / (2 * zoom)
    ctx.translate(offsetX, offsetY)

    // Draw edges
    edges.forEach((edge) => {
      const sourceNode = nodes.find((n) => n.id === edge.source)
      const targetNode = nodes.find((n) => n.id === edge.target)

      if (sourceNode && targetNode) {
        ctx.beginPath()
        ctx.moveTo(sourceNode.x, sourceNode.y)
        ctx.lineTo(targetNode.x, targetNode.y)
        ctx.strokeStyle = edge.status === 'active' ? COLORS.edgeActive : COLORS.edge
        ctx.lineWidth = edge.status === 'active' ? 2 : 1
        ctx.stroke()

        // Draw arrow
        const angle = Math.atan2(targetNode.y - sourceNode.y, targetNode.x - sourceNode.x)
        const arrowLength = 10
        const arrowAngle = Math.PI / 6

        const arrowStartX = targetNode.x - Math.cos(angle) * (NODE_RADIUS + 5)
        const arrowStartY = targetNode.y - Math.sin(angle) * (NODE_RADIUS + 5)

        ctx.beginPath()
        ctx.moveTo(arrowStartX, arrowStartY)
        ctx.lineTo(
          arrowStartX - arrowLength * Math.cos(angle - arrowAngle),
          arrowStartY - arrowLength * Math.sin(angle - arrowAngle)
        )
        ctx.moveTo(arrowStartX, arrowStartY)
        ctx.lineTo(
          arrowStartX - arrowLength * Math.cos(angle + arrowAngle),
          arrowStartY - arrowLength * Math.sin(angle + arrowAngle)
        )
        ctx.stroke()

        // Draw edge label
        const midX = (sourceNode.x + targetNode.x) / 2
        const midY = (sourceNode.y + targetNode.y) / 2
        ctx.fillStyle = COLORS.text
        ctx.font = '10px Arial'
        ctx.textAlign = 'center'
        ctx.fillText(edge.label, midX, midY - 5)
      }
    })

    // Draw nodes
    nodes.forEach((node) => {
      const isHovered = hoveredNode === node.id
      const nodeColor = getLevelColor(node.level)
      const radius = isHovered ? NODE_RADIUS + 5 : NODE_RADIUS

      // Draw node
      ctx.beginPath()
      ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI)
      ctx.fillStyle = nodeColor
      ctx.fill()
      ctx.strokeStyle = isHovered ? '#000' : '#fff'
      ctx.lineWidth = isHovered ? 3 : 2
      ctx.stroke()

      // Draw level indicator
      if (node.level > 0) {
        ctx.font = 'bold 10px Arial'
        ctx.fillStyle = '#fff'
        ctx.textAlign = 'center'
        ctx.fillText(node.level.toString(), node.x, node.y + 3)
      }

      // Draw node label
      ctx.fillStyle = COLORS.text
      ctx.font = node.isCenter ? 'bold 12px Arial' : '11px Arial'
      ctx.textAlign = 'center'
      ctx.fillText(node.name, node.x, node.y - radius - 10)

      // Draw class name
      ctx.font = '9px Arial'
      ctx.fillStyle = '#666'
      ctx.fillText(node.className, node.x, node.y - radius - 25)
    })

    ctx.restore()
  }, [nodes, edges, zoom, canvasSize, hoveredNode])

  // Handle canvas mouse events
  const handleCanvasMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const x = (event.clientX - rect.left) / zoom
    const y = (event.clientY - rect.top) / zoom

    // Check if mouse is over a node
    let foundNode: string | null = null
    for (const node of nodes) {
      const distance = Math.sqrt((x - node.x) ** 2 + (y - node.y) ** 2)
      if (distance <= NODE_RADIUS) {
        foundNode = node.id
        break
      }
    }

    setHoveredNode(foundNode)
    canvas.style.cursor = foundNode ? 'pointer' : 'default'
  }

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas || !onNodeClick) return

    const rect = canvas.getBoundingClientRect()
    const x = (event.clientX - rect.left) / zoom
    const y = (event.clientY - rect.top) / zoom

    // Check if click is on a node
    for (const node of nodes) {
      const distance = Math.sqrt((x - node.x) ** 2 + (y - node.y) ** 2)
      if (distance <= NODE_RADIUS) {
        onNodeClick(node.id)
        break
      }
    }
  }

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen)
  }

  if (isLoading) {
    return (
      <Card>
        <div className="flex justify-center items-center h-96">
          <Spin size="large" />
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <Alert
          message="Erreur"
          description="Impossible de charger les relations"
          type="error"
          showIcon
        />
      </Card>
    )
  }

  return (
    <div className={isFullscreen ? 'fixed inset-0 z-50 bg-white' : ''}>
      <Card
        title={
          <div className="flex justify-between items-center">
            <Title level={4} className="!mb-0">
              Graphique des relations - {centerCI?.name}
            </Title>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={() => refetch()} size="small">
                Actualiser
              </Button>
              <Button
                icon={isFullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                onClick={toggleFullscreen}
                size="small"
              >
                {isFullscreen ? 'Quitter' : 'Plein écran'}
              </Button>
            </Space>
          </div>
        }
        className={isFullscreen ? 'h-full' : ''}
      >
        {/* Controls */}
        <div className="mb-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Text strong>Profondeur:</Text>
              <Slider
                min={1}
                max={5}
                value={depth}
                onChange={setDepth}
                marks={{ 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' }}
              />
            </div>
            <div>
              <Text strong>Zoom:</Text>
              <Slider
                min={0.3}
                max={2}
                step={0.1}
                value={zoom}
                onChange={setZoom}
                marks={{ 0.5: '50%', 1: '100%', 1.5: '150%', 2: '200%' }}
              />
            </div>
            <div>
              <Text strong>Type de relation:</Text>
              <Select
                value={selectedRelationType || undefined}
                onChange={(value) => setSelectedRelationType(value)}
                placeholder="Tous types"
                allowClear
                className="w-full"
              >
                {relationTypes?.map((type) => (
                  <Option key={type.rel_type_id} value={type.rel_type_id}>
                    {type.name}
                  </Option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col space-y-2">
              <div className="flex items-center space-x-2">
                <Switch checked={showOutgoing} onChange={setShowOutgoing} size="small" />
                <Text>Relations sortantes</Text>
              </div>
              <div className="flex items-center space-x-2">
                <Switch checked={showIncoming} onChange={setShowIncoming} size="small" />
                <Text>Relations entrantes</Text>
              </div>
            </div>
          </div>
        </div>

        {/* Canvas */}
        <div ref={containerRef} className="border border-gray-200 rounded">
          <canvas
            ref={canvasRef}
            onMouseMove={handleCanvasMouseMove}
            onClick={handleCanvasClick}
            className="block"
          />
        </div>

        {/* Legend */}
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center space-x-2">
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: COLORS.center }}
              ></div>
              <Text>CI central (niveau 0)</Text>
            </div>
            <div className="flex items-center space-x-2">
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: COLORS.level1 }}
              ></div>
              <Text>Niveau 1</Text>
            </div>
            <div className="flex items-center space-x-2">
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: COLORS.level2 }}
              ></div>
              <Text>Niveau 2</Text>
            </div>
            <div className="flex items-center space-x-2">
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: COLORS.level3 }}
              ></div>
              <Text>Niveau 3</Text>
            </div>
            <div className="flex items-center space-x-2">
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: COLORS.level4 }}
              ></div>
              <Text>Niveau 4</Text>
            </div>
            <div className="flex items-center space-x-2">
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: COLORS.level5 }}
              ></div>
              <Text>Niveau 5+</Text>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center space-x-2">
              <div className="w-4 h-1" style={{ backgroundColor: COLORS.edgeActive }}></div>
              <Text>Relation active</Text>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-4 h-1" style={{ backgroundColor: COLORS.edge }}></div>
              <Text>Relation inactive</Text>
            </div>
          </div>
        </div>

        {/* Statistics */}
        <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600">
          <Text>Nœuds: {nodes.length}</Text>
          <Text>Relations: {edges.length}</Text>
          {transitiveData && (
            <>
              <Text>
                Relations directes:{' '}
                {Array.isArray(transitiveData.direct) ? transitiveData.direct.length : 0}
              </Text>
              <Text>
                Relations transitives:{' '}
                {Array.isArray(transitiveData.transitive) ? transitiveData.transitive.length : 0}
              </Text>
            </>
          )}
        </div>
      </Card>
    </div>
  )
}
