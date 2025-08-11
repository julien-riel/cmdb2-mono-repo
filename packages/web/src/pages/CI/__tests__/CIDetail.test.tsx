import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { CIDetail } from '../CIDetail'
import { useAuthStore } from '@/stores/authStore'
import * as useCIsHooks from '@/hooks/useCIs'

// Mock react-router-dom
const mockNavigate = vi.fn()
const mockUseParams = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => mockUseParams(),
  }
})

// Mock the hooks
vi.mock('@/hooks/useCIs')
vi.mock('@/stores/authStore')
vi.mock('@/components/Relations/RelationGraph', () => ({
  RelationGraph: ({ ciId }: { ciId: string }) => (
    <div data-testid="relation-graph">RelationGraph for CI: {ciId}</div>
  ),
}))

const mockUseCI = useCIsHooks.useCI as any
const mockUseCIHistory = useCIsHooks.useCIHistory as any
const mockUseCIRelations = useCIsHooks.useCIRelations as any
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

const mockCI = {
  ci_id: '1',
  name: 'Test CI',
  class_id: 'class1',
  class_name: 'VirtualMachine',
  status: 'in_production' as const,
  environment: 'production',
  external_key: 'test-ci',
  org_id: 1,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  attributes: [
    {
      attr_id: 'attr1',
      name: 'hostname',
      value: 'test-host',
      data_type: 'string',
      is_multi: false,
      description: 'Server hostname',
    },
  ],
}

const mockHistory = {
  data: [
    {
      history_id: 'hist1',
      ci_id: '1',
      operation: 'UPDATE',
      changed_at: '2024-01-01T01:00:00Z',
      changed_by: 'user1',
      old_values: { name: 'Old Name' },
      new_values: { name: 'Test CI' },
    },
  ],
  meta: {
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
  },
}

const mockRelations = {
  outgoing_relations: [
    {
      rel_id: 'rel1',
      src_ci_id: '1',
      dst_ci_id: '2',
      dst_ci_name: 'Target CI',
      rel_type_id: 'type1',
      rel_type_name: 'depends_on',
      created_at: '2024-01-01T00:00:00Z',
    },
  ],
  incoming_relations: [],
}

