import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { CICreate } from '../CICreate'

// Mocks simples
vi.mock('@/hooks/useCIs', () => ({
  useCIClasses: () => ({ data: [], isLoading: false }),
  useCIEnvironments: () => ({ data: [], isLoading: false }),
  useCreateCI: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@/components/Forms', () => ({
  FormBuilder: () => <div data-testid="form-builder">Form Builder Mock</div>,
}))

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

const renderComponent = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <CICreate />
      </BrowserRouter>
    </QueryClientProvider>
  )
}

describe('CICreate - Tests simples', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('affiche les éléments de base du composant', () => {
    renderComponent()
    
    expect(screen.getByText('Créer un nouveau CI')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retour/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /créer le ci/i })).toBeInTheDocument()
  })

  it('navigue vers la page précédente quand on clique sur Retour', () => {
    renderComponent()
    
    const backButton = screen.getByRole('button', { name: /retour/i })
    fireEvent.click(backButton)
    
    expect(mockNavigate).toHaveBeenCalledWith('/ci')
  })

  it('navigue vers la page précédente quand on clique sur Annuler', () => {
    renderComponent()
    
    const cancelButton = screen.getByRole('button', { name: /annuler/i })
    fireEvent.click(cancelButton)
    
    expect(mockNavigate).toHaveBeenCalledWith('/ci')
  })

  it('affiche les champs de formulaire requis', () => {
    renderComponent()
    
    expect(screen.getByText('Sélectionner une classe')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Nom du CI')).toBeInTheDocument()
  })
})