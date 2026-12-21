import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Button } from './Button'
import { ToastProvider, useToast } from './Toast'

function Trigger() {
  const toast = useToast()
  return (
    <Button
      onClick={() => toast.toast({ title: 'Ticket created', description: 'Queued for triage.' })}
    >
      Notify
    </Button>
  )
}

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows a toast in the notifications region and can dismiss it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )
    await user.click(screen.getByRole('button', { name: 'Notify' }))

    const region = screen.getByRole('region', { name: 'Notifications' })
    expect(region.textContent).toContain('Ticket created')
    expect(region.textContent).toContain('Queued for triage.')

    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(region.textContent).not.toContain('Ticket created')
  })

  it('dismisses itself after its duration', async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    )
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await user.click(screen.getByRole('button', { name: 'Notify' }))
    expect(screen.getByText('Ticket created')).toBeTruthy()

    await act(async () => {
      vi.advanceTimersByTime(4_100)
    })
    expect(screen.queryByText('Ticket created')).toBeNull()
  })

  it('refuses to render outside a provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Trigger />)).toThrow('useToast must be used inside <ToastProvider>')
    spy.mockRestore()
  })
})
