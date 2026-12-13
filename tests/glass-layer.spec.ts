// @vitest-environment jsdom
/**
 * GlassLayer cross-tab wiring (audit F1, 2026-09-22).
 *
 * The layer's settings/knobs live in localStorage, so a `storage` event from
 * another tab must re-read them and republish the row snapshot. The handler
 * matched the numeric knobs with `event.key in NUMERIC_KEYS`, which tests the
 * object's PROPERTY NAMES (`blur`/`frost`/`brightness`) — never the
 * `dsh.catppuccin.glass.*` storage keys the event actually carries — so the
 * branch was dead and cross-tab knob changes were silently ignored while the
 * `===`-compared mode key kept working. These cases walk each branch of that
 * handler so the next such typo cannot hide behind a passing suite.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GLASS_ENABLED_KEY, GlassLayer } from '../src/client/glass/glass-layer.ts'
import { GLOW_SIZE_MAX, GLOW_SIZE_MIN, GLOW_STRENGTH_MAX, HEADER_WIDTH_MAX, HEADER_WIDTH_MIN } from '../src/state.ts'

const BLUR_KEY = 'dsh.catppuccin.glass.blur'
const MODE_KEY = 'dsh.catppuccin.glass.mode'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.innerHTML = ''
})

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

/**
 * Context double that KEEPS the registered listeners (0.3.0 / cordis 4.2: a
 * throwing `theme/change` listener leaves the emitter as an AggregateError, and
 * the glass layer repaints on every `theme.setTheme()`).
 */
