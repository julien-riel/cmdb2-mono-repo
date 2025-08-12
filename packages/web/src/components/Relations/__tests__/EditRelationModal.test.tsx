import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { EditRelationModal } from '../EditRelationModal'
import * as useRelationsHooks from '@/hooks/useRelations'
import type { components } from '@/types/api'

type CIRelation = components['schemas']['CIRelation']

// Mock des hooks
vi.mock('@/hooks/useRelations', () => ({
  useUpdateRelation: vi.fn(),
  useRelationHistory: vi.fn(),
}))

const mockRelation: CIRelation = {
  rel_id: '123',
  rel_type_id: '1',
  src_ci_id: '1',
  dst_ci_id: '2',
  status: 'active',
  valid_from: '2024-01-01T00:00:00Z',
  valid_to: '2024-12-31T23:59:59Z',
  confidence: 0.8,
  discovered_by: 'manual',
  rel_type_name: 'Hosts',
  src_ci_name: 'Server-001',
  dst_ci_name: 'App-001',
  src_class_name: 'Server',
  dst_class_name: 'Application',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-15T00:00:00Z',
}

const mockHistory = {
  data: [
    {
      history_id: '1',
      rel_id: '123',
      operation: 'CREATE' as const,
      changed_at: '2024-01-01T00:00:00Z',
      changed_by: 'admin',
      old_values: null,
      new_values: { status: 'active' },
      transaction_id: 'tx-001',
      context: null,
    },
    {
      history_id: '2',
      rel_id: '123',
      operation: 'UPDATE' as const,
      changed_at: '2024-01-15T00:00:00Z',
      changed_by: 'user1',
      old_values: { confidence: 0.5 },
      new_values: { confidence: 0.8 },
      transaction_id: 'tx-002',
      context: null,
    },
  ],
  meta: {
    total: 2,
    page: 1,
    limit: 5,
    totalPages: 1,
  },
}

