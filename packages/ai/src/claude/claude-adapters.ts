import { keepGroundedCitations, type ReplyPayload, type TriagePayload } from '@beacon/domain'
import type {
  AiCallResult,
  DraftMessage,
  GroundingArticle,
  ReplyDrafter,
  TicketText,
  TicketTriager,
} from '@beacon/application'
import { CLAUDE_MODEL } from '../models'
import { REPLY_SYSTEM_PROMPT, TRIAGE_SYSTEM_PROMPT } from './prompts'
import { parseWithClaude, type ClaudeParser } from './parser'
import { ReplyOutputSchema, TriageOutputSchema } from './schemas'
import { element, wrapUntrusted } from './xml'

/** Articles are truncated so one long article cannot crowd out the rest of the prompt. */
const ARTICLE_CHARACTERS = 4_000
const TRIAGE_MAX_TOKENS = 4_000
const DRAFT_MAX_TOKENS = 16_000

/** Classifies tickets with Claude. Effort is low because triage is a short, bounded task. */
export class ClaudeTicketTriager implements TicketTriager {
  constructor(private readonly parser: ClaudeParser) {}

  async triage(ticket: TicketText): Promise<AiCallResult<TriagePayload>> {
    const { output, usage } = await parseWithClaude(this.parser, {
      maxTokens: TRIAGE_MAX_TOKENS,
      effort: 'low',
      system: TRIAGE_SYSTEM_PROMPT,
      user: wrapUntrusted('ticket', `Subject: ${ticket.subject}\n\n${ticket.description}`),
      schema: TriageOutputSchema,
    })
    return { output, provider: 'claude', model: CLAUDE_MODEL, usage }
  }
}

/** Drafts grounded replies with Claude. Citations outside the provided articles are dropped. */
export class ClaudeReplyDrafter implements ReplyDrafter {
  constructor(private readonly parser: ClaudeParser) {}

  async draft(
    ticket: TicketText,
    conversation: readonly DraftMessage[],
    articles: readonly GroundingArticle[],
  ): Promise<AiCallResult<ReplyPayload>> {
    const { output, usage } = await parseWithClaude(this.parser, {
      maxTokens: DRAFT_MAX_TOKENS,
      effort: 'medium',
      system: REPLY_SYSTEM_PROMPT,
      user: buildDraftPrompt(ticket, conversation, articles),
      schema: ReplyOutputSchema,
    })
    const citations = keepGroundedCitations(output.citations, articles)
    return {
      output: { body: output.body, citations },
      provider: 'claude',
      model: CLAUDE_MODEL,
      usage,
    }
  }
}

function buildDraftPrompt(
  ticket: TicketText,
  conversation: readonly DraftMessage[],
  articles: readonly GroundingArticle[],
): string {
  const ticketBlock = wrapUntrusted('ticket', `Subject: ${ticket.subject}\n\n${ticket.description}`)
  const messages = conversation.map((message) =>
    wrapUntrusted('message', message.body, { author: message.author }),
  )
  const conversationBlock = element('conversation', {}, messages.join('\n'))
  const articleBlocks = articles.map((article) =>
    wrapUntrusted('article', article.body.slice(0, ARTICLE_CHARACTERS), {
      id: article.articleId,
      title: article.title,
    }),
  )
  const articlesBlock = element('articles', {}, articleBlocks.join('\n'))
  return [ticketBlock, conversationBlock, articlesBlock].join('\n\n')
}
