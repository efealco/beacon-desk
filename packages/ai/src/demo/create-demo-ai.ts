import type { ActiveAi } from '@beacon/application'
import { DEMO_MODEL } from '../models'
import { DemoReplyDrafter, DemoTicketTriager } from './demo-adapters'

/** The deterministic adapters bundled as one active provider. */
export function createDemoAi(): ActiveAi {
  return {
    kind: 'demo',
    model: DEMO_MODEL,
    triager: new DemoTicketTriager(),
    drafter: new DemoReplyDrafter(),
  }
}
