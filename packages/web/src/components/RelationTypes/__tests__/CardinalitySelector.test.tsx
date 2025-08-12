import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { CardinalitySelector } from '../CardinalitySelector'

describe('CardinalitySelector', () => {
  it('should render all cardinality options', () => {
    render(<CardinalitySelector />)

    expect(screen.getByText('Un à Un')).toBeInTheDocument()
    expect(screen.getByText('(1:1)')).toBeInTheDocument()
    expect(screen.getByText('Un à Plusieurs')).toBeInTheDocument()
    expect(screen.getByText('(1:N)')).toBeInTheDocument()
    expect(screen.getByText('Plusieurs à Plusieurs')).toBeInTheDocument()
    expect(screen.getByText('(N:M)')).toBeInTheDocument()
  })

  it('should display descriptions for each option', () => {
    render(<CardinalitySelector />)

    expect(
      screen.getByText('Une instance source vers une instance destination')
    ).toBeInTheDocument()
    expect(
      screen.getByText('Une instance source vers plusieurs instances destination')
    ).toBeInTheDocument()
    expect(
      screen.getByText('Plusieurs instances source vers plusieurs instances destination')
    ).toBeInTheDocument()
  })

  it('should select the correct value when passed', () => {
    render(<CardinalitySelector value="1:N" />)

    const oneToManyRadio = screen.getByRole('radio', { name: /Un à Plusieurs/i })
    expect(oneToManyRadio).toBeChecked()
  })

  it('should call onChange when a different option is selected', () => {
    const handleChange = vi.fn()
    render(<CardinalitySelector value="1:1" onChange={handleChange} />)

    const oneToManyRadio = screen.getByRole('radio', { name: /Un à Plusieurs/i })
    fireEvent.click(oneToManyRadio)

    expect(handleChange).toHaveBeenCalledWith('1:N')
  })

  it('should be disabled when disabled prop is true', () => {
    render(<CardinalitySelector disabled={true} />)

    const radios = screen.getAllByRole('radio')
    radios.forEach((radio) => {
      expect(radio).toBeDisabled()
    })
  })

  it('should not call onChange when disabled', () => {
    const handleChange = vi.fn()
    render(<CardinalitySelector value="1:1" onChange={handleChange} disabled={true} />)

    const oneToManyRadio = screen.getByRole('radio', { name: /Un à Plusieurs/i })
    fireEvent.click(oneToManyRadio)

    expect(handleChange).not.toHaveBeenCalled()
  })
})