function recordingCtx() {
  const themeHandlers: (() => void)[] = []
  const ctx = {
    effect: (fn: () => unknown) => {
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    on: (_name: string, handler: () => void) => {
      themeHandlers.push(handler)
      return () => {}
    },
    theme: { getTheme: () => ({ preference: 'system', active: { colorScheme: 'dark' } }) },
  }
  return { ctx: ctx as never, themeHandlers }
}

describe('GlassLayer theme/change listener (0.3.0 / cordis 4.2)', () => {
  it('does not let its own repaint failure escape the emitter', () => {
    const { ctx, themeHandlers } = recordingCtx()
    const layer = new GlassLayer(ctx)
    expect(themeHandlers).toHaveLength(1)

    // A settings-row subscriber that throws on the repaint (a React render
    // failure is the realistic shape). Without the guard this throw would leave
    // `theme.setTheme()` as an AggregateError on the boot path: entry FAILED,
    // and the desktop's crash rescue then disables every third-party plugin.
    const off = layer.subscribe(() => {
      throw new Error('render failed')
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => themeHandlers[0]()).not.toThrow()
    expect(warn.mock.calls[0][0]).toContain('glass layer listener skipped')
    // Leave no throwing subscriber behind: the storage tests below publish too.
    off()
  })
})

/** Minimal client context: effect() runs the body, on() never fires. */
function fakeCtx() {
  return {
    effect: (fn: () => unknown) => {
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => {}
    },
    on: () => () => {},
    theme: { getTheme: () => ({ preference: 'system', active: { colorScheme: 'dark' } }) },
  } as never
}

/** Reproduce what the browser does on a cross-tab write of `key`. */
function crossTabWrite(key: string, value: string): void {
  localStorage.setItem(key, value)
  window.dispatchEvent(new StorageEvent('storage', { key }))
}

describe('GlassLayer storage-event wiring (audit F1)', () => {
  it('re-reads and republishes when a numeric knob changes in another tab', () => {
    const layer = new GlassLayer(fakeCtx())
    const notified: number[] = []
    layer.subscribe(() => notified.push(layer.getSnapshot().blur))
    expect(layer.getSnapshot().blur).toBe(5) // shipped default

    crossTabWrite(BLUR_KEY, '24')

    expect(layer.getSnapshot().blur).toBe(24)
    expect(notified).toEqual([24]) // the settings row must re-render too
  })

  it('tracks every numeric knob, not just blur', () => {
    const layer = new GlassLayer(fakeCtx())
    crossTabWrite('dsh.catppuccin.glass.frost', '45')
    crossTabWrite('dsh.catppuccin.glass.brightness', '80')
    const snapshot = layer.getSnapshot()
    expect(snapshot.frost).toBe(45)
    expect(snapshot.brightness).toBe(80)
  })

  it('tracks the glow switch too (issue #26)', () => {
    const layer = new GlassLayer(fakeCtx())
    expect(layer.getSnapshot().glow).toBe(false) // shipped default: wash only
    // The knob only reaches the DOM while the layer is mounted (applySettings is
    // gated on the enable flag), matching every other knob.
    crossTabWrite(GLASS_ENABLED_KEY, 'true')
    crossTabWrite('dsh.catppuccin.glass.glow', 'true')
    expect(layer.getSnapshot().glow).toBe(true)
    expect(document.documentElement.style.getPropertyValue('--dsh-glass-glow')).toBe('1')
    crossTabWrite('dsh.catppuccin.glass.glow', 'false')
    expect(document.documentElement.style.getPropertyValue('--dsh-glass-glow')).toBe('0')
  })

  it('tracks the glow STRENGTH too (issue #32)', () => {
    const layer = new GlassLayer(fakeCtx())
    // Shipped default is 100% — the exact alphas issue #25 shipped, so an
    // untouched profile keeps rendering the 0.6.x ground.
    expect(layer.getSnapshot().glowStrength).toBe(100)

    crossTabWrite(GLASS_ENABLED_KEY, 'true')
    crossTabWrite('dsh.catppuccin.glass.glow', 'true')
    crossTabWrite('dsh.catppuccin.glass.glow-strength', '180')
    expect(layer.getSnapshot().glowStrength).toBe(180)
    // 180% → the multiplier the stylesheet reads (1.8).
    expect(document.documentElement.style.getPropertyValue('--dsh-glass-glow-strength')).toBe('1.8')

    // The ceiling is a measured contrast limit (`GLOW_STRENGTH_MAX`), not 100:
    // a clamp that fell back to the plain 0-100 arm would snap the slider here.
    crossTabWrite('dsh.catppuccin.glass.glow-strength', '1000')
    expect(layer.getSnapshot().glowStrength).toBe(GLOW_STRENGTH_MAX)

    // The setter clamps the same way (this is the path the settings row uses).
    layer.setGlowStrength(260)
    expect(layer.getSnapshot().glowStrength).toBe(GLOW_STRENGTH_MAX)
    layer.setGlowStrength(-40)
    expect(layer.getSnapshot().glowStrength).toBe(0)
  })

  it('tracks the glow SPREAD too (issue #32 follow-up)', () => {
    const layer = new GlassLayer(fakeCtx())
    // 100% = the shipped radii, and the axis STARTS there (the knob only
    // enlarges), so "unchanged" is always the left end.
    expect(layer.getSnapshot().glowSize).toBe(100)

    crossTabWrite(GLASS_ENABLED_KEY, 'true')
    crossTabWrite('dsh.catppuccin.glass.glow', 'true')
    crossTabWrite('dsh.catppuccin.glass.glow-size', '180')
    expect(layer.getSnapshot().glowSize).toBe(180)
    expect(document.documentElement.style.getPropertyValue('--dsh-glass-glow-size')).toBe('1.8')

    // A floor is the part the old 0-100 arm would have destroyed: 40 is not a
    // valid spread, it is the shipped 100 (see NUMERIC_BOUNDS).
    layer.setGlowSize(40)
    expect(layer.getSnapshot().glowSize).toBe(GLOW_SIZE_MIN)
    layer.setGlowSize(999)
    expect(layer.getSnapshot().glowSize).toBe(GLOW_SIZE_MAX)
  })

  it('keeps the mode and enable-flag branches working', () => {
    const layer = new GlassLayer(fakeCtx())

    crossTabWrite(MODE_KEY, 'compat')
    expect(layer.getSnapshot().mode).toBe('compat')

    // Enabling from another tab mounts the layer without a reload.
    crossTabWrite(GLASS_ENABLED_KEY, 'true')
    expect(layer.getSnapshot().enabled).toBe(true)
    expect(document.documentElement.hasAttribute('data-dsh-glass')).toBe(true)

    crossTabWrite(GLASS_ENABLED_KEY, 'false')
    expect(layer.getSnapshot().enabled).toBe(false)
    expect(document.documentElement.hasAttribute('data-dsh-glass')).toBe(false)
  })

  it('publishes the header-card width only in custom mode (2026-12-13)', () => {
    const layer = new GlassLayer(fakeCtx())
    // Shipped pair: follow the reading column, 920px remembered for the switch.
    expect(layer.getSnapshot().headerWidth).toBe('follow')
    expect(layer.getSnapshot().headerWidthPx).toBe(920)

    crossTabWrite(GLASS_ENABLED_KEY, 'true')
    // `follow` must leave the property ABSENT: the stylesheet's fallback is
    // `var(--dsh-glass-header-width, <follow expression>)`, and an empty value
    // would win the cascade and collapse the card. `NOT SET` ≠ `SET TO ''`.
    expect(document.documentElement.style.getPropertyValue('--dsh-glass-header-width')).toBe('')

    crossTabWrite('dsh.catppuccin.glass.header-width', 'custom')
    crossTabWrite('dsh.catppuccin.glass.header-width-px', '1180')
    expect(layer.getSnapshot().headerWidth).toBe('custom')
    expect(layer.getSnapshot().headerWidthPx).toBe(1180)
    expect(document.documentElement.style.getPropertyValue('--dsh-glass-header-width')).toBe('1180px')

    // Back to follow drops the declaration instead of zeroing it.
    crossTabWrite('dsh.catppuccin.glass.header-width', 'follow')
    expect(document.documentElement.style.getPropertyValue('--dsh-glass-header-width')).toBe('')

    // The setter clamps to the knob's own range, and an unknown mode string is
    // `follow` (the shipped default) rather than an error.
    layer.setHeaderWidthPx(99999)
    expect(layer.getSnapshot().headerWidthPx).toBe(HEADER_WIDTH_MAX)
    layer.setHeaderWidthPx(10)
    expect(layer.getSnapshot().headerWidthPx).toBe(HEADER_WIDTH_MIN)
    crossTabWrite('dsh.catppuccin.glass.header-width', 'gigantic')
    expect(layer.getSnapshot().headerWidth).toBe('follow')

    // Disabling the layer retracts the custom width as well.
    layer.setHeaderWidth('custom')
    expect(document.documentElement.style.getPropertyValue('--dsh-glass-header-width')).toBe(`${HEADER_WIDTH_MIN}px`)
    crossTabWrite(GLASS_ENABLED_KEY, 'false')
    expect(document.documentElement.style.getPropertyValue('--dsh-glass-header-width')).toBe('')
  })

  it('treats a null-key event (storage.clear() elsewhere) as a full reload', () => {
    const layer = new GlassLayer(fakeCtx())
    localStorage.setItem(BLUR_KEY, '17')
    localStorage.setItem(GLASS_ENABLED_KEY, 'true')
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(layer.getSnapshot().blur).toBe(17)
    expect(layer.getSnapshot().enabled).toBe(true)
  })

  it('ignores unrelated storage keys', () => {
    const layer = new GlassLayer(fakeCtx())
    const before = layer.getSnapshot()
    crossTabWrite('dsh.catppuccin.flavor', 'catppuccin-mocha')
    expect(layer.getSnapshot()).toBe(before) // same reference — nothing republished
  })

  it('mirrors the knobs onto <body> so the desktop caption probe re-reads (option C)', () => {
    // The official shell (`syncWindowsAppearance` in `lib/preload-app.cjs`)
    // re-reads its caption colour only when <body>'s style attribute or the
    // <head> subtree mutates — and its first read lands with the plugin's
    // <style> tag, before the mode attributes exist. The mirror is what makes
    // the probe see the mica caption override at mount, and what carries a
    // slider move to the native title bar afterwards.
    document.documentElement.append(document.createElement('body'))
    const body = document.body
    expect(body).not.toBeNull()
    const layer = new GlassLayer(fakeCtx())
    expect(body!.style.getPropertyValue('--dsh-glass-frost')).toBe('') // off: no mirror

    crossTabWrite(GLASS_ENABLED_KEY, 'true')
    // Identical to <html>'s value — the mirror must not become a second source.
    for (const property of [
      '--dsh-glass-blur',
      '--dsh-glass-frost',
      '--dsh-glass-brightness-black',
      '--dsh-glass-brightness-white',
      '--dsh-glass-glow',
      '--dsh-glass-gap',
      '--dsh-glass-glow-strength',
      '--dsh-glass-glow-size',
    ]) {
      expect(body!.style.getPropertyValue(property)).toBe(
        document.documentElement.style.getPropertyValue(property),
      )
    }
    expect(body!.style.getPropertyValue('--dsh-glass-frost')).toBe('0.4') // 20 / 50

    crossTabWrite('dsh.catppuccin.glass.frost', '45')
    crossTabWrite('dsh.catppuccin.glass.glow', 'true')
    expect(body!.style.getPropertyValue('--dsh-glass-frost')).toBe('0.9')
    expect(body!.style.getPropertyValue('--dsh-glass-glow')).toBe('1')

    // Disabling the layer clears the mirror: with the mode attributes gone the
    // caption override no longer applies, and this style mutation is what makes
    // the shell re-read the theme's own fill instead of keeping the mica colour.
    crossTabWrite(GLASS_ENABLED_KEY, 'false')
    expect(body!.style.getPropertyValue('--dsh-glass-frost')).toBe('')
    expect(body!.style.getPropertyValue('--dsh-glass-glow')).toBe('')
  })
})

describe('GlassLayer session-header shape (2026-12-13)', () => {
  // `glass.headerShape` is a GEOMETRY switch: it only toggles the html attribute
  // the stylesheet gates the detached card family on. The shipped value is
  // `float`, so an untouched profile must come out with no attribute at all.
  it('toggles data-dsh-glass-header-flush with the setting', () => {
    const { ctx } = recordingCtx()
    const layer = new GlassLayer(ctx)
    layer.setEnabled(true)
    expect(document.documentElement.hasAttribute('data-dsh-glass-header-flush')).toBe(false)
    layer.setHeaderShape('flush')
    expect(document.documentElement.getAttribute('data-dsh-glass-header-flush')).toBe('')
    layer.setHeaderShape('float')
    expect(document.documentElement.hasAttribute('data-dsh-glass-header-flush')).toBe(false)
  })

  it('drops the attribute when the layer is switched off', () => {
    const { ctx } = recordingCtx()
    const layer = new GlassLayer(ctx)
    layer.setEnabled(true)
    layer.setHeaderShape('flush')
    layer.setEnabled(false)
    expect(document.documentElement.hasAttribute('data-dsh-glass-header-flush')).toBe(false)
  })
})
