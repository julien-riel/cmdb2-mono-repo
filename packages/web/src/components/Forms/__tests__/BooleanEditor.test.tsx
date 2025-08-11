import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BooleanEditor } from '../AttributeEditors/BooleanEditor'
import type { AttributeDefinition } from '@/types/forms'

const mockBoolDefinition: AttributeDefinition = {
  id: 'test-bool',
  name: 'Test Boolean',
  data_type: 'bool',
  is_required: false,
  is_multi: false,
  description: 'Test boolean attribute',
}

describe('BooleanEditor', () => {
  const mockOnChange = vi.fn()

  beforeEach(() => {
    mockOnChange.mockClear()
  })

  it('renders switch component', () => {
    render(<BooleanEditor definition={mockBoolDefinition} value={false} onChange={mockOnChange} />)

    const switchElement = screen.getByRole('switch')
    expect(switchElement).toBeInTheDocument()
  })

  it('displays current value', () => {
    render(<BooleanEditor definition={mockBoolDefinition} value={true} onChange={mockOnChange} />)

    const switchElement = screen.getByRole('switch')
    expect(switchElement).toBeChecked()
  })

  it('calls onChange when value changes', async () => {
    const user = userEvent.setup()
    render(<BooleanEditor definition={mockBoolDefinition} value={false} onChange={mockOnChange} />)

    const switchElement = screen.getByRole('switch')
    await user.click(switchElement)

    expect(mockOnChange).toHaveBeenCalledWith(true)
  })

  it('can be disabled', () => {
    render(
      <BooleanEditor
        definition={mockBoolDefinition}
        value={false}
        onChange={mockOnChange}
        disabled={true}
      />
    )

    const switchElement = screen.getByRole('switch')
    expect(switchElement).toBeDisabled()
  })

  it('shows description', () => {
    render(<BooleanEditor definition={mockBoolDefinition} value={false} onChange={mockOnChange} />)

    expect(screen.getByText('Test boolean attribute')).toBeInTheDocument()
  })

  it('shows error message', () => {
    render(
      <BooleanEditor
        definition={mockBoolDefinition}
        value={false}
        onChange={mockOnChange}
        error="Test error"
      />
    )

    expect(screen.getByText('Test error')).toBeInTheDocument()
  })

  it('handles null/undefined values as false', () => {
    render(<BooleanEditor definition={mockBoolDefinition} value={null} onChange={mockOnChange} />)

    const switchElement = screen.getByRole('switch')
    expect(switchElement).not.toBeChecked()
  })
})
