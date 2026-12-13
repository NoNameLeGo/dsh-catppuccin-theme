// @vitest-environment jsdom
/**
 * Header-width mirror (2026-12-13).
 *
 * Regression target: DSH 0.3.0's `ConversationWidthControls.publishWidths()`
 * writes `--dsh-chat-user-width` / `--dsh-conversation-column-width` on the
 * `[data-conversation-content]` body, which is a SIBLING of the session header
 * card. CSS cannot read a sibling's custom property, so the mica header fell
 * back to a static cap and stopped following the transcript drag ("调了正文部分
 * 是不会改变标题栏的宽度的"). The mirror republishes both values on the
 * `[data-phase]` root, which IS an ancestor of the header.
 *
 * These cases pin the three things that can silently rot: the copy itself, the
 * clearing behaviour (an empty source must REMOVE the mirror, or the header
 * collapses to `max-width: ''`), and the lifecycle (one pass per frame, nothing
 * left behind after dispose).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mirrorHeaderWidths, startHeaderWidthMirror } from '../src/client/glass/glass-header-width.ts'

const BODY = '--dsh-chat-user-width'
const COLUMN = '--dsh-conversation-column-width'
const BODY_MIRROR = '--dsh-glass-body-width'
const COLUMN_MIRROR = '--dsh-glass-column-width'

let root: HTMLDivElement
let content: HTMLDivElement

beforeEach(() => {
  vi.useFakeTimers()
  root = document.createElement('div')
  root.setAttribute('data-phase', 'active')
  content = document.createElement('div')
  content.setAttribute('data-conversation-content', '')
  root.append(content)
  document.body.append(root)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('mirrorHeaderWidths (2026-12-13)', () => {
  it('copies both host widths onto the conversation phase root', () => {
    content.style.setProperty(BODY, '812px')
    content.style.setProperty(COLUMN, '1280px')
    mirrorHeaderWidths()
    expect(root.style.getPropertyValue(BODY_MIRROR)).toBe('812px')
    expect(root.style.getPropertyValue(COLUMN_MIRROR)).toBe('1280px')
  })

  it('removes the mirror when the host width disappears', () => {
    content.style.setProperty(BODY, '812px')
    mirrorHeaderWidths()
    expect(root.style.getPropertyValue(BODY_MIRROR)).toBe('812px')
    // `publishWidths()` REMOVES `--dsh-chat-user-width` when no preference is
    // saved. A mirror left at '' would win the stylesheet's fallback chain and
    // collapse the card (an empty custom property is still a declaration).
    content.style.removeProperty(BODY)
    mirrorHeaderWidths()
    expect(root.style.getPropertyValue(BODY_MIRROR)).toBe('')
    expect(root.getAttribute('style') ?? '').not.toContain(BODY_MIRROR)
  })

  it('ignores a body that has no phase ancestor', () => {
    const orphan = document.createElement('div')
    orphan.setAttribute('data-conversation-content', '')
    orphan.style.setProperty(BODY, '700px')
    document.body.append(orphan)
    mirrorHeaderWidths()
    expect(orphan.style.getPropertyValue(BODY_MIRROR)).toBe('')
  })

  it('reports the FIRST body of a phase root (one Conversation body per root)', () => {
    const second = document.createElement('div')
    second.setAttribute('data-conversation-content', '')
    second.style.setProperty(BODY, '600px')
    root.append(second)
    content.style.setProperty(BODY, '900px')
    mirrorHeaderWidths()
    expect(root.style.getPropertyValue(BODY_MIRROR)).toBe('900px')
  })
})

describe('startHeaderWidthMirror lifecycle', () => {
  it('mirrors a host width change one animation frame later', async () => {
    const dispose = startHeaderWidthMirror()
    expect(root.style.getPropertyValue(BODY_MIRROR)).toBe('')
    // The host writes the width inline on every drag frame — no childList
    // mutation is involved, which is why the observer needs `attributes`.
    content.style.setProperty(BODY, '744px')
    await vi.advanceTimersByTimeAsync(16)
    expect(root.style.getPropertyValue(BODY_MIRROR)).toBe('744px')
    dispose()
  })

  it('coalesces a burst into one write and skips a frame with no change', async () => {
    const dispose = startHeaderWidthMirror()
    const setProperty = vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty')
    const writes = (): number => setProperty.mock.calls.filter(([name]) => name === BODY_MIRROR).length
    content.style.setProperty(BODY, '760px')
    content.style.setProperty(BODY, '770px')
    content.style.setProperty(BODY, '780px')
    expect(writes()).toBe(0) // nothing runs before the frame
    await vi.advanceTimersByTimeAsync(16)
    const afterBurst = writes()
    expect(afterBurst).toBeGreaterThan(0)
    // Its own write re-enters the observer; the run that follows finds the value
    // already in place and writes nothing.
    await vi.advanceTimersByTimeAsync(16)
    expect(writes()).toBe(afterBurst)
    dispose()
  })

  it('dispose cancels the pending frame, stops observing, and clears the mirror', async () => {
    const dispose = startHeaderWidthMirror()
    content.style.setProperty(BODY, '820px')
    dispose()
    await vi.advanceTimersByTimeAsync(16)
    expect(root.style.getPropertyValue(BODY_MIRROR)).toBe('') // cleared, frame cancelled

    content.style.setProperty(BODY, '900px')
    await vi.advanceTimersByTimeAsync(16)
    expect(root.style.getPropertyValue(BODY_MIRROR)).toBe('') // observer disconnected
  })
})