describe('CIDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // Mock useParams to return a CI ID
    mockUseParams.mockReturnValue({ id: '1' })

    // Mock auth store
    mockUseAuthStore.mockReturnValue({
      hasPermission: vi.fn().mockReturnValue(true),
    })

    // Mock hooks
    mockUseCI.mockReturnValue({
      data: mockCI,
      isLoading: false,
      error: null,
    })

    mockUseCIHistory.mockReturnValue({
      data: mockHistory,
      isLoading: false,
      error: null,
    })

    mockUseCIRelations.mockReturnValue({
      data: mockRelations,
      isLoading: false,
      error: null,
    })

    mockUseDeleteCI.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    })
  })

  it('should render CI details correctly', async () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Test CI' })).toBeInTheDocument()
      expect(screen.getAllByText('VirtualMachine').length).toBeGreaterThan(0)
      expect(screen.getAllByText('En production').length).toBeGreaterThan(0)
      expect(screen.getAllByText('production').length).toBeGreaterThan(0)
      expect(screen.getByText('test-ci')).toBeInTheDocument()
    })
  })

  it('should display loading state', () => {
    mockUseCI.mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
    })

    render(<CIDetail />, { wrapper: createWrapper() })

    expect(document.querySelector('.ant-skeleton')).toBeInTheDocument()
  })

  it('should display error state', () => {
    mockUseCI.mockReturnValue({
      data: null,
      isLoading: false,
      error: new Error('CI not found'),
    })

    render(<CIDetail />, { wrapper: createWrapper() })

    expect(screen.getByText(/impossible de charger/i)).toBeInTheDocument()
  })

  it('should render action buttons when user has permissions', () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    expect(screen.getByText('Modifier')).toBeInTheDocument()
    expect(screen.getByText('Supprimer')).toBeInTheDocument()
    expect(screen.getByText('Retour')).toBeInTheDocument()
  })

  it('should hide action buttons when user lacks permissions', () => {
    mockUseAuthStore.mockReturnValue({
      hasPermission: vi.fn().mockReturnValue(false),
    })

    render(<CIDetail />, { wrapper: createWrapper() })

    expect(screen.queryByText('Modifier')).not.toBeInTheDocument()
    expect(screen.queryByText('Supprimer')).not.toBeInTheDocument()
    expect(screen.getByText('Retour')).toBeInTheDocument() // Retour should always be visible
  })

  it('should navigate to edit page when edit button is clicked', () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    const editButton = screen.getByText('Modifier')
    fireEvent.click(editButton)

    expect(mockNavigate).toHaveBeenCalledWith('/ci/1/edit')
  })

  it('should navigate back when back button is clicked', () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    const backButton = screen.getByText('Retour')
    fireEvent.click(backButton)

    expect(mockNavigate).toHaveBeenCalledWith('/ci')
  })

  it('should display all tabs', () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    expect(screen.getByText("Vue d'ensemble")).toBeInTheDocument()
    expect(screen.getByText('Attributs')).toBeInTheDocument()
    expect(screen.getByText('Relations')).toBeInTheDocument()
    expect(screen.getByText('Historique')).toBeInTheDocument()
  })

  it('should display CI attributes', () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    // Click on Attributs tab
    fireEvent.click(screen.getByText('Attributs'))

    expect(screen.getByText('hostname')).toBeInTheDocument()
    expect(screen.getByText('test-host')).toBeInTheDocument()
    // Description is shown as a tooltip icon; ensure it's present by title attribute
    expect(screen.getByTitle('Server hostname')).toBeInTheDocument()
  })

  it('should display CI relations', () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    // Click on Relations tab
    fireEvent.click(screen.getByText('Relations'))

    expect(screen.getByText('Relations sortantes')).toBeInTheDocument()
    expect(screen.getByText('Target CI')).toBeInTheDocument()
    expect(screen.getByText('depends_on')).toBeInTheDocument()
  })

  it('should display CI history', () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    // Click on Historique tab
    fireEvent.click(screen.getByText('Historique'))

    expect(screen.getByText('UPDATE')).toBeInTheDocument()
    expect(screen.getByText('user1')).toBeInTheDocument()
  })

  it('should handle delete confirmation', () => {
    // Mock window.confirm
    const mockConfirm = vi.fn().mockReturnValue(false) // User cancels
    Object.defineProperty(window, 'confirm', {
      value: mockConfirm,
      writable: true,
    })

    render(<CIDetail />, { wrapper: createWrapper() })

    const deleteButton = screen.getByText('Supprimer')
    fireEvent.click(deleteButton)

    expect(mockConfirm).toHaveBeenCalledWith('Êtes-vous sûr de vouloir supprimer le CI "Test CI" ?')
  })

  it('should display metadata correctly', () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    expect(screen.getByText('Créé le')).toBeInTheDocument()
    expect(screen.getByText('Modifié le')).toBeInTheDocument()
    expect(screen.getByText('Organisation')).toBeInTheDocument()
  })

  it('should display breadcrumb navigation', () => {
    render(<CIDetail />, { wrapper: createWrapper() })

    expect(screen.getByText('Configuration Items')).toBeInTheDocument()
    // Name appears multiple times (breadcrumb, header, strong); accept any occurrence
    expect(screen.getAllByText('Test CI').length).toBeGreaterThan(0)
  })

  it('should handle empty attributes gracefully', () => {
    const ciWithoutAttributes = {
      ...mockCI,
      attributes: [],
    }

    mockUseCI.mockReturnValue({
      data: ciWithoutAttributes,
      isLoading: false,
      error: null,
    })

    render(<CIDetail />, { wrapper: createWrapper() })

    // Click on Attributs tab
    fireEvent.click(screen.getByText('Attributs'))

    expect(screen.getByText('Aucun attribut défini')).toBeInTheDocument()
  })

  it('should handle empty relations gracefully', () => {
    const emptyRelations = {
      outgoing_relations: [],
      incoming_relations: [],
    }

    mockUseCIRelations.mockReturnValue({
      data: emptyRelations,
      isLoading: false,
      error: null,
    })

    render(<CIDetail />, { wrapper: createWrapper() })

    // Click on Relations tab
    fireEvent.click(screen.getByText('Relations'))

    expect(screen.getByText('Aucune relation trouvée')).toBeInTheDocument()
  })
})
