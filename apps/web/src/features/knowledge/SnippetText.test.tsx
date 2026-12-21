import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SnippetText } from './SnippetText'
import { parseSnippet } from './snippet'

describe('parseSnippet', () => {
  it('splits on <mark> tags into plain and highlighted runs', () => {
    expect(parseSnippet('Get a <mark>refund</mark> in 5 days')).toEqual([
      { text: 'Get a ', highlighted: false },
      { text: 'refund', highlighted: true },
      { text: ' in 5 days', highlighted: false },
    ])
  })

  it('keeps any other markup as literal text', () => {
    expect(parseSnippet('<img src=x onerror=alert(1)>')).toEqual([
      { text: '<img src=x onerror=alert(1)>', highlighted: false },
    ])
  })
})

describe('SnippetText', () => {
  it('highlights matches with <mark> elements', () => {
    const { container } = render(<SnippetText snippet="Reset your <mark>password</mark> here" />)
    const mark = container.querySelector('mark')
    expect(mark?.textContent).toBe('password')
  })

  it('never injects HTML: a hostile snippet renders as text and creates no elements', () => {
    const hostile = '<img src="x" onerror="window.__pwned=1"><script>window.__pwned=1</script>'
    const { container } = render(<SnippetText snippet={hostile} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('script')).toBeNull()
    expect(screen.getByText(hostile)).toBeTruthy()
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined()
  })
})
