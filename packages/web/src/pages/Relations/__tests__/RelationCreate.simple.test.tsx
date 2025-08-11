import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { RelationCreate } from '../RelationCreate'

// Mocks simples
vi.mock('@/hooks/useCIs', () => ({
  useCIs: () => ({ data: { data: [] }, isLoading: false }),
}))

vi.mock('@/hooks/useRelations', () => ({
  useRelationTypes: () => ({ data: [], isLoading: false }),
  useCreateRelation: () => ({ mutateAsync: vi.fn(), isPending: false }),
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
        <RelationCreate />
      </BrowserRouter>
    </QueryClientProvider>
  )
}

describe('RelationCreate - Tests simples', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('affiche les éléments de base du composant', () => {
    renderComponent()
    
    expect(screen.getByText('Créer une nouvelle relation')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retour/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /créer la relation/i })).toBeInTheDocument()
  })

  it('navigue vers la page précédente quand on clique sur Retour', () => {
    renderComponent()
    
    const backButton = screen.getByRole('button', { name: /retour/i })
    fireEvent.click(backButton)
    
    expect(mockNavigate).toHaveBeenCalledWith('/relations')
  })

  it('navigue vers la page précédente quand on clique sur Annuler', () => {
    renderComponent()
    
    const cancelButton = screen.getByRole('button', { name: /annuler/i })
    fireEvent.click(cancelButton)
    
    expect(mockNavigate).toHaveBeenCalledWith('/relations')
  })

  it('affiche les champs de formulaire requis', () => {
    renderComponent()
    
    expect(screen.getByLabelText(/ci source/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/ci cible/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/type de relation/i)).toBeInTheDocument()
  })

  it('affiche le breadcrumb correct', () => {
    renderComponent()
    
    expect(screen.getByText('Relations')).toBeInTheDocument()
    expect(screen.getByText('Créer')).toBeInTheDocument()
  })
})