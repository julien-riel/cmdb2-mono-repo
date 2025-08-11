import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Dashboard } from '@/pages/Dashboard/Dashboard'

// Mock du store d'authentification
vi.mock('@/stores/authStore', () => ({
  useAuthStore: () => ({
    user: {
      id: 'test-user',
      email: 'test@example.com',
      name: 'Test User',
      roles: ['Admin'],
      permissions: ['ci:create', 'ci:read', 'ci:update', 'ci:delete'],
    },
  }),
}))

// Mock de react-router-dom
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
}))

// Mock du service dashboard
vi.mock('@/services/dashboard.service', () => ({
  dashboardService: {
    getHealth: vi.fn().mockResolvedValue({
      status: 'healthy',
      timestamp: '2024-01-01T00:00:00Z',
      uptime: 3600,
      database: { status: 'connected' },
      memory: { used: 500000000, total: 1000000000, percentage: 50 },
    }),
    getSystemInfo: vi.fn().mockResolvedValue({
      version: '1.0.0',
      timestamp: '2024-01-01T00:00:00Z',
      endpoints: {},
      uptime: 3600,
    }),
    getSystemCounts: vi.fn().mockResolvedValue({
      ci: 100,
      classes: 25,
      relations: 200,
      environments: 5,
    }),
  },
}))

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  })

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

const renderWithQuery = (component: React.ReactElement) => {
  const Wrapper = createWrapper()
  return render(component, { wrapper: Wrapper })
}

describe('App Components', () => {
  it('renders dashboard component', async () => {
    renderWithQuery(<Dashboard />)
    expect(screen.getByText('Tableau de bord CMDB')).toBeInTheDocument()
  })

  it('displays statistics cards', async () => {
    renderWithQuery(<Dashboard />)

    // Wait for loading to complete and statistics to be displayed
    await waitFor(
      () => {
        expect(screen.getByText('Éléments de Configuration')).toBeInTheDocument()
        expect(screen.getByText('Classes')).toBeInTheDocument()
        expect(screen.getByText('Relations')).toBeInTheDocument()
        expect(screen.getByText('Environnements')).toBeInTheDocument()
      },
      { timeout: 3000 }
    )
  })

  it('shows user welcome message', async () => {
    renderWithQuery(<Dashboard />)
    expect(screen.getByText('Bienvenue, Test User')).toBeInTheDocument()
  })
})
