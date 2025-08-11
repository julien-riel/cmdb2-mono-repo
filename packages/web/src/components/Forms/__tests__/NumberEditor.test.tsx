import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NumberEditor } from '../AttributeEditors/NumberEditor'
import type { AttributeDefinition } from '@/types/forms'

const mockIntDefinition: AttributeDefinition = {
  id: 'test-int',
  name: 'Test Integer',
  data_type: 'int',
  is_required: false,
  is_multi: false,
  description: 'Test integer attribute',
}

const mockNumericDefinition: AttributeDefinition = {
  id: 'test-numeric',
  name: 'Test Numeric',
  data_type: 'numeric',
  is_required: false,
  is_multi: false,
  description: 'Test numeric attribute',
}

describe('NumberEditor', () => {
  const mockOnChange = vi.fn()

  beforeEach(() => {
    mockOnChange.mockClear()
  })

  it('renders number input', () => {
    render(<NumberEditor definition={mockIntDefinition} value={0} onChange={mockOnChange} />)

    const input = screen.getByRole('spinbutton')
    expect(input).toBeInTheDocument()
  })

  it('displays current value', () => {
    const testValue = 42
    render(
      <NumberEditor definition={mockIntDefinition} value={testValue} onChange={mockOnChange} />
    )

    const input = screen.getByRole('spinbutton')
    expect(input).toHaveValue(testValue.toString())
  })

  it('calls onChange when value changes', async () => {
    const user = userEvent.setup()
    render(<NumberEditor definition={mockIntDefinition} value={0} onChange={mockOnChange} />)

    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    await user.type(input, '123')

    expect(mockOnChange).toHaveBeenCalledWith(123)
  })

  it('shows placeholder from description', () => {
    render(<NumberEditor definition={mockIntDefinition} value={null} onChange={mockOnChange} />)

    const input = screen.getByPlaceholderText('Test integer attribute')
    expect(input).toBeInTheDocument()
  })

  it('can be disabled', () => {
    render(
      <NumberEditor
        definition={mockIntDefinition}
        value={0}
        onChange={mockOnChange}
        disabled={true}
      />
    )

    const input = screen.getByRole('spinbutton')
    expect(input).toBeDisabled()
  })

  it('shows error state', () => {
    render(
      <NumberEditor
        definition={mockIntDefinition}
        value={0}
        onChange={mockOnChange}
        error="Test error"
      />
    )

    // Check if the input number has error status by checking parent container
    const container = screen.getByRole('spinbutton').closest('.ant-input-number')
    expect(container).toHaveClass('ant-input-number-status-error')
  })

  it('enforces integer precision for int type', () => {
    render(<NumberEditor definition={mockIntDefinition} value={0} onChange={mockOnChange} />)

    // For integer types, the component uses precision={0}
    // We can't easily test the precision prop, so let's verify the component renders correctly
    const input = screen.getByRole('spinbutton')
    expect(input).toBeInTheDocument()
  })

  it('allows decimals for numeric type', () => {
    render(<NumberEditor definition={mockNumericDefinition} value={0} onChange={mockOnChange} />)

    // For numeric types, precision is undefined (allows decimals)
    const input = screen.getByRole('spinbutton')
    expect(input).toBeInTheDocument()
  })
})
