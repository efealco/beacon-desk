import type { Role, TicketMessageVisibility, TicketPriority, TicketStatus } from '@beacon/domain'

/**
 * Demo workspace shared by the static GitHub Pages demo, `npm run db:seed` and e2e tests.
 * Fixed ids keep links and tests stable. All people and companies are fictional.
 */
export const DEMO_PASSWORD = 'beacon-demo'

export const DEMO_ORGANIZATION = {
  id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a000001',
  name: 'Lumen Labs',
  slug: 'lumen-labs',
} as const

export interface DemoPersona {
  readonly id: string
  readonly name: string
  readonly email: string
  readonly role: Role
  readonly title: string
}

export const DEMO_PERSONAS = [
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a000101',
    name: 'Ada Park',
    email: 'ada@lumen.example',
    role: 'owner',
    title: 'Head of Support',
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a000102',
    name: 'Sam Rivera',
    email: 'sam@lumen.example',
    role: 'agent',
    title: 'Support Engineer',
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a000103',
    name: 'Noor Haddad',
    email: 'noor@lumen.example',
    role: 'agent',
    title: 'Support Engineer',
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a000104',
    name: 'Riley Chen',
    email: 'riley@acme-retail.example',
    role: 'requester',
    title: 'Customer at Acme Retail',
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a000105',
    name: 'Jonas Weber',
    email: 'jonas@lumen.example',
    role: 'admin',
    title: 'Support Operations',
  },
] as const satisfies readonly DemoPersona[]

export interface DemoTicket {
  readonly id: string
  readonly requester: string
  readonly assignee?: string
  readonly subject: string
  readonly description: string
  readonly status: TicketStatus
  readonly priority: TicketPriority
  /** Minutes before "now" at seed time, so the demo always looks recent. */
  readonly ageMinutes: number
  /** For resolved tickets: minutes before "now" when the ticket was resolved. */
  readonly resolvedAgeMinutes?: number
}

export interface DemoMessage {
  readonly id: string
  readonly ticket: string
  readonly author: string
  readonly visibility: TicketMessageVisibility
  readonly body: string
  /** Minutes before "now". Must be smaller than the ticket's `ageMinutes`. */
  readonly ageMinutes: number
}

const RILEY = DEMO_PERSONAS[3].id
const SAM = DEMO_PERSONAS[1].id
const NOOR = DEMO_PERSONAS[2].id

export const DEMO_TICKETS: readonly DemoTicket[] = [
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a001001',
    requester: RILEY,
    subject: 'Checkout fails with error 502 since this morning',
    description:
      'Our customers get a 502 on the payment step. It started around 08:10 UTC. Order volume is down 40%.',
    status: 'new',
    priority: 'urgent',
    ageMinutes: 18,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a001002',
    requester: RILEY,
    assignee: SAM,
    subject: 'Charged twice for the December invoice',
    description:
      'Invoice INV-2291 appears twice on our card statement. Please refund the duplicate charge.',
    status: 'open',
    priority: 'high',
    ageMinutes: 95,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a001003',
    requester: RILEY,
    assignee: NOOR,
    subject: 'How do I add a teammate with read-only access?',
    description: 'We want our finance lead to see reports without being able to change settings.',
    status: 'pending',
    priority: 'low',
    ageMinutes: 60 * 26,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a001004',
    requester: RILEY,
    subject: 'Webhook deliveries are delayed by several minutes',
    description: 'order.created webhooks arrive 5-8 minutes late. Our fulfilment depends on them.',
    status: 'new',
    priority: 'normal',
    ageMinutes: 240,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a001005',
    requester: RILEY,
    assignee: SAM,
    subject: 'Export to CSV cuts off at 10,000 rows',
    description:
      'The orders export stops at exactly 10,000 rows. We have about 14,500 orders this month.',
    status: 'resolved',
    priority: 'normal',
    ageMinutes: 60 * 72,
    resolvedAgeMinutes: 60 * 48,
  },
]

