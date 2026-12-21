import {
  asOrganizationId,
  asTicketId,
  asUserId,
  estimateCostUsd,
  openTicket,
  type AiSuggestionKind,
  type AiSuggestionStatus,
  type TicketPriority,
  type TicketStatus,
  type TriagePayload,
} from '@beacon/domain'
import type { Database } from '../database'
import { aiSuggestions, aiUsage, tickets } from '../schema'
import { DEMO_ORGANIZATION, DEMO_PERSONAS } from './demo-data'

/**
 * About a month of history for the analytics dashboard. Ticket timestamps are placed relative
 * to the seed's clock, so the window always looks recent. The generator is a fixed-seed PRNG,
 * so the same data appears on every boot. Rows are bulk-inserted in one transaction.
 *
 * AI rows are sample history: the demo adapter does not bill, so tokens are plausible values
 * and costs are estimated at list prices, the same way the usage log estimates real calls.
 */

export const HISTORY_TICKET_COUNT = 40
const MINUTES_PER_DAY = 24 * 60
const DEMO_MODEL = 'demo-rules-v1'

/** Targets used to place milestones around the SLA defaults (minutes). */
const FIRST_RESPONSE_TARGET: Record<TicketPriority, number> = {
  urgent: 30,
  high: 120,
  normal: 480,
  low: 1440,
}
const RESOLUTION_TARGET: Record<TicketPriority, number> = {
  urgent: 240,
  high: 1440,
  normal: 4320,
  low: 10080,
}

const SUBJECTS = [
  'Receipt shows the wrong VAT rate',
  'Password reset email arrives late',
  'Dashboard widgets do not load on mobile',
  'Need a report of last quarter orders',
  'Callback retries stop after one failure',
  'Login loops back to the sign-in page',
  'Cannot change the billing address',
  'Shipping label is missing a barcode',
  'Feature request: bulk tagging of tickets',
  'Question about data retention periods',
  'Payment still pending after two weeks',
  'API returns 429 under normal load',
] as const

const CATEGORIES: readonly TriagePayload['category'][] = [
  'billing',
  'technical',
  'account',
  'how_to',
  'feature_request',
  'other',
]

/** Mulberry32: a tiny deterministic PRNG, so the history never changes between boots. */
function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const uuid = (prefix: string, n: number) =>
  `0b9e6f1a-6d1f-4c35-9d5b-1f0d4${prefix}${String(n).padStart(6, '0')}`

const RILEY = DEMO_PERSONAS[3].id
const STAFF = [DEMO_PERSONAS[1].id, DEMO_PERSONAS[2].id] as const
const ADA = DEMO_PERSONAS[0].id

function pickPriority(random: () => number): TicketPriority {
  const roll = random()
  if (roll < 0.2) return 'low'
  if (roll < 0.6) return 'normal'
  if (roll < 0.85) return 'high'
  return 'urgent'
}

interface HistoryTicket {
  readonly id: string
  readonly priority: TicketPriority
  readonly subject: string
  readonly ageMinutes: number
}

/** Builds the ticket rows and the AI rows, without touching the database. */
function buildHistory(now: Date) {
  const random = seededRandom(20260315)
  const organizationId = asOrganizationId(DEMO_ORGANIZATION.id)
  const ticketRows: (typeof tickets.$inferInsert)[] = []
  const ticketsWithReplies: HistoryTicket[] = []

  for (let n = 1; n <= HISTORY_TICKET_COUNT; n += 1) {
    const priority = pickPriority(random)
    const subject = SUBJECTS[Math.floor(random() * SUBJECTS.length)] as string
    // Older tickets are more likely to be finished, so the backlog stays realistic.
    const ageMinutes = Math.floor(random() * 29 * MINUTES_PER_DAY) + 30
    const createdAt = new Date(now.getTime() - ageMinutes * 60_000)
    // Most tickets get a reply. A share of them answer late, which breaches the target.
    const replyOffset =
      random() < 0.85 ? Math.round(FIRST_RESPONSE_TARGET[priority] * (0.2 + random() * 1.6)) : null
    const hasReply = replyOffset !== null && replyOffset < ageMinutes
    const resolveRoll = random()
    const resolveOffset = Math.round(
      RESOLUTION_TARGET[priority] * (0.3 + random() * 1.3) + (replyOffset ?? 0),
    )
    const resolved =
      resolveRoll < (ageMinutes > 3 * MINUTES_PER_DAY ? 0.8 : 0.3) && resolveOffset < ageMinutes
    const status: TicketStatus = resolved
      ? random() < 0.3
        ? 'closed'
        : 'resolved'
      : hasReply
        ? random() < 0.5
          ? 'open'
          : 'pending'
        : 'new'
    const assignee = random() < 0.8 ? STAFF[Math.floor(random() * STAFF.length)] : null
    const id = uuid('b', n)

    const ticket = openTicket(
      {
        id: asTicketId(id),
        organizationId,
        requesterId: asUserId(RILEY),
        subject,
        description: `Customer report: ${subject.toLowerCase()}. Logged for the support team.`,
        priority,
      },
      createdAt,
    )
    ticketRows.push({
      id: ticket.id,
      organizationId,
      subject: ticket.subject,
      description: ticket.description,
      status,
      priority,
      requesterId: RILEY,
      assigneeId: assignee,
      firstResponseAt: hasReply
        ? new Date(createdAt.getTime() + (replyOffset as number) * 60_000)
        : null,
      resolvedAt: resolved ? new Date(createdAt.getTime() + resolveOffset * 60_000) : null,
      createdAt,
      updatedAt: createdAt,
    })
    if (hasReply) ticketsWithReplies.push({ id, priority, subject, ageMinutes })
  }

  const ai = buildAiRows(random, ticketsWithReplies, now)
  return { ticketRows, ...ai }
}

