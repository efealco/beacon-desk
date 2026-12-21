/**
 * A small Server-Sent Events client over `fetch`. `EventSource` cannot send the
 * `Authorization` header, so the caller supplies the request (see `use-live-updates.ts`).
 * It reconnects with exponential backoff and jitter, and stops for good on 401.
 */

export type ConnectionStatus = 'connecting' | 'live' | 'offline'

export interface ServerEvent {
  readonly type: string
  readonly id: string | undefined
  readonly data: string
}

export interface EventStreamOptions {
  /** Opens the stream. Resolves with the response; must honour the abort signal. */
  readonly open: (signal: AbortSignal) => Promise<Response>
  readonly onEvent: (event: ServerEvent) => void
  readonly onStatus: (status: ConnectionStatus) => void
  /** Called once when the server answers 401: the session is gone and must not be retried. */
  readonly onUnauthorized: () => void
  readonly random?: () => number
  readonly initialDelayMs?: number
  readonly maxDelayMs?: number
}

const DEFAULT_INITIAL_DELAY_MS = 1_000
const DEFAULT_MAX_DELAY_MS = 30_000

/**
 * Starts the stream and returns a function that stops it. Stopping aborts the request
 * and cancels any pending reconnect.
 */
export function startEventStream(options: EventStreamOptions): () => void {
  const controller = new AbortController()
  void run(options, controller.signal)
  return () => controller.abort()
}

async function run(options: EventStreamOptions, signal: AbortSignal): Promise<void> {
  let failures = 0
  while (!signal.aborted) {
    options.onStatus('connecting')
    try {
      const response = await options.open(signal)
      if (response.status === 401) {
        options.onUnauthorized()
        return
      }
      if (!response.ok || !response.body) throw new Error(`Event stream: HTTP ${response.status}`)
      failures = 0
      await consume(response.body, options, signal)
    } catch {
      // Network errors, aborts and bad responses all end up here; the abort check below decides.
    }
    if (signal.aborted) return
    options.onStatus('offline')
    await sleep(backoffDelay(failures, options), signal)
    failures += 1
  }
}

/** Reads the body until the server closes it, dispatching parsed events. */
async function consume(
  body: ReadableStream<Uint8Array>,
  options: EventStreamOptions,
  signal: AbortSignal,
): Promise<void> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  const parser = createSseParser((event) => {
    if (event.type === 'ready') options.onStatus('live')
    options.onEvent(event)
  })
  const onAbort = () => void reader.cancel()
  signal.addEventListener('abort', onAbort, { once: true })
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      parser.feed(decoder.decode(value, { stream: true }))
    }
  } finally {
    signal.removeEventListener('abort', onAbort)
  }
}

/** Exponential backoff from `initialDelayMs`, capped at `maxDelayMs`, with 50–100% jitter. */
export function backoffDelay(failures: number, options: EventStreamOptions): number {
  const initial = options.initialDelayMs ?? DEFAULT_INITIAL_DELAY_MS
  const max = options.maxDelayMs ?? DEFAULT_MAX_DELAY_MS
  const ceiling = Math.min(max, initial * 2 ** failures)
  const random = options.random ?? Math.random
  return Math.round(ceiling * (0.5 + random() * 0.5))
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      resolve()
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

/**
 * Incremental parser for `text/event-stream`. Accepts arbitrary chunk boundaries, ignores
 * comments (`: keep-alive`), joins multi-line `data:` fields and dispatches on a blank line.
 */
export function createSseParser(onEvent: (event: ServerEvent) => void) {
  let pending = ''
  let type = 'message'
  let id: string | undefined
  let data: string[] = []

  const dispatch = () => {
    if (data.length > 0) onEvent({ type, id, data: data.join('\n') })
    type = 'message'
    data = []
  }

  const processLine = (line: string) => {
    if (line === '') return dispatch()
    if (line.startsWith(':')) return
    const colon = line.indexOf(':')
    const field = colon === -1 ? line : line.slice(0, colon)
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '')
    if (field === 'event') type = value || 'message'
    else if (field === 'data') data.push(value)
    else if (field === 'id') id = value
  }

  return {
    feed(chunk: string): void {
      pending += chunk
      const lines = pending.split(/\r?\n/)
      pending = lines.pop() ?? ''
      for (const line of lines) processLine(line)
    },
  }
}
