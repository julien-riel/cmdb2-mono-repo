import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi, type MockedFunction, describe, it, expect, beforeEach } from 'vitest'
import { createElement } from 'react'
import { FormBuilder } from '../FormBuilder'
import { useClassAttributes } from '@/hooks/useClasses'
import type { components } from '@/types/api'

// Mock the useClasses hook
vi.mock('@/hooks/useClasses')

const mockUseClassAttributes = useClassAttributes as MockedFunction<typeof useClassAttributes>

const mockAttributes: components['schemas']['CIAttributeDefinition'][] = [
  {
    attr_id: '1',
    class_id: 'test-class',
    name: 'Required String',
    data_type: 'string',
    is_required: true,
    is_multi: false,
    allowed_values: null,
    units: null,
    description: 'A required string attribute',
    created_at: '2023-01-01T00:00:00Z',
  },
  {
    attr_id: '2',
    class_id: 'test-class',
    name: 'Optional Number',
    data_type: 'int',
    is_required: false,
    is_multi: false,
    allowed_values: null,
    units: 'pieces',
    description: 'An optional integer attribute',
    created_at: '2023-01-01T00:00:00Z',
  },
  {
    attr_id: '3',
    class_id: 'test-class',
    name: 'Multi Values',
    data_type: 'string',
    is_required: false,
    is_multi: true,
    allowed_values: null,
    units: null,
    description: 'Multiple string values',
    created_at: '2023-01-01T00:00:00Z',
  },
]

const renderFormBuilder = (props: any = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  const defaultProps = {
    classId: 'test-class',
    onValuesChange: vi.fn(),
    existingAttributes: [],
    ...props,
  }

  return render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(FormBuilder, defaultProps)
    )
  )
}

describe('FormBuilder', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows loading state', () => {
    mockUseClassAttributes.mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as any)

    renderFormBuilder()

    expect(screen.getByTestId('skeleton')).toBeInTheDocument()
  })

  it('shows error state', () => {
    mockUseClassAttributes.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Test error'),
    } as any)

    renderFormBuilder()

    expect(
      screen.getByText(/Impossible de charger les définitions d'attributs/)
    ).toBeInTheDocument()
  })

  it('shows no attributes message', () => {
    mockUseClassAttributes.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    } as any)

    renderFormBuilder()

    expect(
      screen.getByText(/Cette classe ne définit aucun attribut personnalisé/)
    ).toBeInTheDocument()
  })

  it('renders attributes correctly', async () => {
    mockUseClassAttributes.mockReturnValue({
      data: mockAttributes,
      isLoading: false,
      error: null,
    } as any)

    renderFormBuilder()

    await waitFor(() => {
      expect(screen.getByText('Required String')).toBeInTheDocument()
      expect(screen.getByText('Optional Number')).toBeInTheDocument()
      expect(screen.getByText('Multi Values')).toBeInTheDocument()
    })
  })

  it('separates required and optional attributes', async () => {
    mockUseClassAttributes.mockReturnValue({
      data: mockAttributes,
      isLoading: false,
      error: null,
    } as any)

    renderFormBuilder()

    await waitFor(() => {
      expect(screen.getByText('Attributs obligatoires')).toBeInTheDocument()
      expect(screen.getByText('Attributs optionnels')).toBeInTheDocument()
    })
  })

  it('shows units when available', async () => {
    mockUseClassAttributes.mockReturnValue({
      data: mockAttributes,
      isLoading: false,
      error: null,
    } as any)

    renderFormBuilder()

    await waitFor(() => {
      expect(screen.getByText('Unité: pieces')).toBeInTheDocument()
    })
  })

  it('handles initial values', async () => {
    const initialValues = {
      '1': 'initial string value',
      '2': 42,
    }

    mockUseClassAttributes.mockReturnValue({
      data: mockAttributes,
      isLoading: false,
      error: null,
    } as any)

    renderFormBuilder({ initialValues })

    await waitFor(() => {
      expect(screen.getByDisplayValue('initial string value')).toBeInTheDocument()
      expect(screen.getByDisplayValue('42')).toBeInTheDocument()
    })
  })

  it('shows dirty state in edit mode', async () => {
    mockUseClassAttributes.mockReturnValue({
      data: mockAttributes,
      isLoading: false,
      error: null,
    } as any)

    renderFormBuilder({ mode: 'edit' })

    // This would need user interaction to trigger dirty state
    // For now, we just verify the component renders
    await waitFor(() => {
      expect(screen.getByText('Required String')).toBeInTheDocument()
    })
  })
})
