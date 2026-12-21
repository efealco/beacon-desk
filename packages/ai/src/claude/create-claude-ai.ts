import type Anthropic from '@anthropic-ai/sdk'
import type { ActiveAi } from '@beacon/application'
import { CLAUDE_MODEL } from '../models'
import { ClaudeReplyDrafter, ClaudeTicketTriager } from './claude-adapters'
import { anthropicParser } from './parser'

/** The Claude adapters bundled as one active provider. */
export function createClaudeAi(client: Anthropic): ActiveAi {
  const parser = anthropicParser(client)
  return {
    kind: 'claude',
    model: CLAUDE_MODEL,
    triager: new ClaudeTicketTriager(parser),
    drafter: new ClaudeReplyDrafter(parser),
  }
}