const ROOT = '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002'
const messageId = (n: number) => `${ROOT}${String(n).padStart(3, '0')}`
/** Demo ticket ids are `...1f0d4a001001` through `...1f0d4a001005`. */
const TICKET = (n: number) => `0b9e6f1a-6d1f-4c35-9d5b-1f0d4a0010${String(n).padStart(2, '0')}`

export const DEMO_MESSAGES: readonly DemoMessage[] = [
  {
    id: messageId(1),
    ticket: TICKET(1),
    author: RILEY,
    visibility: 'public',
    body: 'Update: the 502 also happens on our EU storefront, so it is not limited to one region.',
    ageMinutes: 12,
  },
  {
    id: messageId(2),
    ticket: TICKET(1),
    author: SAM,
    visibility: 'internal',
    body: 'Edge logs show the 502 spike lines up with this morning deploy. Holding customer comms until I confirm.',
    ageMinutes: 14,
  },
  {
    id: messageId(3),
    ticket: TICKET(2),
    author: SAM,
    visibility: 'public',
    body: 'Hi Riley, thanks for the details. I can see both charges for INV-2291 and I have started a refund for the duplicate.',
    ageMinutes: 80,
  },
  {
    id: messageId(4),
    ticket: TICKET(2),
    author: SAM,
    visibility: 'internal',
    body: 'Billing shows two captures with the same idempotency key. Raising it with the payments team before we close this.',
    ageMinutes: 76,
  },
  {
    id: messageId(5),
    ticket: TICKET(2),
    author: RILEY,
    visibility: 'public',
    body: 'Thank you. Please let me know as soon as the refund is confirmed.',
    ageMinutes: 70,
  },
  {
    id: messageId(6),
    ticket: TICKET(3),
    author: NOOR,
    visibility: 'public',
    body: 'Hi Riley, happy to help. Which reports does your finance lead need? That decides the access we set up.',
    ageMinutes: 60 * 25,
  },
  {
    id: messageId(7),
    ticket: TICKET(3),
    author: RILEY,
    visibility: 'public',
    body: 'Mainly the monthly revenue and refund reports. They must not be able to change any settings.',
    ageMinutes: 60 * 24,
  },
  {
    id: messageId(8),
    ticket: TICKET(3),
    author: NOOR,
    visibility: 'internal',
    body: 'Checking whether our current roles already cover read-only reporting. If not, we log it as a feature request.',
    ageMinutes: 60 * 24 - 10,
  },
  {
    id: messageId(9),
    ticket: TICKET(4),
    author: RILEY,
    visibility: 'public',
    body: 'Following up: the latest order.created webhook arrived 7 minutes after the order was placed.',
    ageMinutes: 200,
  },
  {
    id: messageId(10),
    ticket: TICKET(5),
    author: RILEY,
    visibility: 'public',
    body: 'The orders export still stops at 10,000 rows. Can you take a look?',
    ageMinutes: 60 * 71 + 30,
  },
  {
    id: messageId(11),
    ticket: TICKET(5),
    author: SAM,
    visibility: 'public',
    body: 'Hi Riley, we reproduced this. The export applies a default page limit. A fix is in review and I will update you today.',
    ageMinutes: 60 * 70,
  },
  {
    id: messageId(12),
    ticket: TICKET(5),
    author: SAM,
    visibility: 'internal',
    body: 'Root cause: the export job inherits the default page limit from the reports query. Patch is in review.',
    ageMinutes: 60 * 70 - 10,
  },
  {
    id: messageId(13),
    ticket: TICKET(5),
    author: RILEY,
    visibility: 'public',
    body: 'Thanks! Please let us know when it is live.',
    ageMinutes: 60 * 68 + 20,
  },
  {
    id: messageId(14),
    ticket: TICKET(5),
    author: SAM,
    visibility: 'public',
    body: 'The fix is live and exports now return every row. Could you confirm on your side?',
    ageMinutes: 60 * 48 + 20,
  },
]
