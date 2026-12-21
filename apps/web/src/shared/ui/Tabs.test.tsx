import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Tabs } from './Tabs'

const items = [
  { id: 'browser', label: 'Browser', content: <p>Runs in a worker</p> },
  { id: 'server', label: 'Server', content: <p>Runs on Node</p> },
  { id: 'both', label: 'Both', content: <p>Same code</p> },
]

describe('Tabs', () => {
  it('shows the default panel and labels it with its tab', () => {
    render(<Tabs label="Runtimes" items={items} />)

    const tab = screen.getByRole('tab', { name: 'Browser' })
    expect(tab.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel', { name: 'Browser' }).textContent).toContain(
      'Runs in a worker',
    )
    expect(screen.getByRole('tablist', { name: 'Runtimes' })).toBeTruthy()
  })

  it('switches panels on click and with arrow keys, wrapping around', async () => {
    const user = userEvent.setup()
    render(<Tabs label="Runtimes" items={items} />)

    await user.click(screen.getByRole('tab', { name: 'Server' }))
    expect(screen.getByRole('tabpanel', { name: 'Server' }).textContent).toContain('Runs on Node')

    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Both' }))
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Browser' }).getAttribute('aria-selected')).toBe('true')
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Both' }).getAttribute('aria-selected')).toBe('true')
  })

  it('keeps only the selected tab in the tab order', () => {
    render(<Tabs label="Runtimes" items={items} defaultValue="server" />)
    expect(screen.getByRole('tab', { name: 'Server' }).getAttribute('tabindex')).toBe('0')
    expect(screen.getByRole('tab', { name: 'Browser' }).getAttribute('tabindex')).toBe('-1')
  })
})
