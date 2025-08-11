import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StringEditor } from '../AttributeEditors/StringEditor'
import type { AttributeDefinition } from '@/types/forms'

const mockStringDefinition: AttributeDefinition = {
  id: 'test-string',
  name: 'Test String',
  data_type: 'string',
  is_required: false,
  is_multi: false,
  description: 'Test string attribute',
}

const mockTextDefinition: AttributeDefinition = {
  id: 'test-text',
  name: 'Test Text',
  data_type: 'text',
  is_required: false,
  is_multi: false,
  description: 'Test text attribute',
}

describe('StringEditor', () => {
  const mockOnChange = vi.fn()

  beforeEach(() => {
    mockOnChange.mockClear()
  })

  it('renders input for string type', () => {
    render(<StringEditor definition={mockStringDefinition} value="" onChange={mockOnChange} />)

    const input = screen.getByRole('textbox')
    expect(input).toBeInTheDocument()
    expect(input.tagName).toBe('INPUT')
  })

  it('renders textarea for text type', () => {
    render(<StringEditor definition={mockTextDefinition} value="" onChange={mockOnChange} />)

    const textarea = screen.getByRole('textbox')
    expect(textarea).toBeInTheDocument()
    expect(textarea.tagName).toBe('TEXTAREA')
  })

  it('displays current value', () => {
    const testValue = 'test value'
    render(
      <StringEditor definition={mockStringDefinition} value={testValue} onChange={mockOnChange} />
    )

    const input = screen.getByDisplayValue(testValue)
    expect(input).toBeInTheDocument()
  })

  it('calls onChange when value changes', async () => {
    const user = userEvent.setup()
    render(<StringEditor definition={mockStringDefinition} value="" onChange={mockOnChange} />)

    const input = screen.getByRole('textbox')
    await user.type(input, 'a')

    // Should be called at least once
    expect(mockOnChange).toHaveBeenCalled()
  })

  it('shows placeholder from description', () => {
    render(<StringEditor definition={mockStringDefinition} value="" onChange={mockOnChange} />)

    const input = screen.getByPlaceholderText('Test string attribute')
    expect(input).toBeInTheDocument()
  })

  it('can be disabled', () => {
    render(
      <StringEditor
        definition={mockStringDefinition}
        value=""
        onChange={mockOnChange}
        disabled={true}
      />
    )

    const input = screen.getByRole('textbox')
    expect(input).toBeDisabled()
  })

  it('shows error state', () => {
    render(
      <StringEditor
        definition={mockStringDefinition}
        value=""
        onChange={mockOnChange}
        error="Test error"
      />
    )

    const input = screen.getByRole('textbox')
    expect(input).toHaveClass('ant-input-status-error')
  })
})
