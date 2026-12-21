import type { Role, TicketPriority, TicketStatus } from '@beacon/domain'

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
  },
]
