// Public surface of @beacon/ai: Claude and demo adapters for the AI ports in @beacon/application.
export { CLAUDE_MODEL, DEMO_MODEL } from './models'
export { ClaudeTicketTriager, ClaudeReplyDrafter } from './claude/claude-adapters'
export { createClaudeAi } from './claude/create-claude-ai'
export {
  anthropicParser,
  parseWithClaude,
  toAiError,
  type ClaudeParser,
  type ParseRequest,
  type ParseResponse,
} from './claude/parser'
export { DemoTicketTriager, DemoReplyDrafter } from './demo/demo-adapters'
export { createDemoAi } from './demo/create-demo-ai'
export { SwitchableAiProvider, type AiRuntime } from './switchable-provider'
