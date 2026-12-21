import type { Role } from '@beacon/domain'

/**
 * Quick sign-in buttons for the demo workspace. Mirrors
 * packages/db/src/seed/demo-data.ts; the e2e suite signs in through these buttons,
 * so a mismatch fails CI.
 */
export const DEMO_PASSWORD = 'beacon-demo'

export interface DemoPersona {
  readonly name: string
  readonly email: string
  readonly role: Role
  readonly blurb: string
}

export const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    name: 'Ada Park',
    email: 'ada@lumen.example',
    role: 'owner',
    blurb: 'Runs support. Sees analytics, SLA policies and members.',
  },
  {
    name: 'Sam Rivera',
    email: 'sam@lumen.example',
    role: 'agent',
    blurb: 'Works the queue with AI triage and reply drafts.',
  },
  {
    name: 'Riley Chen',
    email: 'riley@acme-retail.example',
    role: 'requester',
    blurb: 'A customer. Opens tickets and sees only their own.',
  },
  {
    name: 'Jonas Weber',
    email: 'jonas@lumen.example',
    role: 'admin',
    blurb: 'Support operations. Manages members and the knowledge base.',
  },
]
