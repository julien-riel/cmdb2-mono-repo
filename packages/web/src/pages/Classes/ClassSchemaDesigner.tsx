import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react'
import { Card, Button, Space, Typography, Row, Col, Switch, Slider, Alert, Tooltip } from 'antd'
import {
  ArrowLeftOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
  DownloadOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useClassHierarchy } from '../../hooks/useClasses'
import { Loading } from '../../components/Loading/Loading'

const { Title, Text } = Typography

interface GraphNode {
  id: string
  label: string
  type: 'abstract' | 'concrete'
  x: number
  y: number
  children: string[]
  parentId?: string
}

interface GraphEdge {
  from: string
  to: string
}

export const ClassSchemaDesigner: React.FC = () => {
  const navigate = useNavigate()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [zoom, setZoom] = useState(1)
  const [showAbstractOnly, setShowAbstractOnly] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const { data: classes = [], isLoading, error } = useClassHierarchy()

  const { nodes, edges } = useMemo(() => {
    const filteredClasses = showAbstractOnly ? classes.filter((cls) => cls.is_abstract) : classes

    const nodeMap = new Map<string, GraphNode>()
    const edgeList: GraphEdge[] = []

    // Create nodes
    filteredClasses.forEach((cls) => {
      const children = filteredClasses
        .filter((c) => c.parent_class_id === cls.class_id)
        .map((c) => c.class_id)

      nodeMap.set(cls.class_id, {
        id: cls.class_id,
        label: cls.name,
        type: cls.is_abstract ? 'abstract' : 'concrete',
        x: 0,
        y: 0,
        children,
        parentId: cls.parent_class_id || undefined,
      })
    })

    // Create edges
    filteredClasses.forEach((cls) => {
      if (cls.parent_class_id && nodeMap.has(cls.parent_class_id)) {
        edgeList.push({
          from: cls.parent_class_id,
          to: cls.class_id,
        })
      }
    })

    // Position nodes using a simple tree layout
    const positioned = new Set<string>()
    const rootNodes = Array.from(nodeMap.values()).filter((n) => !n.parentId)

    let currentY = 50
    const levelHeight = 120
    const horizontalSpacing = 200

    const positionLevel = (levelNodes: GraphNode[], y: number) => {
      const totalWidth = (levelNodes.length - 1) * horizontalSpacing
      const startX = 400 - totalWidth / 2

      levelNodes.forEach((node, index) => {
        if (!positioned.has(node.id)) {
          node.x = startX + index * horizontalSpacing
          node.y = y
          positioned.add(node.id)
        }
      })
    }

    // Position root nodes
    positionLevel(rootNodes, currentY)
    currentY += levelHeight

    // Position remaining levels
    let currentLevel = rootNodes.flatMap(
      (n) => n.children.map((childId) => nodeMap.get(childId)).filter(Boolean) as GraphNode[]
    )

    while (currentLevel.length > 0) {
      positionLevel(currentLevel, currentY)
      currentY += levelHeight

      const nextLevel = currentLevel.flatMap(
        (n) => n.children.map((childId) => nodeMap.get(childId)).filter(Boolean) as GraphNode[]
      )
      currentLevel = nextLevel
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges: edgeList,
    }
  }, [classes, showAbstractOnly])

  const drawGraph = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Apply zoom and offset
    ctx.save()
    ctx.scale(zoom, zoom)
    ctx.translate(offset.x, offset.y)

    // Draw edges first
    ctx.strokeStyle = '#d9d9d9'
    ctx.lineWidth = 2

    edges.forEach((edge) => {
      const fromNode = nodes.find((n) => n.id === edge.from)
      const toNode = nodes.find((n) => n.id === edge.to)

      if (fromNode && toNode) {
        ctx.beginPath()
        ctx.moveTo(fromNode.x + 75, fromNode.y + 40) // Bottom center of from node
        ctx.lineTo(toNode.x + 75, toNode.y) // Top center of to node
        ctx.stroke()

        // Draw arrow
        const arrowSize = 8
        const angle = Math.PI / 2 // Pointing down
        ctx.fillStyle = '#d9d9d9'
        ctx.beginPath()
        ctx.moveTo(toNode.x + 75, toNode.y)
        ctx.lineTo(
          toNode.x + 75 - arrowSize * Math.cos(angle - Math.PI / 6),
          toNode.y - arrowSize * Math.sin(angle - Math.PI / 6)
        )
        ctx.lineTo(
          toNode.x + 75 - arrowSize * Math.cos(angle + Math.PI / 6),
          toNode.y - arrowSize * Math.sin(angle + Math.PI / 6)
        )
        ctx.closePath()
        ctx.fill()
      }
    })

    // Draw nodes
    nodes.forEach((node) => {
      const nodeWidth = 150
      const nodeHeight = 40

      // Node background
      ctx.fillStyle = node.type === 'abstract' ? '#fff7e6' : '#f6ffed'
      ctx.strokeStyle = node.type === 'abstract' ? '#faad14' : '#52c41a'
      ctx.lineWidth = 2
      ctx.fillRect(node.x, node.y, nodeWidth, nodeHeight)
      ctx.strokeRect(node.x, node.y, nodeWidth, nodeHeight)

      // Node text
      ctx.fillStyle = '#000'
      ctx.font = '14px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(node.label, node.x + nodeWidth / 2, node.y + nodeHeight / 2)

      // Type indicator
      ctx.font = '10px sans-serif'
      ctx.fillStyle = node.type === 'abstract' ? '#faad14' : '#52c41a'
      ctx.fillText(
        node.type === 'abstract' ? 'ABSTRACT' : 'CONCRETE',
        node.x + nodeWidth / 2,
        node.y + nodeHeight + 12
      )
    })

    ctx.restore()
  }, [nodes, edges, zoom, offset])

  useEffect(() => {
    // Delay drawing to ensure canvas is ready
    const timer = setTimeout(() => {
      drawGraph()
    }, 100)

    return () => clearTimeout(timer)
  }, [drawGraph])

  // Ensure initial draw when data loads
  useEffect(() => {
    if (nodes.length > 0) {
      const timer = setTimeout(() => {
        drawGraph()
      }, 200)

      return () => clearTimeout(timer)
    }
  }, [nodes.length, drawGraph])

  // Force initial canvas render
  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas && nodes.length > 0) {
      // Force canvas size recalculation
      const rect = canvas.getBoundingClientRect()
      canvas.width = rect.width * window.devicePixelRatio
      canvas.height = rect.height * window.devicePixelRatio
      canvas.style.width = rect.width + 'px'
      canvas.style.height = rect.height + 'px'

      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio)
      }

      drawGraph()
    }
  }, [drawGraph, nodes.length])

  const getClickedNode = (e: React.MouseEvent): string | null => {
    const canvas = canvasRef.current
    if (!canvas) return null

    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height

    const x = ((e.clientX - rect.left) * scaleX - offset.x * zoom) / zoom
    const y = ((e.clientY - rect.top) * scaleY - offset.y * zoom) / zoom

    const nodeWidth = 150
    const nodeHeight = 40

    for (const node of nodes) {
      if (x >= node.x && x <= node.x + nodeWidth && y >= node.y && y <= node.y + nodeHeight) {
        return node.id
      }
    }
    return null
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true)
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setOffset({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      })
    }
  }

  const handleMouseUp = (e: React.MouseEvent) => {
    if (!isDragging) {
      // If we weren't dragging, check for node click
      const clickedNodeId = getClickedNode(e)
      if (clickedNodeId) {
        navigate(`/classes/${clickedNodeId}`)
      }
    }
    setIsDragging(false)
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.1 : 0.1
    setZoom((prev) => Math.max(0.1, Math.min(3, prev + delta)))
  }

  const resetView = () => {
    setZoom(1)
    setOffset({ x: 0, y: 0 })
  }

  const exportAsPNG = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const link = document.createElement('a')
    link.download = 'class-schema.png'
    link.href = canvas.toDataURL()
    link.click()
  }

  if (isLoading) return <Loading />

  if (error) {
    return (
      <Card>
        <Alert
          message="Erreur"
          description="Impossible de charger le schéma des classes"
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
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/classes')}>
              Retour
            </Button>
            <Title level={2} style={{ margin: 0 }}>
              Designer de Schéma
            </Title>
          </Space>
        </Col>
        <Col>
          <Space>
            <Switch
              checkedChildren="Abstraites seules"
              unCheckedChildren="Toutes classes"
              checked={showAbstractOnly}
              onChange={setShowAbstractOnly}
            />
            <Button icon={<ReloadOutlined />} onClick={resetView}>
              Réinitialiser
            </Button>
            <Button icon={<DownloadOutlined />} onClick={exportAsPNG}>
              Exporter PNG
            </Button>
          </Space>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col span={18}>
          <Card>
            <div style={{ marginBottom: 16 }}>
              <Space>
                <Tooltip title="Zoom arrière">
                  <Button
                    icon={<ZoomOutOutlined />}
                    onClick={() => setZoom((prev) => Math.max(0.1, prev - 0.1))}
                    disabled={zoom <= 0.1}
                  />
                </Tooltip>
                <Slider
                  min={0.1}
                  max={3}
                  step={0.1}
                  value={zoom}
                  onChange={setZoom}
                  style={{ width: 200 }}
                />
                <Tooltip title="Zoom avant">
                  <Button
                    icon={<ZoomInOutlined />}
                    onClick={() => setZoom((prev) => Math.min(3, prev + 0.1))}
                    disabled={zoom >= 3}
                  />
                </Tooltip>
                <Text>{Math.round(zoom * 100)}%</Text>
              </Space>
            </div>

            <canvas
              ref={canvasRef}
              width={800}
              height={600}
              style={{
                border: '1px solid #d9d9d9',
                cursor: isDragging ? 'grabbing' : 'grab',
                width: '100%',
                height: '600px',
              }}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onWheel={handleWheel}
            />
          </Card>
        </Col>

        <Col span={6}>
          <Card title="Légende" size="small">
            <Space direction="vertical" style={{ width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <div
                  style={{
                    width: 20,
                    height: 20,
                    backgroundColor: '#fff7e6',
                    border: '2px solid #faad14',
                    marginRight: 8,
                  }}
                />
                <Text>Classe abstraite</Text>
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <div
                  style={{
                    width: 20,
                    height: 20,
                    backgroundColor: '#f6ffed',
                    border: '2px solid #52c41a',
                    marginRight: 8,
                  }}
                />
                <Text>Classe concrète</Text>
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <div
                  style={{
                    width: 20,
                    height: 2,
                    backgroundColor: '#d9d9d9',
                    marginRight: 8,
                  }}
                />
                <Text>Héritage</Text>
              </div>
            </Space>
          </Card>

          <Card title="Statistiques" size="small" style={{ marginTop: 16 }}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <div>
                <Text strong>Total classes: </Text>
                <Text>{classes.length}</Text>
              </div>
              <div>
                <Text strong>Classes abstraites: </Text>
                <Text>{classes.filter((c) => c.is_abstract).length}</Text>
              </div>
              <div>
                <Text strong>Classes concrètes: </Text>
                <Text>{classes.filter((c) => !c.is_abstract).length}</Text>
              </div>
              <div>
                <Text strong>Affichées: </Text>
                <Text>{nodes.length}</Text>
              </div>
            </Space>
          </Card>

          <Card title="Instructions" size="small" style={{ marginTop: 16 }}>
            <Space direction="vertical" size="small">
              <Text>• Glisser pour déplacer le schéma</Text>
              <Text>• Molette pour zoomer/dézoomer</Text>
              <Text>• Cliquer sur une classe pour voir ses détails</Text>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  )
}
