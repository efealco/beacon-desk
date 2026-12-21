import { BASE_PATH } from '../../runtime/backend'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AiSuggestionDto } from './api'
import { SuggestionCard } from './SuggestionCards'

const base = {
  id: '00000000-0000-4000-8000-000000000001',
  ticketId: '00000000-0000-4000-8000-000000000002',
  provider: 'demo' as const,
  createdAt: '2026-01-01T09:00:00.000Z',
  decidedAt: null,
  decidedBy: null,
}
const ARTICLE = '00000000-0000-4000-8000-0000000000a1'

const triage: AiSuggestionDto = {
  ...base,
  kind: 'triage',
  status: 'pending',
  payload: {
    category: 'billing',
    suggestedPriority: 'high',
    sentiment: 'negative',
    summary: 'Charged twice.',
  },
} as AiSuggestionDto

const reply: AiSuggestionDto = {
  ...base,
  kind: 'reply',
  status: 'pending',
  payload: {
    body: 'Refunds take 14 days.',
    citations: [{ articleId: ARTICLE, title: 'Refund timing' }],
  },
} as AiSuggestionDto

describe('suggestion cards', () => {
  it('labels demo output and shows the triage result', () => {
    render(
      <SuggestionCard suggestion={triage} busy={false} onAccept={() => {}} onReject={() => {}} />,
    )
    expect(screen.getByText('Demo AI')).toBeTruthy()
    expect(screen.getByText('Charged twice.')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Set priority' }) as HTMLButtonElement).disabled,
    ).toBe(false)
  })

  it('posts an edited reply body and links citations to their article', () => {
    const onAccept = vi.fn()
    render(
      <SuggestionCard suggestion={reply} busy={false} onAccept={onAccept} onReject={() => {}} />,
    )

    fireEvent.change(screen.getByLabelText('Reply to the customer'), {
      target: { value: 'Refunds take up to 14 days.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post edited reply' }))
    expect(onAccept).toHaveBeenCalledWith('Refunds take up to 14 days.')

    const link = within(screen.getByRole('list')).getByRole('link', { name: 'Refund timing' })
    expect(link.getAttribute('href')).toBe(`${BASE_PATH}knowledge/${ARTICLE}`)
  })

  it('shows a failed suggestion as a status message and offers no decision', () => {
    const failed: AiSuggestionDto = {
      ...base,
      kind: 'reply',
      status: 'failed',
      payload: { error: 'ai.refused', message: 'The model declined this request.' },
    } as AiSuggestionDto
    render(
      <SuggestionCard suggestion={failed} busy={false} onAccept={() => {}} onReject={() => {}} />,
    )
    expect(screen.getByRole('status').textContent).toContain('The model declined this request.')
    expect(screen.queryByRole('button', { name: /Post|Reject/ })).toBeNull()
  })
})
