import Anthropic from '@anthropic-ai/sdk'
import type { ActiveAi, AiProvider } from '@beacon/application'
import { createClaudeAi } from './claude/create-claude-ai'
import { createDemoAi } from './demo/create-demo-ai'

export type AiRuntime = 'server' | 'browser'

/**
 * The AI provider a runtime uses. It starts in demo mode and switches to Claude when a key
 * is set, and back when the key is cleared. The key lives only in this object's memory.
 */
export class SwitchableAiProvider implements AiProvider {
  private claude: ActiveAi | null = null
  private readonly demo = createDemoAi()

  constructor(private readonly runtime: AiRuntime) {}

  current(): ActiveAi {
    return this.claude ?? this.demo
  }

  /** Switches to Claude with the given key. The browser runtime must opt in to the SDK's browser mode. */
  useClaude(apiKey: string): void {
    const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: this.runtime === 'browser' })
    this.claude = createClaudeAi(client)
  }

  useDemo(): void {
    this.claude = null
  }
}
