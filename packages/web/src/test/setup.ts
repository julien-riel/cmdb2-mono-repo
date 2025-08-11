import '@testing-library/jest-dom'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll, afterAll, vi } from 'vitest'

// Mock window.matchMedia pour Ant Design
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
    }),
  })

  // Mock ResizeObserver
  global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  // Mock scrollTo
  window.scrollTo = () => {}

  // Mock getComputedStyle for Ant Design Table
  window.getComputedStyle = () => {
    return {
      getPropertyValue: () => '',
      width: '100px',
      height: '100px',
      paddingLeft: '0px',
      paddingRight: '0px',
      marginLeft: '0px',
      marginRight: '0px',
      borderLeftWidth: '0px',
      borderRightWidth: '0px',
    } as unknown as CSSStyleDeclaration
  }
})

afterEach(() => {
  cleanup()
  // Clear all timers
  vi.clearAllTimers()
  // Clear all mocks
  vi.clearAllMocks()
})

afterAll(() => {
  // Force cleanup of any remaining timers or intervals
  vi.useRealTimers()
})
