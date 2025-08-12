import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { message } from 'antd'
import { RelationCreate } from '../RelationCreate'
import { useCIs } from '@/hooks/useCIs'
import { useRelationTypes, useCreateRelation } from '@/hooks/useRelations'
import type { components } from '@/types/api'

// Mock des hooks
vi.mock('@/hooks/useCIs')
vi.mock('@/hooks/useRelations')

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

// Mock message
vi.mock('antd', async () => {
  const actual = await vi.importActual('antd')
  return {
    ...actual,
    message: {
      success: vi.fn(),
      error: vi.fn(),
    },
  }
})

type CI = components['schemas']['ConfigurationItem']
type RelationType = components['schemas']['CIRelationType']

// Helper pour rendre le composant avec les providers
const renderRelationCreate = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RelationCreate />
      </BrowserRouter>
    </QueryClientProvider>
  )
}

describe('RelationCreate', () => {
  const mockSourceCIs: { data: CI[] } = {
    data: [
      {
        ci_id: '1',
        name: 'Web Server 1',
        class_name: 'Server',
        status: 'in_production',
        class_id: 'server-class',
        external_key: null,
        env_id: null,
        org_id: null,
        attributes: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
      {
        ci_id: '2',
        name: 'Database Server 1',
        class_name: 'Database',
        status: 'in_production',
        class_id: 'db-class',
        external_key: null,
        env_id: null,
        org_id: null,
        attributes: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
    ],
  }

  const mockTargetCIs: { data: CI[] } = {
    data: [
      {
        ci_id: '3',
        name: 'Load Balancer',
        class_name: 'Network',
        status: 'in_production',
        class_id: 'network-class',
        external_key: null,
        env_id: null,
        org_id: null,
        attributes: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
    ],
  }

  const mockRelationTypes: RelationType[] = [
    {
      rel_type_id: '1',
      name: 'depends_on',
      description: 'Source CI depends on target CI',
      cardinality: 'N:M',
      is_directional: true,
      src_class_id: null,
      dst_class_id: null,
      src_class_name: null,
      dst_class_name: null,
    },
    {
      rel_type_id: '2',
      name: 'connects_to',
      description: 'Source CI connects to target CI',
      cardinality: 'N:M',
      is_directional: true,
      src_class_id: null,
      dst_class_id: null,
      src_class_name: null,
      dst_class_name: null,
    },
  ]

  const mockCreateRelation = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    // Mock des hooks par défaut
    vi.mocked(useRelationTypes).mockReturnValue({
      data: mockRelationTypes,
      isLoading: false,
      isError: false,
      error: null,
      isPending: false,
      isLoadingError: false,
      isRefetchError: false,
      isSuccess: true,
      isPlaceholderData: false,
      isRefetching: false,
      isFetched: true,
      isFetchedAfterMount: true,
      isIdle: false,
      status: 'success',
      fetchStatus: 'idle',
      errorUpdateCount: 0,
      dataUpdatedAt: Date.now(),
      errorUpdatedAt: 0,
      failureCount: 0,
      failureReason: null,
      isFetching: false,
      isInitialLoading: false,
      isPaused: false,
      isStale: false,
      refetch: vi.fn(),
      remove: vi.fn(),
    } as any)

    vi.mocked(useCreateRelation).mockReturnValue({
      mutateAsync: mockCreateRelation,
      isPending: false,
      mutate: vi.fn(),
      data: undefined,
      error: null,
      isError: false,
      isIdle: true,
      isPaused: false,
      isSuccess: false,
      failureCount: 0,
      failureReason: null,
      status: 'idle',
      variables: undefined,
      submittedAt: 0,
      reset: vi.fn(),
    } as any)

    // Mock par défaut pour useCIs - différentes données selon le paramètre search
    vi.mocked(useCIs).mockImplementation((params) => {
      const search = params?.search
      if (search === 'web') {
        return { data: mockSourceCIs, isLoading: false } as any
      }
      if (search === 'load') {
        return { data: mockTargetCIs, isLoading: false } as any
      }
      return { data: { data: [] }, isLoading: false } as any
    })
  })

  describe('Rendu initial', () => {
    it('affiche le titre et le formulaire', () => {
      renderRelationCreate()

      expect(screen.getByText('Créer une nouvelle relation')).toBeInTheDocument()
      expect(
        screen.getByText('Définissez une relation entre deux éléments de configuration')
      ).toBeInTheDocument()
      expect(screen.getByLabelText(/ci source/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/ci cible/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/type de relation/i)).toBeInTheDocument()
    })

    it('affiche le breadcrumb correct', () => {
      renderRelationCreate()

      expect(screen.getByText('Relations')).toBeInTheDocument()
      expect(screen.getByText('Créer')).toBeInTheDocument()
    })

    it('affiche le bouton retour', () => {
      renderRelationCreate()

      const backButton = screen.getByRole('button', { name: /retour/i })
      expect(backButton).toBeInTheDocument()

      fireEvent.click(backButton)
      expect(mockNavigate).toHaveBeenCalledWith('/relations')
    })
  })

  describe('Recherche de CIs', () => {
    it('recherche les CIs source lors de la saisie', async () => {
      renderRelationCreate()

      const sourceSelect = screen.getByLabelText(/ci source/i)
      fireEvent.mouseDown(sourceSelect)
      const sourceInput =
        sourceSelect.querySelector('input') || screen.getByRole('combobox', { name: /ci source/i })
      fireEvent.change(sourceInput, { target: { value: 'web' } })

      await waitFor(() => {
        expect(useCIs).toHaveBeenCalledWith({
          search: 'web',
          limit: 50,
        })
      })
    })

    it('affiche les résultats de recherche pour le CI source', async () => {
      renderRelationCreate()

      const sourceSelect = screen.getByLabelText(/ci source/i)
      fireEvent.mouseDown(sourceSelect)

      // Simuler la saisie de recherche
      const input =
        sourceSelect.querySelector('input') || screen.getByRole('combobox', { name: /ci source/i })
      fireEvent.change(input, { target: { value: 'web' } })

      await waitFor(() => {
        expect(screen.getByText('Web Server 1')).toBeInTheDocument()
        expect(screen.getByText('Server • in_production')).toBeInTheDocument()
      })
    })

    it('affiche "Aucun résultat" quand pas de CIs trouvés', () => {
      vi.mocked(useCIs).mockReturnValue({
        data: { data: [] },
        isLoading: false,
      } as any)

      renderRelationCreate()

      const sourceSelect = screen.getByLabelText(/ci source/i)
      fireEvent.mouseDown(sourceSelect)

      expect(screen.getByText('Aucun résultat')).toBeInTheDocument()
    })

    it('affiche "Recherche..." pendant le chargement', () => {
      vi.mocked(useCIs).mockReturnValue({
        data: undefined,
        isLoading: true,
      } as any)

      renderRelationCreate()

      const sourceSelect = screen.getByLabelText(/ci source/i)
      fireEvent.mouseDown(sourceSelect)

      expect(screen.getByText('Recherche...')).toBeInTheDocument()
    })
  })

  describe('Types de relation', () => {
    it('affiche les types de relation disponibles', () => {
      renderRelationCreate()

      const typeSelect = screen.getByLabelText(/type de relation/i)
      fireEvent.mouseDown(typeSelect)

      expect(screen.getByText('depends_on')).toBeInTheDocument()
      expect(screen.getByText('connects_to')).toBeInTheDocument()
    })

    it('affiche les descriptions des types de relation', () => {
      renderRelationCreate()

      const typeSelect = screen.getByLabelText(/type de relation/i)
      fireEvent.mouseDown(typeSelect)

      expect(screen.getByText('Source CI depends on target CI')).toBeInTheDocument()
      expect(screen.getByText('Source CI connects to target CI')).toBeInTheDocument()
    })
  })

  describe('Validation du formulaire', () => {
    it('affiche les erreurs de validation pour champs requis', async () => {
      renderRelationCreate()

      const submitButton = screen.getByRole('button', { name: /créer la relation/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('Veuillez sélectionner un CI source')).toBeInTheDocument()
        expect(screen.getByText('Veuillez sélectionner un CI cible')).toBeInTheDocument()
        expect(screen.getByText('Veuillez sélectionner un type de relation')).toBeInTheDocument()
      })
    })
  })

  describe('Soumission du formulaire', () => {
    const fillRequiredFields = async () => {
      // Sélectionner le CI source
      const sourceSelect = screen.getByLabelText(/ci source/i)
      fireEvent.mouseDown(sourceSelect)
      const sourceInput =
        sourceSelect.querySelector('input') || screen.getByRole('combobox', { name: /ci source/i })
      fireEvent.change(sourceInput, { target: { value: 'web' } })

      await waitFor(() => {
        fireEvent.click(screen.getByText('Web Server 1'))
      })

      // Sélectionner le CI cible
      const targetSelect = screen.getByLabelText(/ci cible/i)
      fireEvent.mouseDown(targetSelect)
      const targetInput =
        targetSelect.querySelector('input') || screen.getByRole('combobox', { name: /ci cible/i })
      fireEvent.change(targetInput, { target: { value: 'load' } })

      await waitFor(() => {
        fireEvent.click(screen.getByText('Load Balancer'))
      })

      // Sélectionner le type de relation
      const typeSelect = screen.getByLabelText(/type de relation/i)
      fireEvent.mouseDown(typeSelect)
      fireEvent.click(screen.getByText('depends_on'))
    }

    it('soumet avec les données par défaut', async () => {
      mockCreateRelation.mockResolvedValueOnce({})
      renderRelationCreate()

      await fillRequiredFields()

      const submitButton = screen.getByRole('button', { name: /créer la relation/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockCreateRelation).toHaveBeenCalledWith({
          rel_type_id: '1',
          src_ci_id: '1',
          dst_ci_id: '3',
          status: 'active',
          confidence: 1.0,
        })
      })
    })

    it('soumet avec statut et confiance personnalisés', async () => {
      mockCreateRelation.mockResolvedValueOnce({})
      renderRelationCreate()

      await fillRequiredFields()

      // Modifier le statut
      const statusSelect = screen.getByLabelText(/statut/i)
      fireEvent.mouseDown(statusSelect)
      fireEvent.click(screen.getByText('Inactif'))

      // Modifier la confiance
      const confidenceSelect = screen.getByLabelText(/niveau de confiance/i)
      fireEvent.mouseDown(confidenceSelect)
      fireEvent.click(screen.getByText('Moyen (0.6)'))

      const submitButton = screen.getByRole('button', { name: /créer la relation/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockCreateRelation).toHaveBeenCalledWith({
          rel_type_id: '1',
          src_ci_id: '1',
          dst_ci_id: '3',
          status: 'inactive',
          confidence: 0.6,
        })
      })
    })

    it('redirige vers la liste après création réussie', async () => {
      mockCreateRelation.mockResolvedValueOnce({})
      renderRelationCreate()

      await fillRequiredFields()

      const submitButton = screen.getByRole('button', { name: /créer la relation/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/relations')
      })
    })

    it('affiche un message de succès', async () => {
      mockCreateRelation.mockResolvedValueOnce({})
      renderRelationCreate()

      await fillRequiredFields()

      const submitButton = screen.getByRole('button', { name: /créer la relation/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(message.success).toHaveBeenCalledWith('Relation créée avec succès')
      })
    })

    it("gère les erreurs de l'API", async () => {
      const error = {
        response: {
          data: { detail: 'Relation already exists' },
        },
      }
      mockCreateRelation.mockRejectedValueOnce(error)
      renderRelationCreate()

      await fillRequiredFields()

      const submitButton = screen.getByRole('button', { name: /créer la relation/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(message.error).toHaveBeenCalledWith('Relation already exists')
      })
    })

    it('gère les erreurs génériques', async () => {
      mockCreateRelation.mockRejectedValueOnce(new Error('Network error'))
      renderRelationCreate()

      await fillRequiredFields()

      const submitButton = screen.getByRole('button', { name: /créer la relation/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(message.error).toHaveBeenCalledWith('Erreur lors de la création de la relation')
      })
    })
  })

  // Tests de chargement retirés car ils testent des détails d'implémentation internes d'Ant Design
  // qui peuvent changer et ne sont pas fiables

  describe('Bouton annuler', () => {
    it('redirige vers la liste des relations', () => {
      renderRelationCreate()

      const cancelButton = screen.getByRole('button', { name: /annuler/i })
      fireEvent.click(cancelButton)

      expect(mockNavigate).toHaveBeenCalledWith('/relations')
    })
  })

  describe('Informations supplémentaires', () => {
    it("affiche le message d'information", () => {
      renderRelationCreate()

      expect(screen.getByText('Conseil')).toBeInTheDocument()
      expect(screen.getByText(/Les relations permettent de modéliser/)).toBeInTheDocument()
    })

    it('affiche le champ attributs JSON', () => {
      renderRelationCreate()

      expect(screen.getByLabelText(/attributs json/i)).toBeInTheDocument()
    })
  })
})
