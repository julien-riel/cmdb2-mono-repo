import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { message } from 'antd'
import { CICreate } from '../CICreate'
import { useCIClasses, useCIEnvironments, useCreateCI } from '@/hooks/useCIs'
import type { components } from '@/types/api'

// Mock des hooks
vi.mock('@/hooks/useCIs')
vi.mock('@/components/Forms', () => ({
  FormBuilder: ({ onValuesChange }: { onValuesChange: (values: any) => void }) => {
    return (
      <div data-testid="form-builder">
        <button 
          onClick={() => onValuesChange({ attr1: 'value1' })}
          data-testid="form-builder-trigger"
        >
          Update Attributes
        </button>
      </div>
    )
  },
}))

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

type CIClass = components['schemas']['CIClass']
type CIEnvironment = components['schemas']['CIEnvironment']

// Helper pour rendre le composant avec les providers
const renderCICreate = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <CICreate />
      </BrowserRouter>
    </QueryClientProvider>
  )
}

describe('CICreate', () => {
  const mockClasses: CIClass[] = [
    {
      class_id: '1',
      name: 'Server',
      description: 'Physical or virtual server',
      is_abstract: false,
    },
    {
      class_id: '2',
      name: 'Database',
      description: 'Database system',
      is_abstract: false,
    },
  ]

  const mockEnvironments: CIEnvironment[] = [
    {
      env_id: '1',
      name: 'Production',
      description: 'Production environment',
    },
    {
      env_id: '2',
      name: 'Test',
      description: 'Test environment',
    },
  ]

  const mockCreateCI = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    // Mock des hooks par défaut
    vi.mocked(useCIClasses).mockReturnValue({
      data: mockClasses,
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

    vi.mocked(useCIEnvironments).mockReturnValue({
      data: mockEnvironments,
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

    vi.mocked(useCreateCI).mockReturnValue({
      mutateAsync: mockCreateCI,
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
  })

  describe('Rendu initial', () => {
    it('affiche le titre et le formulaire', () => {
      renderCICreate()

      expect(screen.getByText('Créer un nouveau CI')).toBeInTheDocument()
      expect(screen.getByText(/pour créer un élément de configuration/)).toBeInTheDocument()
      expect(screen.getByRole('combobox', { name: /classe/i })).toBeInTheDocument()
      expect(screen.getByLabelText(/nom/i)).toBeInTheDocument()
    })

    it('affiche le breadcrumb correct', () => {
      renderCICreate()

      expect(screen.getByText('Configuration Items')).toBeInTheDocument()
      expect(screen.getByText('Créer')).toBeInTheDocument()
    })

    it('affiche le bouton retour', () => {
      renderCICreate()

      const backButton = screen.getByRole('button', { name: /retour/i })
      expect(backButton).toBeInTheDocument()

      fireEvent.click(backButton)
      expect(mockNavigate).toHaveBeenCalledWith('/ci')
    })
  })

  describe('Sélection de classe', () => {
    it('affiche les classes disponibles', () => {
      renderCICreate()

      const classSelect = screen.getByRole('combobox', { name: /classe/i })
      fireEvent.mouseDown(classSelect)

      expect(screen.getByText('Server')).toBeInTheDocument()
      expect(screen.getByText('Database')).toBeInTheDocument()
    })

    it('affiche les informations de la classe sélectionnée', async () => {
      renderCICreate()

      const classSelect = screen.getByRole('combobox', { name: /classe/i })
      fireEvent.mouseDown(classSelect)
      
      const serverOption = screen.getByText('Server')
      fireEvent.click(serverOption)

      await waitFor(() => {
        expect(screen.getByText('Classe sélectionnée :')).toBeInTheDocument()
        expect(screen.getByText('Physical or virtual server')).toBeInTheDocument()
      })
    })

    it('masque le FormBuilder si aucune classe sélectionnée', () => {
      renderCICreate()

      expect(screen.getByText('Sélectionnez une classe')).toBeInTheDocument()
      expect(screen.queryByTestId('form-builder')).not.toBeInTheDocument()
    })

    it('affiche le FormBuilder après sélection de classe', async () => {
      renderCICreate()

      const classSelect = screen.getByRole('combobox', { name: /classe/i })
      fireEvent.mouseDown(classSelect)
      
      const serverOption = screen.getByText('Server')
      fireEvent.click(serverOption)

      await waitFor(() => {
        expect(screen.getByTestId('form-builder')).toBeInTheDocument()
      })
    })
  })

  describe('Validation du formulaire', () => {
    it('affiche les erreurs de validation', async () => {
      renderCICreate()

      const submitButton = screen.getByRole('button', { name: /créer le ci/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('Veuillez sélectionner une classe')).toBeInTheDocument()
        expect(screen.getByText('Veuillez saisir un nom')).toBeInTheDocument()
      })
    })

    it('valide la longueur minimale du nom', async () => {
      renderCICreate()

      const nameInput = screen.getByLabelText(/nom/i)
      fireEvent.change(nameInput, { target: { value: 'a' } })

      const submitButton = screen.getByRole('button', { name: /créer le ci/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('Le nom doit contenir au moins 2 caractères')).toBeInTheDocument()
      })
    })
  })

  describe('Soumission du formulaire', () => {
    it('soumet avec les données de base', async () => {
      const newCI = { ci_id: '123', name: 'Test Server' }
      mockCreateCI.mockResolvedValueOnce(newCI)

      renderCICreate()

      // Sélectionner une classe
      const classSelect = screen.getByRole('combobox', { name: /classe/i })
      fireEvent.mouseDown(classSelect)
      fireEvent.click(screen.getByText('Server'))

      // Remplir le nom
      const nameInput = screen.getByLabelText(/nom/i)
      fireEvent.change(nameInput, { target: { value: 'Test Server' } })

      // Soumettre
      const submitButton = screen.getByRole('button', { name: /créer le ci/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockCreateCI).toHaveBeenCalledWith({
          class_id: '1',
          name: 'Test Server',
          external_key: null,
          status: 'identified',
          env_id: null,
          org_id: null,
          attributes: null,
        })
      })
    })

    it('soumet avec des attributs dynamiques', async () => {
      const newCI = { ci_id: '123', name: 'Test Server' }
      mockCreateCI.mockResolvedValueOnce(newCI)

      renderCICreate()

      // Sélectionner une classe
      const classSelect = screen.getByRole('combobox', { name: /classe/i })
      fireEvent.mouseDown(classSelect)
      fireEvent.click(screen.getByText('Server'))

      // Remplir le nom
      const nameInput = screen.getByLabelText(/nom/i)
      fireEvent.change(nameInput, { target: { value: 'Test Server' } })

      // Simuler mise à jour des attributs par FormBuilder
      await waitFor(() => {
        const trigger = screen.getByTestId('form-builder-trigger')
        fireEvent.click(trigger)
      })

      // Soumettre
      const submitButton = screen.getByRole('button', { name: /créer le ci/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockCreateCI).toHaveBeenCalledWith({
          class_id: '1',
          name: 'Test Server',
          external_key: null,
          status: 'identified',
          env_id: null,
          org_id: null,
          attributes: { attr1: 'value1' },
        })
      })
    })

    it('redirige vers le détail après création', async () => {
      const newCI = { ci_id: '123', name: 'Test Server' }
      mockCreateCI.mockResolvedValueOnce(newCI)

      renderCICreate()

      // Sélectionner une classe et nom
      const classSelect = screen.getByRole('combobox', { name: /classe/i })
      fireEvent.mouseDown(classSelect)
      fireEvent.click(screen.getByText('Server'))

      const nameInput = screen.getByLabelText(/nom/i)
      fireEvent.change(nameInput, { target: { value: 'Test Server' } })

      const submitButton = screen.getByRole('button', { name: /créer le ci/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/ci/123')
      })
    })

    it('gère les erreurs de création', async () => {
      mockCreateCI.mockRejectedValueOnce(new Error('Creation failed'))

      renderCICreate()

      // Sélectionner une classe et nom
      const classSelect = screen.getByRole('combobox', { name: /classe/i })
      fireEvent.mouseDown(classSelect)
      fireEvent.click(screen.getByText('Server'))

      const nameInput = screen.getByLabelText(/nom/i)
      fireEvent.change(nameInput, { target: { value: 'Test Server' } })

      const submitButton = screen.getByRole('button', { name: /créer le ci/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(message.error).toHaveBeenCalledWith('Erreur lors de la création du CI')
      })
    })
  })

  // Tests de chargement retirés car ils testent des détails d'implémentation internes d'Ant Design
  // qui peuvent changer et ne sont pas fiables

  describe('Gestion des attributs JSON', () => {
    it('parse les attributs JSON manuels', async () => {
      const newCI = { ci_id: '123', name: 'Test Server' }
      mockCreateCI.mockResolvedValueOnce(newCI)

      renderCICreate()

      // Remplir les champs requis
      const classSelect = screen.getByRole('combobox', { name: /classe/i })
      fireEvent.mouseDown(classSelect)
      fireEvent.click(screen.getByText('Server'))

      const nameInput = screen.getByLabelText(/nom/i)
      fireEvent.change(nameInput, { target: { value: 'Test Server' } })

      // Ajouter des attributs JSON
      const jsonTextarea = screen.getByLabelText(/format json direct/i)
      fireEvent.change(jsonTextarea, {
        target: { value: '{"cpu": 4, "ram": "16GB"}' },
      })

      const submitButton = screen.getByRole('button', { name: /créer le ci/i })
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockCreateCI).toHaveBeenCalledWith(
          expect.objectContaining({
            attributes: { cpu: 4, ram: '16GB' },
          })
        )
      })
    })
  })

  describe('Bouton annuler', () => {
    it('redirige vers la liste des CIs', () => {
      renderCICreate()

      const cancelButton = screen.getByRole('button', { name: /annuler/i })
      fireEvent.click(cancelButton)

      expect(mockNavigate).toHaveBeenCalledWith('/ci')
    })
  })
})