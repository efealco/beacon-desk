import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SlaBadge } from './SlaBadge'
import type { TicketSlaDto } from './sla-view'

const far = '2999-01-01T00:00:00.000Z'
const past = '2000-01-01T00:00:00.000Z'

describe('SlaBadge', () => {
  it('shows the most urgent state and the time left', () => {
    const sla: TicketSlaDto = {
      firstResponse: { state: 'breached', dueAt: past, completedAt: null },
      resolution: { state: 'on_track', dueAt: far, completedAt: null },
    }
    render(<SlaBadge sla={sla} />)
    expect(screen.getByText('SLA · Breached')).toBeTruthy()
    expect(screen.getByText(/overdue by/)).toBeTruthy()
  })

  it('omits the timing for completed targets', () => {
    const sla: TicketSlaDto = {
      firstResponse: { state: 'met', dueAt: far, completedAt: past },
      resolution: { state: 'paused', dueAt: far, completedAt: null },
    }
    render(<SlaBadge sla={sla} />)
    expect(screen.getByText('SLA · Met')).toBeTruthy()
    expect(screen.queryByText(/due in|overdue by/)).toBeNull()
  })
})