describe('EditRelationModal', () => {
  let queryClient: QueryClient
  const mockOnClose = vi.fn()
  const mockOnSuccess = vi.fn()
  const mockOnViewHistory = vi.fn()
  const mockUpdateRelation = vi.fn()

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    })

    vi.clearAllMocks()

    // Setup default resolved value for mockUpdateRelation
    mockUpdateRelation.mockResolvedValue(mockRelation)

    // Setup mocks
    vi.mocked(useRelationsHooks.useUpdateRelation).mockReturnValue({
      mutateAsync: mockUpdateRelation,
      isPending: false,
      isError: false,
      error: null,
    } as any)

    vi.mocked(useRelationsHooks.useRelationHistory).mockReturnValue({
      data: mockHistory,
      isLoading: false,
    } as any)
  })

  const renderComponent = (props = {}) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <EditRelationModal
            visible={true}
            relation={mockRelation}
            onClose={mockOnClose}
            onSuccess={mockOnSuccess}
            onViewHistory={mockOnViewHistory}
            {...props}
          />
        </BrowserRouter>
      </QueryClientProvider>
    )
  }

  it('devrait afficher les informations de la relation', () => {
    renderComponent()

    expect(screen.getByText('Modifier la relation #123')).toBeInTheDocument()
    expect(screen.getByText('Hosts')).toBeInTheDocument()
    expect(screen.getByText('Server-001')).toBeInTheDocument()
    expect(screen.getByText('App-001')).toBeInTheDocument()
    expect(screen.getByText('(Server)')).toBeInTheDocument()
    expect(screen.getByText('(Application)')).toBeInTheDocument()
  })

  it('devrait afficher les champs modifiables pré-remplis', () => {
    renderComponent()

    // AntD Select renders a combobox; check displayed labels instead of input value
    const statusCombobox = screen.getByRole('combobox', { name: /Statut/i })
    expect(statusCombobox).toBeInTheDocument()
    expect(screen.getByText('Actif')).toBeInTheDocument()

    const confidenceSlider = screen.getByRole('slider')
    expect(confidenceSlider).toHaveAttribute('aria-valuenow', '0.8')

    const discoveredByCombobox = screen.getByRole('combobox', { name: /Source de découverte/i })
    expect(discoveredByCombobox).toBeInTheDocument()
    // Selected tag displays the option label
    expect(screen.getByText('Saisie manuelle')).toBeInTheDocument()
  })

  it("devrait afficher l'historique récent", () => {
    renderComponent()

    expect(screen.getByText(/Voir l'historique complet \(2 modifications\)/i)).toBeInTheDocument()
    expect(screen.getByText('CREATE')).toBeInTheDocument()
    expect(screen.getByText('UPDATE')).toBeInTheDocument()
    expect(screen.getByText('Par: admin')).toBeInTheDocument()
    expect(screen.getByText('Par: user1')).toBeInTheDocument()
  })

  it('devrait appeler onViewHistory quand on clique sur le bouton historique', async () => {
    const user = userEvent.setup()
    renderComponent()

    const historyButton = screen.getByText(/Voir l'historique complet/i)
    await user.click(historyButton)

    expect(mockOnViewHistory).toHaveBeenCalledWith('123')
  })

  it('devrait valider les dates', async () => {
    const user = userEvent.setup()
    renderComponent()

    // Définir des dates invalides
    const validFromInput = screen.getByPlaceholderText(/Date de début/i)
    const validToInput = screen.getByPlaceholderText(/Date de fin/i)

    // Clear and set new values
    await user.clear(validFromInput)
    await user.type(validFromInput, '31/12/2024 00:00')

    await user.clear(validToInput)
    await user.type(validToInput, '01/01/2024 00:00')

    const submitButton = screen.getByRole('button', { name: /Enregistrer les modifications/i })
    await user.click(submitButton)

    await waitFor(
      () => {
        expect(
          screen.getByText(/La date de fin doit être après la date de début/i)
        ).toBeInTheDocument()
      },
      { timeout: 3000 }
    )
  }, 10000)

  it('devrait gérer les erreurs de mise à jour', async () => {
    const user = userEvent.setup()
    const error = new Error('Erreur de mise à jour')
    mockUpdateRelation.mockRejectedValue(error)

    vi.mocked(useRelationsHooks.useUpdateRelation).mockReturnValue({
      mutateAsync: mockUpdateRelation,
      isPending: false,
      isError: true,
      error,
    } as any)

    renderComponent()

    const submitButton = screen.getByText('Enregistrer les modifications')
    await user.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText('Erreur de mise à jour')).toBeInTheDocument()
    })
  })

  it('ne devrait rien afficher si relation est null', () => {
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <EditRelationModal
            visible={true}
            relation={null}
            onClose={mockOnClose}
            onSuccess={mockOnSuccess}
          />
        </BrowserRouter>
      </QueryClientProvider>
    )

    expect(container.firstChild).toBeNull()
  })

  it('devrait afficher un indicateur de chargement pendant la mise à jour', async () => {
    vi.mocked(useRelationsHooks.useUpdateRelation).mockReturnValue({
      mutateAsync: mockUpdateRelation,
      isPending: true,
      isError: false,
      error: null,
    } as any)

    renderComponent()

    const submitButton = screen.getByText('Enregistrer les modifications')
    expect(submitButton.closest('button')).toHaveClass('ant-btn-loading')
  })

  it('devrait réinitialiser le formulaire en fermant', async () => {
    const user = userEvent.setup()
    renderComponent()

    // Modifier un champ
    const statusSelect = screen.getByLabelText(/Statut/i)
    fireEvent.mouseDown(statusSelect)
    await waitFor(() => screen.getByText('Inactif'))
    fireEvent.click(screen.getByText('Inactif'))

    // Fermer
    const cancelButton = screen.getByText('Annuler')
    await user.click(cancelButton)

    expect(mockOnClose).toHaveBeenCalled()
  })
})