/** Accepted and rejected suggestions, one failed attempt and one pending, each with usage. */
function buildAiRows(random: () => number, ticketsWithReplies: HistoryTicket[], now: Date) {
  const organizationId = asOrganizationId(DEMO_ORGANIZATION.id)
  const statuses: AiSuggestionStatus[] = [
    'accepted',
    'accepted',
    'accepted',
    'accepted',
    'accepted',
    'rejected',
    'rejected',
    'rejected',
    'failed',
    'pending',
  ]
  const rows = statuses.map((status, i): typeof aiSuggestions.$inferInsert => {
    const ticket = ticketsWithReplies[(i * 3) % ticketsWithReplies.length] as HistoryTicket
    const createdAt = new Date(now.getTime() - (ticket.ageMinutes - 5) * 60_000)
    const decided = status === 'accepted' || status === 'rejected'
    const decidedAt = decided ? new Date(createdAt.getTime() + 20 * 60_000) : null
    const kind: AiSuggestionKind = i % 4 === 3 ? 'reply' : 'triage'
    const payload =
      status === 'failed'
        ? {
            error: 'ai.invalid_output',
            message: 'The model output did not match the expected shape.',
          }
        : kind === 'triage'
          ? {
              category: CATEGORIES[
                Math.floor(random() * CATEGORIES.length)
              ] as TriagePayload['category'],
              suggestedPriority: ticket.priority,
              sentiment: 'neutral' as const,
              summary: `Customer asks about ${ticket.subject.toLowerCase()}.`,
            }
          : {
              body: 'Thanks for your patience. We are checking this and will update you today.',
              citations: [],
            }
    return {
      id: uuid('c', i + 1),
      organizationId,
      ticketId: ticket.id,
      kind,
      status,
      payload,
      provider: 'demo' as const,
      createdAt,
      decidedAt,
      decidedBy: decided ? ADA : null,
    }
  })

  const usage = rows.map((row) => {
    const inputTokens =
      row.kind === 'triage' ? 900 + Math.floor(random() * 500) : 2000 + Math.floor(random() * 1500)
    const outputTokens =
      row.kind === 'triage' ? 120 + Math.floor(random() * 100) : 300 + Math.floor(random() * 300)
    return {
      organizationId,
      kind: row.kind,
      provider: 'demo' as const,
      model: DEMO_MODEL,
      inputTokens,
      outputTokens,
      latencyMs: 800 + Math.floor(random() * 1200),
      estimatedCostUsd: estimateCostUsd({ inputTokens, outputTokens }),
      createdAt: row.createdAt,
    }
  })
  return { suggestionRows: rows, usageRows: usage }
}

/** Inserts the history in bulk. Call inside the demo seed's transaction. */
export async function seedDemoHistory(db: Database, now: Date): Promise<void> {
  const { ticketRows, suggestionRows, usageRows } = buildHistory(now)
  await db.insert(tickets).values(ticketRows)
  await db.insert(aiSuggestions).values(suggestionRows)
  await db.insert(aiUsage).values(usageRows)
}
