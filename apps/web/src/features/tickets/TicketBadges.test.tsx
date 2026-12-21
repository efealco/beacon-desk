import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TicketPriorityBadge, TicketStatusBadge } from './TicketBadges'

describe('ticket badges', () => {
  it('renders status and priority with a tone', () => {
    render(
      <>
        <TicketStatusBadge status="new" />
        <TicketPriorityBadge priority="urgent" />
      </>,
    )
    expect(screen.getByText('new').className).toContain('text-info')
    expect(screen.getByText('urgent').className).toContain('text-danger')
  })
})
