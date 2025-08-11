import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { CIList } from '../CIList'
import { useAuthStore } from '@/stores/authStore'
import * as useCIsHooks from '@/hooks/useCIs'

// Mock the hooks
vi.mock('@/hooks/useCIs')
vi.mock('@/stores/authStore')

const mockUseCIs = useCIsHooks.useCIs as any
const mockUseCIClasses = useCIsHooks.useCIClasses as any
const mockUseCIEnvironments = useCIsHooks.useCIEnvironments as any
const mockUseDeleteCI = useCIsHooks.useDeleteCI as any
const mockUseAuthStore = useAuthStore as any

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
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{children}</BrowserRouter>
    </QueryClientProvider>
  )
}

const mockCIData = {
  data: [
    {
      ci_id: '1',
      name: 'Test CI 1',
      class_id: 'class1',
      class_name: 'VirtualMachine',
      status: 'in_production' as const,
      environment: 'production',
      external_key: 'test-ci-1',
      org_id: 1,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      attributes: [],
    },
    {
      ci_id: '2',
      name: 'Test CI 2',
      class_id: 'class2',
      class_name: 'Server',
      status: 'in_test' as const,
      environment: 'staging',
      external_key: 'test-ci-2',
      org_id: 2,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
      attributes: [],
    },
  ],
  meta: {
    page: 1,
    limit: 20,
    total: 2,
    totalPages: 1,
  },
}

const mockClasses = [
  {
    class_id: 'class1',
    name: 'VirtualMachine',
    description: 'Virtual machine class',
    is_abstract: false,
    parent_class_id: null,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
]

const mockEnvironments = [
  {
    env_id: 'env1',
    name: 'production',
    description: 'Production environment',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
]

describe('CIList', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // Mock auth store
    mockUseAuthStore.mockReturnValue({
      hasPermission: vi.fn().mockReturnValue(true),
    })

    // Mock hooks
    mockUseCIs.mockReturnValue({
      data: mockCIData,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    })

    mockUseCIClasses.mockReturnValue({
      data: mockClasses,
      isLoading: false,
      error: null,
    })

    mockUseCIEnvironments.mockReturnValue({
      data: mockEnvironments,
      isLoading: false,
      error: null,
    })

    mockUseDeleteCI.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    })
  })

  it('should render CI list with data', async () => {
    render(<CIList />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByText('Configuration Items')).toBeInTheDocument()
      expect(screen.getByText('Test CI 1')).toBeInTheDocument()
      expect(screen.getByText('Test CI 2')).toBeInTheDocument()
      expect(screen.getByText('VirtualMachine')).toBeInTheDocument()
      expect(screen.getByText('Server')).toBeInTheDocument()
    })
  })

  it('should display loading state', () => {
    mockUseCIs.mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
      refetch: vi.fn(),
    })

    render(<CIList />, { wrapper: createWrapper() })

    expect(document.querySelector('.ant-spin-spinning')).toBeInTheDocument()
  })

  it('should display error state', () => {
    mockUseCIs.mockReturnValue({
      data: null,
      isLoading: false,
      error: new Error('Failed to fetch CIs'),
      refetch: vi.fn(),
    })

    render(<CIList />, { wrapper: createWrapper() })

    expect(screen.getByText(/erreur/i)).toBeInTheDocument()
  })

  it('should display empty state when no CIs', () => {
    mockUseCIs.mockReturnValue({
      data: { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    })

    render(<CIList />, { wrapper: createWrapper() })

    expect(screen.getByText(/aucun ci trouvé/i)).toBeInTheDocument()
  })

  it('should render search and filter components', () => {
    render(<CIList />, { wrapper: createWrapper() })

    expect(screen.getByPlaceholderText('Rechercher...')).toBeInTheDocument()
    expect(screen.getByText('Rechercher')).toBeInTheDocument()
    expect(screen.getByText('Effacer')).toBeInTheDocument()
    expect(screen.getByText('Actualiser')).toBeInTheDocument()
  })

  it('should handle search input', async () => {
    render(<CIList />, { wrapper: createWrapper() })

    const searchInput = screen.getByPlaceholderText('Rechercher...')
    fireEvent.change(searchInput, { target: { value: 'test search' } })

    expect(searchInput).toHaveValue('test search')
  })

  it('should show create button when user has permission', () => {
    render(<CIList />, { wrapper: createWrapper() })

    expect(screen.getByText('Créer un CI')).toBeInTheDocument()
  })

  it('should hide create button when user lacks permission', () => {
    mockUseAuthStore.mockReturnValue({
      hasPermission: vi.fn().mockReturnValue(false),
    })

    render(<CIList />, { wrapper: createWrapper() })

    expect(screen.queryByText('Créer un CI')).not.toBeInTheDocument()
  })

  it('should render action buttons for CIs when user has permissions', () => {
    render(<CIList />, { wrapper: createWrapper() })

    expect(screen.getAllByLabelText(/eye/i).length).toBeGreaterThan(0)
    expect(screen.getAllByLabelText(/edit/i).length).toBeGreaterThan(0)
    expect(screen.getAllByLabelText(/delete/i).length).toBeGreaterThan(0)
  })

  it('should handle pagination', () => {
    const mockDataWithPagination = {
      ...mockCIData,
      meta: {
        page: 1,
        limit: 10,
        total: 25,
        totalPages: 3,
      },
    }

    mockUseCIs.mockReturnValue({
      data: mockDataWithPagination,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    })

    render(<CIList />, { wrapper: createWrapper() })

    // Should show pagination component - look for elements count or page indicators
    expect(document.querySelector('.ant-pagination')).toBeInTheDocument()
  })

  it('should display CI status tags correctly', () => {
    render(<CIList />, { wrapper: createWrapper() })

    expect(screen.getByText('En production')).toBeInTheDocument()
    expect(screen.getByText('En test')).toBeInTheDocument()
  })

  it('should display environments correctly', () => {
    render(<CIList />, { wrapper: createWrapper() })

    expect(screen.getByText('production')).toBeInTheDocument()
    expect(screen.getByText('staging')).toBeInTheDocument()
  })
})
