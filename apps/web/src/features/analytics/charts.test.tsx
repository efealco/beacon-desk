import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BacklogChart } from './BacklogChart'
import { VolumeChart } from './VolumeChart'

describe('VolumeChart', () => {
  const data = [
    { day: '2026-03-01', created: 0 },
    { day: '2026-03-02', created: 4 },
    { day: '2026-03-03', created: 1 },
  ]

  it('exposes a summary of the figures as the chart name', () => {
    render(<VolumeChart data={data} />)
    const chart = screen.getByRole('img', {
      name: /5 tickets created from 2026-03-01 to 2026-03-03/,
    })
    expect(chart.getAttribute('aria-label')).toContain('Busiest day 2026-03-02 with 4.')
  })

  it('lists every day, zero days included, in a visually hidden table', () => {
    render(<VolumeChart data={data} />)
    const table = screen.getByRole('table', { name: 'Tickets created per day' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((c) => c.textContent),
      ),
    ).toEqual([
      ['2026-03-01', '0'],
      ['2026-03-02', '4'],
      ['2026-03-03', '1'],
    ])
    expect(table.className).toContain('sr-only')
  })

  it('renders without tickets and without a busiest day', () => {
    render(<VolumeChart data={[{ day: '2026-03-01', created: 0 }]} />)
    expect(screen.getByRole('img').getAttribute('aria-label')).not.toContain('Busiest')
  })
})

describe('BacklogChart', () => {
  it('names the total and lists each status with its count', () => {
    render(
      <BacklogChart
        data={[
          { status: 'new', count: 2 },
          { status: 'open', count: 5 },
          { status: 'pending', count: 0 },
          { status: 'resolved', count: 9 },
          { status: 'closed', count: 1 },
        ]}
      />,
    )
    expect(
      screen.getByRole('img', {
        name: /17 tickets in total: New 2, Open 5, Pending 0, Resolved 9, Closed 1/,
      }),
    ).toBeTruthy()
    const table = screen.getByRole('table', { name: 'Backlog by status' })
    expect(
      within(table).getByRole('cell', { name: 'Resolved' }).nextElementSibling?.textContent,
    ).toBe('9')
  })
})
