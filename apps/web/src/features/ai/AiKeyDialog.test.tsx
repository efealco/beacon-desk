import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AiKeyDialog } from './AiKeyDialog'

const KEY = 'sk-ant-test-key-not-real'

describe('AiKeyDialog', () => {
  const postMessage = vi.fn()

  beforeEach(() => {
    postMessage.mockClear()
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { controller: { postMessage } },
    })
  })
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker')
    sessionStorage.clear()
    localStorage.clear()
  })

  it('hands the key to the service worker and never writes it to storage', () => {
    const onChanged = vi.fn()
    render(<AiKeyDialog open onClose={() => {}} onChanged={onChanged} />)

    const field = screen.getByLabelText('Anthropic API key')
    expect(field.getAttribute('type')).toBe('password')
    fireEvent.change(field, { target: { value: KEY } })
    fireEvent.click(screen.getByRole('button', { name: 'Use Claude' }))

    expect(postMessage).toHaveBeenCalledWith({ type: 'set-anthropic-key', key: KEY })
    expect(sessionStorage.length).toBe(0)
    expect(localStorage.length).toBe(0)
    expect(document.cookie).not.toContain(KEY)
    expect(onChanged).toHaveBeenCalled()
    expect(screen.queryByDisplayValue(KEY)).toBeNull()
  })

  it('clears the key on request and returns to demo AI', () => {
    render(<AiKeyDialog open onClose={() => {}} onChanged={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Use demo AI' }))
    expect(postMessage).toHaveBeenCalledWith({ type: 'clear-anthropic-key' })
    expect(screen.getByRole('status').textContent).toContain('Demo AI is active.')
  })
})
