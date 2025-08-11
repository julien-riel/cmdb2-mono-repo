interface RelationGraphProps {
  ciId: string
  onNodeClick?: (ciId: string) => void
}

export const RelationGraph = ({ ciId }: RelationGraphProps) => {
  return <div data-testid="relation-graph">RelationGraph for CI: {ciId}</div>
}
