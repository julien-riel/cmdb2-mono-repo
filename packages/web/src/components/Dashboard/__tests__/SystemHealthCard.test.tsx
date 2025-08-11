import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SystemHealthCard } from '../SystemHealthCard'
import { SystemHealth } from '@/services/dashboard.service'

describe('SystemHealthCard', () => {
  it('should render loading state', () => {
    render(<SystemHealthCard loading={true} />)

    expect(screen.getByText('État du Système')).toBeInTheDocument()
  })

  it('should render healthy system status', () => {
    const mockHealthData: SystemHealth = {
      status: 'healthy',
      timestamp: '2024-01-01T12:00:00Z',
      uptime: 7200, // 2 hours
      database: {
        status: 'connected',
        responseTime: 50,
      },
      memory: {
        used: 500 * 1024 * 1024, // 500MB
        total: 1024 * 1024 * 1024, // 1GB
        percentage: 50,
      },
    }

    render(<SystemHealthCard health={mockHealthData} />)

    expect(screen.getAllByText('Opérationnel')).toHaveLength(2) // Badge and statistic
    expect(screen.getByText('2h 0m')).toBeInTheDocument() // uptime formatting
    expect(screen.getByText('Connectée')).toBeInTheDocument()
    expect(screen.getByText('Temps de réponse: 50ms')).toBeInTheDocument()
    expect(screen.getByText('500MB / 1024MB')).toBeInTheDocument()
  })

  it('should render unhealthy system status', () => {
    const mockHealthData: SystemHealth = {
      status: 'unhealthy',
      timestamp: '2024-01-01T12:00:00Z',
      uptime: 3600,
      database: {
        status: 'disconnected',
      },
      memory: {
        used: 900 * 1024 * 1024, // 900MB
        total: 1024 * 1024 * 1024, // 1GB
        percentage: 90,
      },
    }

    render(<SystemHealthCard health={mockHealthData} />)

    expect(screen.getAllByText('Problème')).toHaveLength(2) // Badge and statistic
    expect(screen.getByText('Déconnectée')).toBeInTheDocument()
  })

  it('should format uptime correctly for different durations', () => {
    const testCases = [
      { uptime: 60, expected: '1m' },
      { uptime: 3600, expected: '1h 0m' },
      { uptime: 90061, expected: '1j 1h 1m' },
    ]

    testCases.forEach(({ uptime, expected }) => {
      const mockHealthData: SystemHealth = {
        status: 'healthy',
        timestamp: '2024-01-01T12:00:00Z',
        uptime,
        database: { status: 'connected' },
        memory: { used: 500000000, total: 1000000000, percentage: 50 },
      }

      const { unmount } = render(<SystemHealthCard health={mockHealthData} />)
      expect(screen.getByText(expected)).toBeInTheDocument()
      unmount()
    })
  })
})
