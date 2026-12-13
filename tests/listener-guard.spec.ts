// @vitest-environment jsdom
/**
 * `guardedListener` — the fence around the plugin's own `theme/change`
 * listeners (DSH 0.3.0 / cordis 4.2, audit §3.4).
 *
 * cordis 4.2 runs every listener and then throws an AggregateError at the
 * emitter, so a throwing listener surfaces out of `theme.setTheme()` — which our
 * `apply()` calls synchronously. One bad repaint used to be able to fail the
 * entry and, on the official desktop, disable every third-party plugin.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { guardedListener } from '../src/client/listener-guard.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('guardedListener (0.3.0 / cordis 4.2)', () => {
  it('forwards every argument and still runs the body', () => {
    const seen: unknown[][] = []
    const guarded = guardedListener('demo', (...args: unknown[]) => {
      seen.push(args)
    })
    guarded('a', 1)
    guarded({ preference: 'dark' }, undefined, 2)
    expect(seen).toEqual([['a', 1], [{ preference: 'dark' }, undefined, 2]])
  })

  it('swallows a throwing listener and reports it under its label', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const guarded = guardedListener('theme restore', () => {
      throw new Error('boom')
    })
    expect(() => guarded()).not.toThrow()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('theme restore listener skipped')
    expect(warn.mock.calls[0][0]).toContain('boom')
  })

  it('does not log on the success path', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const guarded = guardedListener('demo', () => {})
    guarded()
    expect(warn).not.toHaveBeenCalled()
  })

  it('describes non-Error throws instead of printing [object Object]', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const guarded = guardedListener('demo', () => {
      throw 'plain string'
    })
    guarded()
    expect(warn.mock.calls[0][0]).toContain('plain string')
  })
})
