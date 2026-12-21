import type { ReplyPayload, TriagePayload, AiProviderKind } from '@beacon/domain'
import type {
  ActiveAi,
  AiCallResult,
  AiProvider,
  AiUsage,
  GroundingArticle,
  ReplyDrafter,
  TicketTriager,
} from '../ai/ports'
import { AiError, type AiFailureKind } from '../ai/ai-error'

export const ZERO_USAGE: AiUsage = {
  inputTokens: 100,
  outputTokens: 50,
  cacheReadInputTokens: 0,
  cacheCreationInputTokens: 0,
  latencyMs: 12,
}

/**
 * Deterministic AI for use-case tests. Set `failure` to make the next calls throw an AiError,
 * or replace the outputs. Records every call so tests can check what the model was shown.
 */
export class FakeAi implements TicketTriager, ReplyDrafter {
  readonly kind: AiProviderKind = 'demo'
  readonly model = 'fake-model'
  failure: AiFailureKind | null = null
  triageOutput: TriagePayload = {
    category: 'billing',
    suggestedPriority: 'high',
    sentiment: 'negative',
    summary: 'Customer reports a duplicate charge.',
  }
  replyOutput: ReplyPayload = { body: 'Here is how refunds work.', citations: [] }
  readonly drafted: { conversation: number; articles: readonly GroundingArticle[] }[] = []

  get ai(): ActiveAi {
    return { kind: this.kind, model: this.model, triager: this, drafter: this }
  }

  triage = async (): Promise<AiCallResult<TriagePayload>> => {
    this.maybeFail()
    return this.result(this.triageOutput)
  }

  draft = async (
    _ticket: unknown,
    conversation: readonly unknown[],
    articles: readonly GroundingArticle[],
  ): Promise<AiCallResult<ReplyPayload>> => {
    this.drafted.push({ conversation: conversation.length, articles })
    this.maybeFail()
    return this.result(this.replyOutput)
  }

  private maybeFail(): void {
    if (this.failure)
      throw new AiError(
        this.failure,
        `fake ${this.failure}`,
        this.failure === 'refused' ||
          this.failure === 'max_tokens' ||
          this.failure === 'invalid_output'
          ? ZERO_USAGE
          : undefined,
      )
  }

  private result<T>(output: T): AiCallResult<T> {
    return { output, provider: this.kind, model: this.model, usage: ZERO_USAGE }
  }
}

export const fakeAiProvider = (ai: FakeAi): AiProvider => ({ current: () => ai.ai })
