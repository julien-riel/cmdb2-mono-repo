import { Spin } from 'antd'

interface LoadingProps {
  size?: 'small' | 'default' | 'large'
  tip?: string
}

export function Loading({ size = 'default', tip = 'Chargement...' }: LoadingProps) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: 200,
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <Spin size={size} />
      {tip && <div style={{ color: '#666', fontSize: 14 }}>{tip}</div>}
    </div>
  )
}
