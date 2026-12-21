import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DropdownMenu, type MenuEntry } from './DropdownMenu'

function setup(items: readonly MenuEntry[]) {
  const user = userEvent.setup()
  render(
    <>
      <p>Outside</p>
      <DropdownMenu label="Account menu" trigger={<span>AN</span>} items={items} />
    </>,
  )
  return { user, trigger: screen.getByRole('button', { name: 'Account menu' }) }
}

describe('DropdownMenu', () => {
  it('opens on click and focuses the first item', async () => {
    const { user, trigger } = setup([
      { label: 'Profile', onSelect: () => {} },
      { label: 'Sign out', onSelect: () => {}, danger: true },
    ])
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    await user.click(trigger)

    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Profile' }))
  })

  it('moves between items with arrow keys, wrapping at the ends', async () => {
    const { user } = setup([
      { label: 'One', onSelect: () => {} },
      { label: 'Two', onSelect: () => {} },
      { label: 'Three', onSelect: () => {} },
    ])
    await user.click(screen.getByRole('button', { name: 'Account menu' }))

    await user.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Two' }))
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Three' }))
    await user.keyboard('{Home}')
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'One' }))
    await user.keyboard('{End}')
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Three' }))
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    const { user, trigger } = setup([{ label: 'One', onSelect: () => {} }])
    await user.click(trigger)
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('closes on a press outside the menu', async () => {
    const { user, trigger } = setup([{ label: 'One', onSelect: () => {} }])
    await user.click(trigger)
    await user.click(screen.getByText('Outside'))

    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('runs the selected action and closes', async () => {
    const onSelect = vi.fn()
    const { user } = setup([{ label: 'Reset demo data', onSelect }])
    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    await user.click(screen.getByRole('menuitem', { name: 'Reset demo data' }))

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('exposes radio items with their checked state', async () => {
    const { user } = setup([
      { label: 'Light', checked: false, onSelect: () => {} },
      { label: 'Dark', checked: true, onSelect: () => {} },
    ])
    await user.click(screen.getByRole('button', { name: 'Account menu' }))

    expect(screen.getByRole('menuitemradio', { name: 'Dark' }).getAttribute('aria-checked')).toBe(
      'true',
    )
    expect(screen.getByRole('menuitemradio', { name: 'Light' }).getAttribute('aria-checked')).toBe(
      'false',
    )
    expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: 'Dark' }))
  })
})
