import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { CIEdit } from '../CIEdit'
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

const mockUseCI = useCIsHooks.useCI as any
const mockUseCIClasses = useCIsHooks.useCIClasses as any
const mockUseCIEnvironments = useCIsHooks.useCIEnvironments as any
const mockUseUpdateCI = useCIsHooks.useUpdateCI as any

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
    },
  ],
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

describe('CIEdit', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // Mock useParams to return a CI ID
    mockUseParams.mockReturnValue({ id: '1' })

    // Mock hooks
    mockUseCI.mockReturnValue({
      data: mockCI,
      isLoading: false,
      error: null,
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

    mockUseUpdateCI.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    })
  })

  it('should render edit form with pre-filled data', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByText('Modifier Test CI')).toBeInTheDocument()
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
      expect(screen.getByDisplayValue('test-ci')).toBeInTheDocument()
    })
  })

  it('should display loading state', () => {
    mockUseCI.mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
    })

    render(<CIEdit />, { wrapper: createWrapper() })

    expect(document.querySelector('.ant-skeleton')).toBeInTheDocument()
  })

  it('should display error state when CI not found', () => {
    mockUseCI.mockReturnValue({
      data: null,
      isLoading: false,
      error: new Error('CI not found'),
    })

    render(<CIEdit />, { wrapper: createWrapper() })

    expect(screen.getByText(/impossible de charger/i)).toBeInTheDocument()
  })

  it('should have class dropdown disabled', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    const classSelect = screen.getByRole('combobox', { name: '* Classe' })
    expect(classSelect).toBeDisabled()
  })

  it('should display class restriction notice', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    expect(
      screen.getByText('La classe ne peut pas être modifiée après la création du CI.')
    ).toBeInTheDocument()
  })

  it('should render all form fields', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    expect(screen.getByRole('combobox', { name: '* Classe' })).toBeInTheDocument()
    expect(screen.getByLabelText(/nom/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/clé externe/i)).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Statut' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Environnement' })).toBeInTheDocument()
    expect(screen.getByLabelText(/id organisation/i)).toBeInTheDocument()
  })

  it('should render action buttons', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    expect(screen.getByText('Sauvegarder')).toBeInTheDocument()
    expect(screen.getByText('Annuler')).toBeInTheDocument()
    expect(screen.getByText('Retour')).toBeInTheDocument()
  })

  it('should navigate back to detail page when back button is clicked', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    const backButton = screen.getByText('Retour')
    fireEvent.click(backButton)
    expect(mockNavigate).toHaveBeenCalledWith('/ci/1')
  })

  it('should navigate back to detail page when cancel button is clicked', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    const cancelButton = screen.getByText('Annuler')
    fireEvent.click(cancelButton)
    expect(mockNavigate).toHaveBeenCalledWith('/ci/1')
  })

  it('should display breadcrumb navigation', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    expect(screen.getByText('Configuration Items')).toBeInTheDocument()
    expect(screen.getByText('Test CI')).toBeInTheDocument()
    expect(screen.getByText('Modifier')).toBeInTheDocument()
  })

  it('should display selected class information', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    expect(screen.getByText('Classe sélectionnée :')).toBeInTheDocument()
    expect(screen.getAllByText('VirtualMachine').length).toBeGreaterThan(0)
    expect(screen.getByText('Virtual machine class')).toBeInTheDocument()
  })

  it('should display attributes JSON textarea', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    expect(screen.getByLabelText(/attributs json/i)).toBeInTheDocument()
    expect(
      screen.getByText('Vous pouvez modifier les attributs existants au format JSON.')
    ).toBeInTheDocument()
  })

  it('should handle form submission', async () => {
    const mockMutateAsync = vi.fn().mockResolvedValue({})
    mockUseUpdateCI.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    })

    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    // Update the name
    const nameInput = screen.getByLabelText(/nom/i)
    fireEvent.change(nameInput, { target: { value: 'Updated CI' } })

    // Submit the form
    const submitButton = screen.getByRole('button', { name: /Sauvegarder/i })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        id: '1',
        data: expect.objectContaining({
          name: 'Updated CI',
        }),
      })
    })
  })

  it('should validate required fields', async () => {
    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    // Clear the name field
    const nameInput = screen.getByLabelText(/nom/i)
    fireEvent.change(nameInput, { target: { value: '' } })

    // Try to submit
    const submitButton = screen.getByRole('button', { name: /Sauvegarder/i })
    fireEvent.click(submitButton)

    // Should show validation error
    await waitFor(() => {
      expect(screen.getByText('Veuillez saisir un nom')).toBeInTheDocument()
    })
  })

  it('should handle attributes JSON parsing error', async () => {
    const mockMutateAsync = vi.fn()
    mockUseUpdateCI.mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    })

    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(screen.getByDisplayValue('Test CI')).toBeInTheDocument()
    })

    // Enter invalid JSON in attributes field
    const attributesInput = screen.getByLabelText(/attributs json/i)
    await act(async () => {
      fireEvent.change(attributesInput, { target: { value: 'invalid json' } })
    })

    // Submit the form
    const submitButton = screen.getByRole('button', { name: /Sauvegarder/i })
    await act(async () => {
      fireEvent.click(submitButton)
    })

    // Wait a bit to ensure async operations complete
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100))
    })

    // Should not call mutateAsync due to JSON error
    expect(mockMutateAsync).not.toHaveBeenCalled()
  })

  it('should show loading state during submission', async () => {
    mockUseUpdateCI.mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: true,
    })

    render(<CIEdit />, { wrapper: createWrapper() })

    await waitFor(() => {
      const submitButton = screen.getByRole('button', { name: /Sauvegarder/i })
      expect(submitButton).toBeDisabled()
    })
  })
})
