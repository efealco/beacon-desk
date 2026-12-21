import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  backoffDelay,
  createSseParser,
  startEventStream,
  type ConnectionStatus,
  type EventStreamOptions,
  type ServerEvent,
} from './event-stream'

/** A fake `fetch` response whose body yields the given chunks, then closes (or stays open). */
function sseResponse(chunks: readonly string[], { close = true } = {}): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      if (close) controller.close()
    },
  })
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })
}

function harness(overrides: Partial<EventStreamOptions> = {}) {
  const events: ServerEvent[] = []
  const statuses: ConnectionStatus[] = []
  let unauthorized = 0
  const options: EventStreamOptions = {
    open: vi.fn(async () => sseResponse([])),
    onEvent: (event) => events.push(event),
    onStatus: (status) => statuses.push(status),
    onUnauthorized: () => (unauthorized += 1),
    random: () => 1,
    ...overrides,
  }
  return { options, events, statuses, unauthorized: () => unauthorized }
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('createSseParser', () => {
  it('parses events split across arbitrary chunk boundaries and ignores comments', () => {
    const received: ServerEvent[] = []
    const parser = createSseParser((event) => received.push(event))
    for (const chunk of [
      'event: ready\ndata: {"ok"',
      ':true}\n\n: keep-alive\n\nevent: ticket.created\r\nid: 7\r\n',
      'data: {"ticketId":"t1"}\r\n\r\n',
    ]) {
      parser.feed(chunk)
    }
    expect(received).toEqual([
      { type: 'ready', id: undefined, data: '{"ok":true}' },
      { type: 'ticket.created', id: '7', data: '{"ticketId":"t1"}' },
    ])
  })

  it('joins multi-line data fields and defaults the type to message', () => {
    const received: ServerEvent[] = []
    createSseParser((event) => received.push(event)).feed('data: one\ndata: two\n\n')
    expect(received).toEqual([{ type: 'message', id: undefined, data: 'one\ntwo' }])
  })
})

describe('startEventStream', () => {
  it('reports live on ready and forwards events', async () => {
    const { options, events, statuses } = harness({
      open: async () =>
        sseResponse(['event: ready\ndata: {}\n\n', 'event: ticket.created\nid: 1\ndata: {}\n\n'], {
          close: false,
        }),
    })
    const stop = startEventStream(options)
    await vi.waitFor(() => expect(events).toHaveLength(2))
    expect(statuses).toContain('live')
    expect(events[1]).toMatchObject({ type: 'ticket.created', id: '1' })
    stop()
  })

  it('stops for good on 401 without reconnecting', async () => {
    const { options, unauthorized } = harness({
      open: vi.fn(async () => new Response(null, { status: 401 })),
    })
    startEventStream(options)
    await vi.waitFor(() => expect(unauthorized()).toBe(1))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(options.open).toHaveBeenCalledTimes(1)
  })

  it('reconnects with backoff after failures and resets once a stream opens', async () => {
    vi.useFakeTimers()
    const open = vi
      .fn<EventStreamOptions['open']>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(sseResponse([], { close: false }))
    const { options, statuses } = harness({ open, initialDelayMs: 1000, maxDelayMs: 30_000 })
    const stop = startEventStream(options)

    await vi.advanceTimersByTimeAsync(0)
    expect(open).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1000) // first retry after 1 s
    expect(open).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(2000) // second retry after 2 s
    expect(open).toHaveBeenCalledTimes(3)
    expect(statuses).toContain('offline')
    stop()
  })

  it('aborts the request and cancels reconnects when stopped', async () => {
    const { options } = harness({
      open: vi.fn(async (signal: AbortSignal) => {
        expect(signal.aborted).toBe(false)
        return sseResponse([], { close: false })
      }),
    })
    const stop = startEventStream(options)
    await vi.waitFor(() => expect(options.open).toHaveBeenCalledTimes(1))
    const signal = vi.mocked(options.open).mock.calls[0]?.[0]
    stop()
    expect(signal?.aborted).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(options.open).toHaveBeenCalledTimes(1)
  })
})

describe('backoffDelay', () => {
  const options = {
    onEvent() {},
    onStatus() {},
    onUnauthorized() {},
    open: async () => new Response(),
  }

  it('doubles from the initial delay, capped at the maximum, with jitter in 50-100%', () => {
    expect(backoffDelay(0, { ...options, random: () => 1 })).toBe(1000)
    expect(backoffDelay(3, { ...options, random: () => 1 })).toBe(8000)
    expect(backoffDelay(10, { ...options, random: () => 1 })).toBe(30_000)
    expect(backoffDelay(10, { ...options, random: () => 0 })).toBe(15_000)
  })
})
