import type {
  ReplyPayload,
  TicketCategory,
  TicketPriority,
  TicketSentiment,
  TriagePayload,
} from '@beacon/domain'
import type {
  AiCallResult,
  DraftMessage,
  GroundingArticle,
  ReplyDrafter,
  TicketText,
  TicketTriager,
} from '@beacon/application'
import { DEMO_MODEL } from '../models'

const ZERO_USAGE = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadInputTokens: 0,
  cacheCreationInputTokens: 0,
} as const

/** Keyword rules, checked in order. The first rule that matches wins. */
const CATEGORY_RULES: readonly [TicketCategory, RegExp][] = [
  // Hard failure signals win over the topic: a 502 on the payment step is a technical problem.
  ['technical', /\b(5\d\d|error|outage|crash\w*|exception|timeout)\b/i],
  ['billing', /\b(charge[ds]?|refund|invoice|payment|billing|price|subscription)\b|\$|€/i],
  ['account', /\b(log ?in|login|password|sso|account|sign ?in|two-factor|2fa)\b/i],
  ['technical', /\b(error|bug|crash\w*|broken|fails?|exception|timeout|500)\b/i],
  ['feature_request', /\b(feature|would be nice|please add|wish|suggest\w*)\b/i],
  ['how_to', /\b(how (do|can|to)|where (do|can) i)\b/i],
]

const PRIORITY_RULES: readonly [TicketPriority, RegExp][] = [
  ['urgent', /\b(urgent|asap|outage|down|cannot access|can'?t access|blocked|security|hacked)\b/i],
  [
    'high',
    /\b(charged twice|double charg\w*|duplicate charg\w*|refund|locked out|critical|important)\b/i,
  ],
  ['low', /\b(question|minor|curious|how do i|no rush)\b/i],
]

const NEGATIVE =
  /\b(angry|terrible|worst|unacceptable|ridiculous|frustrat\w*|still waiting|disgusting)\b|!{2,}/i
const POSITIVE = /\b(thank you|thanks|great|love|appreciate|awesome)\b/i

const firstMatch = <T>(rules: readonly [T, RegExp][], text: string, fallback: T): T =>
  rules.find(([, pattern]) => pattern.test(text))?.[0] ?? fallback

const sentenceOf = (text: string): string => {
  const [first = ''] = text.trim().split(/(?<=[.!?])\s/)
  return first.length > 200 ? `${first.slice(0, 197)}...` : first
}

/** Deterministic triage for the GitHub Pages demo and for deployments without a key. */
export class DemoTicketTriager implements TicketTriager {
  async triage(ticket: TicketText): Promise<AiCallResult<TriagePayload>> {
    const text = `${ticket.subject}\n${ticket.description}`
    const output: TriagePayload = {
      category: firstMatch(CATEGORY_RULES, text, 'other'),
      suggestedPriority: firstMatch(PRIORITY_RULES, text, 'normal'),
      sentiment: sentimentOf(text),
      summary: sentenceOf(ticket.description) || ticket.subject,
    }
    return demoResult(output)
  }
}

/**
 * Builds a reply from the articles it was given and cites all of them. It never invents
 * an answer: with no articles it says an agent will follow up.
 */
export class DemoReplyDrafter implements ReplyDrafter {
  async draft(
    ticket: TicketText,
    _conversation: readonly DraftMessage[],
    articles: readonly GroundingArticle[],
  ): Promise<AiCallResult<ReplyPayload>> {
    const body =
      articles.length === 0
        ? `Thanks for getting in touch about "${ticket.subject}". We could not find a matching help article, so an agent will follow up shortly.`
        : [
            `Thanks for getting in touch about "${ticket.subject}". These help articles may answer your question:`,
            ...articles.map((article) => `- ${article.title}: ${sentenceOf(article.body)}`),
            'If this does not solve it, reply here and an agent will follow up.',
          ].join('\n')
    const citations = articles.map((article) => ({
      articleId: article.articleId,
      title: article.title,
    }))
    return demoResult({ body, citations })
  }
}

function sentimentOf(text: string): TicketSentiment {
  if (NEGATIVE.test(text)) return 'negative'
  return POSITIVE.test(text) ? 'positive' : 'neutral'
}

function demoResult<T>(output: T): AiCallResult<T> {
  return { output, provider: 'demo', model: DEMO_MODEL, usage: { ...ZERO_USAGE, latencyMs: 0 } }
}
