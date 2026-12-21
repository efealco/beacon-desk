import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from './Dialog'

function Harness({ onClose = () => {} }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open form
      </button>
      <Dialog
        open={open}
        title="Create something"
        description="Fill in the details."
        onClose={() => {
          onClose()
          setOpen(false)
        }}
      >
        <input aria-label="Name" />
      </Dialog>
    </>
  )
}

describe('Dialog', () => {
  it('is labelled by its title and description, and shows its content when open', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Open form' }))

    const dialog = screen.getByRole('dialog', { name: 'Create something' })
    const describedBy = dialog.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(describedBy)?.textContent).toBe('Fill in the details.')
    expect(screen.getByLabelText('Name')).toBeTruthy()
  })

  it('closes from the close button and reports it to the parent', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Open form' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByLabelText('Name')).toBeNull()
  })

  it('returns focus to the element that opened it', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Open form' })
    await user.click(opener)
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(document.activeElement).toBe(opener)
  })
})
