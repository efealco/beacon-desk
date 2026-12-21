import { describe, expect, it } from 'vitest'
import { loadConfig } from './config'

describe('loadConfig', () => {
  it('applies defaults', () => {
    expect(loadConfig({ DATABASE_URL: 'postgres://x' })).toMatchObject({
      PORT: 8787,
      SEED_DEMO_DATA: false,
      TRUST_PROXY: false,
    })
  })

  it('lists every problem at once', () => {
    const load = () => loadConfig({ PORT: 'abc' })
    expect(load).toThrow(/PORT/)
    expect(load).toThrow(/DATABASE_URL/)
  })
})
