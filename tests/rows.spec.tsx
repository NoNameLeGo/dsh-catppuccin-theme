// @vitest-environment jsdom
/**
 * Settings-row component coverage — the harness the rows never had.
 *
 * Until now the client rows were covered by pure-logic tests plus screenshot
 * review, so interaction-level defects had no guard: item TT (per-keystroke
 * commits unmounting the row you are typing into) was found by reading code,
 * and XX is still open. Every row takes its dependencies as props (no module
 * globals), so a fake injected face is enough to render them.
 *
 * `cleanup` is explicit because this repo runs vitest without `globals`, so
 * Testing Library cannot register its own afterEach hook.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CatppuccinRow, type CatppuccinRowProps } from '../src/client/CatppuccinRow.tsx'
import { CatppuccinDetailCard, type CatppuccinDetailCardProps } from '../src/client/detail-card.tsx'
import { GlassRow, type GlassRowProps } from '../src/client/glass/glass-row.tsx'
import { CatppuccinSettingsPage, type CatppuccinSettingsPageProps } from '../src/client/settings-section.tsx'
import { ISSUES_URL, LinksRow, REPO_URL, type LinksRowProps } from '../src/client/LinksRow.tsx'
import { UPDATE_RETRY_AFTER_MS, UpdateRow, type UpdateRowProps } from '../src/client/UpdateRow.tsx'
import type { UpdateChannel } from '../src/update-check.ts'
import { zh, type CatppuccinKey } from '../src/client/locales.ts'
import { GLOW_SIZE_MAX, GLOW_SIZE_MIN, GLOW_STRENGTH_MAX, type FollowDarkFlavor, type ShikiStyle } from '../src/state.ts'

afterEach(cleanup)

/** The row stylesheet as TEXT: class names are hashed at build time, so the
 *  only stable way to assert on a rule is to read the source (same technique as
 *  tests/glass-css.spec.ts). Resolved to a string path on purpose — jsdom's
 *  `URL` is not the Node one, and readFileSync rejects it. */
const ROW_CSS = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'client', 'CatppuccinRow.module.css'),
  'utf8',
)

const t = (key: CatppuccinKey): string => zh[key]

/** Flavour buttons the row lists (`themes` is a plain display list). */
const THEMES = [{ id: 'catppuccin-mocha', label: 'Mocha', accent: '#cba6f7' }]

/** Row props with a fake injected face; returns the spies the assertions read. */
function makeRow(
  overrides: Record<string, string> = {},
  opts: { followAvailable?: boolean; followSystem?: boolean } = {},
) {
  let map = { ...overrides }
  const listeners = new Set<() => void>()
  const notify = (): void => { for (const listener of listeners) listener() }
  const setOverrides = vi.fn((next: Record<string, string>) => {
    map = next
    notify()
  })
  const setFollowSystem = vi.fn()
  const setFollowDark = vi.fn()
  const props = {
    t,
    themes: THEMES,
    current: () => 'catppuccin-mocha',
    subscribe: () => () => {},
    select: vi.fn(),
    // Issue #36: follow mode. Available by default so the block renders; a test
    // that cares passes `followAvailable: false` to model an older host.
    followAvailable: opts.followAvailable ?? true,
    followSystem: () => opts.followSystem ?? false,
    setFollowSystem,
    followDark: (): FollowDarkFlavor => 'catppuccin-mocha',
    setFollowDark,
    overrides: () => map,
    setOverrides,
    shikiStyle: (): ShikiStyle => 'default',
    setShikiStyle: vi.fn(),
    subscribePrefs: (listener: () => void) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  } as unknown as CatppuccinRowProps
  return { props, setOverrides, setFollowSystem, setFollowDark }
}

/** Open the collapsible override editor and hand back its row handles. */
function openOverrides(): { key: HTMLInputElement; value: HTMLInputElement } {
  fireEvent.click(screen.getByRole('button', { name: /自定义覆盖/ }))
  return {
    key: screen.getByLabelText(t('row.overridesKey')) as HTMLInputElement,
    value: screen.getByLabelText(t('row.overridesValue')) as HTMLInputElement,
  }
}

describe('CatppuccinRow override editor', () => {
  it('commits an edited value on blur instead of per keystroke (item TT)', () => {
    const { props, setOverrides } = makeRow({ '--dsw-static-blue-500': '#89b4fa' })
    render(<CatppuccinRow {...props} />)
    const { value } = openOverrides()

    fireEvent.change(value, { target: { value: '#ff0000' } })
    // Per-keystroke commits are what used to unmount the row mid-typing.
    expect(setOverrides).not.toHaveBeenCalled()
    expect(value.isConnected).toBe(true)

    fireEvent.blur(value)
    expect(setOverrides).toHaveBeenCalledTimes(1)
    expect(setOverrides.mock.calls[0][0]).toEqual({ '--dsw-static-blue-500': '#ff0000' })
  })

  it('keeps the row mounted while a value is cleared, and deletes it on blur', () => {
    const { props, setOverrides } = makeRow({ '--dsw-static-blue-500': '#89b4fa' })
    render(<CatppuccinRow {...props} />)
    const { value } = openOverrides()

    fireEvent.change(value, { target: { value: '' } })
    expect(setOverrides).not.toHaveBeenCalled()
    expect(value.isConnected).toBe(true) // the defect: the row vanished here

    fireEvent.blur(value)
    expect(setOverrides).toHaveBeenCalledWith({})
  })

  it('writes nothing when the value comes back unchanged', () => {
    const { props, setOverrides } = makeRow({ '--dsw-static-blue-500': '#89b4fa' })
    render(<CatppuccinRow {...props} />)
    const { value } = openOverrides()

    fireEvent.blur(value) // no edit at all
    expect(setOverrides).not.toHaveBeenCalled()
  })

  it('renames a key on blur and keeps the value, dropping a non-token key', () => {
    const { props, setOverrides } = makeRow({ '--dsw-static-blue-500': '#89b4fa' })
    render(<CatppuccinRow {...props} />)
    const { key } = openOverrides()

    fireEvent.change(key, { target: { value: '--dsw-static-green-500' } })
    fireEvent.blur(key)
    expect(setOverrides.mock.calls[0][0]).toEqual({ '--dsw-static-green-500': '#89b4fa' })

    // A key that is not a `--` token is not persistable — the entry goes away
    // instead of lingering in a shape the next read would drop anyway.
    fireEvent.change(screen.getByLabelText(t('row.overridesKey')), { target: { value: 'nope' } })
    fireEvent.blur(screen.getByLabelText(t('row.overridesKey')))
    expect(setOverrides.mock.calls[1][0]).toEqual({})
  })

  it('keeps each draft row on its own text after an earlier draft is removed (audit F5)', () => {
    // The fields are uncontrolled and the rows used their array index as the
    // React key, so removing the first draft made React reuse its DOM node for
    // the surviving row — the input kept displaying the DELETED row's key.
    const { props } = makeRow()
    render(<CatppuccinRow {...props} />)
    fireEvent.click(screen.getByRole('button', { name: /自定义覆盖/ }))

    const add = screen.getByRole('button', { name: `+ ${t('row.overridesAdd')}` })
    fireEvent.click(add)
    fireEvent.click(add)
    expect(screen.getAllByLabelText(t('row.overridesKey'))).toHaveLength(2)

    const type = (index: number, value: string): void => {
      const input = screen.getAllByLabelText(t('row.overridesKey'))[index] as HTMLInputElement
      fireEvent.change(input, { target: { value } })
      fireEvent.blur(input)
    }
    type(0, '--dsw-static-blue-500')
    type(1, '--dsw-static-green-500')

    // Remove the FIRST draft row: the survivor's field must show ITS text.
    fireEvent.click(screen.getAllByLabelText(t('row.overridesRemove'))[0] as HTMLButtonElement)
    const remaining = screen.getAllByLabelText(t('row.overridesKey')) as HTMLInputElement[]
    expect(remaining).toHaveLength(1)
    expect(remaining[0]?.value).toBe('--dsw-static-green-500')
  })
})

describe('CatppuccinRow code sample (2026-10-19)', () => {
  // The shiki pick only shows up inside code blocks, which the settings page
  // does not have — the sample is the in-place target, so it must paint from the
  // SAME token variables the real blocks read. `italic-comments` is a comment
  // COLOUR step (overlay2 → subtext0), so the comment line is the only line the
  // pick can visibly change; the colour must therefore arrive through CSS, not
  // through a prop, or the sample would be a mock.
  it('renders a sample with a comment line', () => {
    const { props } = makeRow()
    render(<CatppuccinRow {...props} />)

    const sample = screen.getByLabelText(t('row.previewCode'))
    const lines = [...sample.querySelectorAll('span')].map((span) => span.textContent)
    expect(lines).toContain('// a comment')
    expect(lines).toContain('const')
  })

  it('paints every token from the live shiki variables, never a hardcoded colour', () => {
    // Locked on the stylesheet text because the class names are hashed per
    // build: this is the contract that survives a recompile.
    const rules = [...ROW_CSS.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.(tok[A-Za-z]+)\s*\{([^}]*)\}/g)]
    expect(rules.length, 'the sample token rules disappeared').toBeGreaterThan(0)
    for (const [, name, decls] of rules) {
      expect(decls, `.${name} must read a --shiki-token-* variable`).toMatch(
        /var\(--shiki-token-[a-z-]+,\s*var\(/,
      )
      expect(decls, `.${name} must not hardcode a colour`).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    }
  })
})

describe('UpdateRow timestamp formatting', () => {
  /** Fake face whose subscribed locale listener actually re-renders the row. */
  function makeUpdateRow(initialLocale: string) {
    let locale = initialLocale
    const localeListeners = new Set<() => void>()
    const payload = {
      ok: true,
      current: '0.5.4',
      latest: '0.5.5',
      checkedAt: Date.UTC(2026, 8, 21, 12, 0, 0),
      channel: 'latest',
    }
    const props = {
      t,
      check: async () => payload,
      autoCheck: () => false,
      setAutoCheck: vi.fn(),
      channel: () => 'latest',
      setChannel: vi.fn(),
      subscribePrefs: () => () => {},
      lastAutoResult: () => null,
      subscribeConflict: () => () => {},
      conflictCount: () => 0,
      activeLocale: () => locale,
      subscribeLocale: (listener: () => void) => {
        localeListeners.add(listener)
        return () => { localeListeners.delete(listener) }
      },
    } as unknown as UpdateRowProps
    return {
      props,
      switchLocale: (next: string): void => {
        locale = next
        act(() => { for (const listener of localeListeners) listener() })
      },
    }
  }

  it('formats the check time with the active DSH locale, never the browser default (2026-09-21)', async () => {
    // `toLocaleString()` with no argument uses the JS runtime locale (= browser),
    // which is exactly the drift this guards: the interface language is DSH's own.
    const spy = vi.spyOn(Date.prototype, 'toLocaleString')
    try {
      const { props, switchLocale } = makeUpdateRow('ja')
      render(<UpdateRow {...props} />)
      fireEvent.click(screen.getByRole('button', { name: t('update.check') }))
      await waitFor(() => { expect(spy.mock.calls.some((call) => call[0] === 'ja')).toBe(true) })
      expect(spy.mock.calls.filter((call) => call.length === 0), 'called without a locale').toEqual([])

      // A language switch must re-format the timestamp, not wait for a reload.
      spy.mockClear()
      switchLocale('en')
      await waitFor(() => { expect(spy.mock.calls.some((call) => call[0] === 'en')).toBe(true) })
    } finally {
      spy.mockRestore()
    }
  })
})

/**
 * Copy selection by host kind (2026-10-03). The official Electron shell has no
 * CLI path a user can reach — its env carries no community marker and it
 * registers no `desktopProfiles` service, so the Host classifies it as
 * `official-desktop` and sends `updateSpec` (`pkg@tag`) INSTEAD of
 * `updateCommand`. The row must then show the Plugins-page route (delete →
 * re-add) rather than a command nobody there can run.
 */
describe('UpdateRow copy by host kind', () => {
  function propsFor(payload: Record<string, unknown>) {
    return {
      t,
      check: async () => payload,
      autoCheck: () => false,
      setAutoCheck: vi.fn(),
      channel: () => 'latest',
      setChannel: vi.fn(),
      subscribePrefs: () => () => {},
      lastAutoResult: () => null,
      subscribeConflict: () => () => {},
      conflictCount: () => 0,
      activeLocale: () => 'zh',
      subscribeLocale: () => () => {},
    } as unknown as UpdateRowProps
  }

  const base = {
    ok: true,
    current: '0.5.9',
    latest: '0.5.10-beta.0',
    outdated: true,
    channel: 'beta',
    profile: 'desktop',
    profileDetected: true,
    installSource: 'registry',
    code: 'ok',
  } as const

  it('offers the package spec + Plugins-page route on the official shell, never a CLI command', async () => {
    render(<UpdateRow {...propsFor({
      ...base,
      shell: 'official-desktop',
      env: 'desktop',
      updateSpec: '@nonamelego/dsh-catppuccin@beta',
    })} />)
    fireEvent.click(screen.getByRole('button', { name: t('update.check') }))
    await waitFor(() => { expect(screen.getByText('@nonamelego/dsh-catppuccin@beta')).toBeDefined() })
    expect(screen.getByText(t('update.commandHintOfficialDesktop'))).toBeDefined()
    // The copy button names what it actually copies.
    expect(screen.getByRole('button', { name: t('update.copySpec') })).toBeDefined()
    expect(screen.queryByRole('button', { name: t('update.copy') })).toBeNull()
    // No CLI shape may leak into a shell where nobody can run it.
    expect(screen.queryByText(/dsh plugin --profile/u)).toBeNull()
  })

  it('keeps the CLI command on the community shell (it has an in-app terminal)', async () => {
    const command = 'dsh plugin --profile desktop add @nonamelego/dsh-catppuccin@beta'
    render(<UpdateRow {...propsFor({
      ...base,
      shell: 'community-desktop',
      env: 'desktop',
      updateCommand: command,
    })} />)
    fireEvent.click(screen.getByRole('button', { name: t('update.check') }))
    await waitFor(() => { expect(screen.getByText(command)).toBeDefined() })
    // The hint interpolates the probed profile, so assert on the interpolated text.
    expect(screen.getByText(t('update.commandHintDesktop').replace('{profile}', 'desktop'))).toBeDefined()
    expect(screen.getByRole('button', { name: t('update.copy') })).toBeDefined()
  })

  it('keeps the terminal hint on plain web', async () => {
    render(<UpdateRow {...propsFor({
      ...base,
      shell: 'web',
      env: 'web',
      profile: 'web',
      updateCommand: 'dsh plugin --profile web add @nonamelego/dsh-catppuccin@beta',
    })} />)
    fireEvent.click(screen.getByRole('button', { name: t('update.check') }))
    await waitFor(() => { expect(screen.getByText(t('update.commandHintDetected').replace('{profile}', 'web'))).toBeDefined() })
    expect(screen.getByRole('button', { name: t('update.copy') })).toBeDefined()
  })
})

/** GlassRow props with a fake injected face over one fixed snapshot. */
function makeGlassRow(state: {
  enabled: boolean
  mode: 'mica' | 'compat'
  blur: number
  frost: number
  brightness: number
  /** Issue #26 ground-glow switch. */
  glow?: boolean
  /** Issue #31 floating-card inset, px. Unset renders as the shipped 12. */
  gap?: number
  /** Issue #32 ground-glow strength, percent of the shipped look. */
  glowStrength?: number
  /** Issue #32 follow-up glow spread, percent of the shipped radii. */
  glowSize?: number
  /** 2026-12-13 session-header width mode. Unset renders as the shipped `follow`. */
  headerWidth?: 'follow' | 'custom'
  /** 2026-12-13 custom session-header width, px. Unset renders as the shipped 920. */
  headerWidthPx?: number
  /** 2026-12-13 session-header shape. Unset renders as the shipped `float`. */
  headerShape?: 'float' | 'flush'
  dark: boolean
}) {
  // The glow switch is issue #26's and the strength is #32's; unset values
  // render as the shipped defaults (off / 100%), which also keeps every older
  // call site above valid. The object is
  // hoisted ON PURPOSE: `useSyncExternalStore` needs a cached snapshot, and a
  // fresh object per call is an infinite re-render ("getSnapshot should be
  // cached") — every GlassRow test in this file breaks if this moves back inline.
  const snapshot = {
    glow: false,
    gap: 12,
    glowStrength: 100,
    glowSize: 100,
    headerShape: 'float' as const,
    headerWidth: 'follow' as const,
    headerWidthPx: 920,
    ...state,
  }
  return {
    t,
    getState: () => snapshot,
    subscribe: () => () => {},
    setEnabled: vi.fn(),
    setMode: vi.fn(),
    setHeaderShape: vi.fn(),
    setBlur: vi.fn(),
    setFrost: vi.fn(),
    setBrightness: vi.fn(),
    setGap: vi.fn(),
    setGlow: vi.fn(),
    setGlowStrength: vi.fn(),
    setGlowSize: vi.fn(),
    setCardOverlay: vi.fn(),
    setHeaderWidth: vi.fn(),
    setHeaderWidthPx: vi.fn(),
    resetDefaults: vi.fn(),
  } as unknown as GlassRowProps
}

/** The preset group's cells, in display order. */
function presetCells(): HTMLButtonElement[] {
  const group = screen.getByRole('group', { name: t('glass.presets') })
  return [...group.querySelectorAll('button')] as HTMLButtonElement[]
}

describe('UpdateRow auto-retry (audit F6)', () => {
  it('re-reads the CURRENT channel when the 30s retry fires', async () => {
    // The check used the render-closure's channel, so switching the channel
    // after a failure made the single auto-retry query the CHANNEL IT LEFT.
    vi.useFakeTimers()
    try {
      let channelNow: UpdateChannel = 'latest'
      const calls: UpdateChannel[] = []
      const props = {
        t,
        check: async (channel: UpdateChannel) => {
          calls.push(channel)
          return { ok: false, code: 'network.upstream', error: 'timed out' }
        },
        autoCheck: () => false,
        setAutoCheck: vi.fn(),
        channel: () => channelNow,
        setChannel: vi.fn(),
        subscribePrefs: () => () => {},
        lastAutoResult: () => null,
        subscribeConflict: () => () => {},
        conflictCount: () => 0,
        activeLocale: () => 'en',
        subscribeLocale: () => () => {},
      } as unknown as UpdateRowProps
      render(<UpdateRow {...props} />)

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: t('update.check') }))
      })
      expect(calls).toEqual(['latest'])

      channelNow = 'beta' // the user switches while the retry is still pending
      await act(async () => { await vi.advanceTimersByTimeAsync(UPDATE_RETRY_AFTER_MS) })
      expect(calls).toEqual(['latest', 'beta'])
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('GlassRow presets (issue #27)', () => {
  // The group used to be a hand-rolled roving-tabindex segmented control whose
  // anchor fell to -1 when the knobs matched no preset (audit F3). Issue #27
  // replaced it with official Button atoms: every cell is a native tab stop, so
  // the group can never drop out of the tab order, and the active preset is
  // announced with aria-pressed instead of position.
  it('leaves every preset reachable when the knobs match no preset', () => {
    render(<GlassRow {...makeGlassRow({ enabled: true, mode: 'mica', blur: 7, frost: 33, brightness: 50, dark: true })} />)
    const cells = presetCells()
    expect(cells).toHaveLength(3)
    expect(cells.every((cell) => cell.tabIndex === 0)).toBe(true)
    expect(cells.filter((cell) => cell.getAttribute('aria-pressed') === 'true')).toHaveLength(0)
  })

  it('marks the matching preset as pressed', () => {
    // blur 5 / frost 20 / brightness 50 === the shipped "standard" preset.
    render(<GlassRow {...makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, dark: true })} />)
    const cells = presetCells()
    expect(cells.filter((cell) => cell.getAttribute('aria-pressed') === 'true')).toHaveLength(1)
    expect(cells[1]?.getAttribute('aria-pressed')).toBe('true')
  })
})

describe('GlassRow ground-glow switch (issue #26)', () => {
  it('renders OFF by default and writes through on click', () => {
    const props = makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, dark: true })
    render(<GlassRow {...props} />)
    const toggle = screen.getByRole('switch', { name: t('glass.glow') })
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(toggle)
    expect((props as unknown as { setGlow: (value: boolean) => void }).setGlow).toHaveBeenCalledWith(true)
  })

  it('renders ON when the state says so', () => {
    render(<GlassRow {...makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, glow: true, dark: true })} />)
    expect(screen.getByRole('switch', { name: t('glass.glow') }).getAttribute('aria-checked')).toBe('true')
  })
})

/** The material knobs sit behind the advanced fold (2026-12-10) and are
 *  collapsed by default, so every test that drives one opens it first — the
 *  same click a user makes. */
function openAdvanced(): void {
  fireEvent.click(screen.getByRole('button', { name: t('glass.advanced') }))
}

describe('GlassRow floating-card gap (issue #31)', () => {
  // The knob is a mica-only layout control: every rule it drives is gated on
  // `data-dsh-glass-float`, so in compat mode it would be a slider that moves
  // nothing. Both halves matter — the control must exist where it works and be
  // ABSENT where it does not.
  it('offers the slider plus three tiers in mica mode, writing through', () => {
    const props = makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, gap: 12, dark: true })
    render(<GlassRow {...props} />)
    openAdvanced()
    expect(screen.getByRole('slider', { name: t('glass.gap') })).toBeDefined()
    const group = screen.getByRole('group', { name: t('glass.gap') })
    const cells = [...group.querySelectorAll('button')] as HTMLButtonElement[]
    expect(cells).toHaveLength(3)
    // 12 === the shipped "standard" tier, so exactly one cell reads pressed.
    expect(cells.map((cell) => cell.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false'])
    fireEvent.click(cells[0]!)
    expect((props as unknown as { setGap: (value: number) => void }).setGap).toHaveBeenCalledWith(8)
  })

  it('hides the whole control in compat mode (it would move nothing there)', () => {
    render(<GlassRow {...makeGlassRow({ enabled: true, mode: 'compat', blur: 5, frost: 20, brightness: 50, gap: 12, dark: true })} />)
    openAdvanced()
    expect(screen.queryByRole('slider', { name: t('glass.gap') })).toBeNull()
    expect(screen.queryByRole('group', { name: t('glass.gap') })).toBeNull()
  })

  it('shows a custom value as no pressed tier', () => {
    render(<GlassRow {...makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, gap: 17, dark: true })} />)
    openAdvanced()
    const group = screen.getByRole('group', { name: t('glass.gap') })
    const pressed = [...group.querySelectorAll('button')].filter((cell) => cell.getAttribute('aria-pressed') === 'true')
    expect(pressed).toHaveLength(0)
  })
})

describe('GlassRow glow strength (issue #32)', () => {
  // The strength knob only means something while the glows are ON, so it is
  // rendered conditionally — a live slider over a switched-off effect is the
  // dead control the whole knob block already avoids behind the master switch.
  it('hides the knob while the glows are off', () => {
    render(<GlassRow {...makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, dark: true })} />)
    expect(screen.queryByRole('slider', { name: t('glass.glowStrength') })).toBeNull()
    openAdvanced()
  })

  it('shows it at the shipped 100% and writes through on drag', () => {
    const props = makeGlassRow({
      enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, glow: true, glowStrength: 100, dark: true,
    })
    render(<GlassRow {...props} />)
    openAdvanced()
    const slider = screen.getByRole('slider', { name: t('glass.glowStrength') }) as HTMLInputElement
    expect(slider.value).toBe('100')
    // The axis runs past 100 on purpose: 100% IS the 0.6.3 look, and the
    // reporter of issue #32 asked for something visibly stronger than it.
    expect(slider.max).toBe(String(GLOW_STRENGTH_MAX))
    fireEvent.change(slider, { target: { value: '160' } })
    expect((props as unknown as { setGlowStrength: (value: number) => void }).setGlowStrength).toHaveBeenCalledWith(160)
  })
})

describe('GlassRow glow spread (issue #32 follow-up)', () => {
  // Same conditional as the strength knob: no glows, no knob. The axis is
  // 100-250 on purpose — the left end IS the shipped geometry, because the
  // reporter's problem was the light piling up in a corner, not being too big.
  it('hides the knob while the glows are off', () => {
    render(<GlassRow {...makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, dark: true })} />)
    expect(screen.queryByRole('slider', { name: t('glass.glowSize') })).toBeNull()
    openAdvanced()
  })

  it('offers 100-250% while they are on, and writes through', () => {
    const props = makeGlassRow({
      enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, glow: true, glowStrength: 150, glowSize: 100, dark: true,
    })
    render(<GlassRow {...props} />)
    openAdvanced()
    const slider = screen.getByRole('slider', { name: t('glass.glowSize') }) as HTMLInputElement
    expect(slider.value).toBe('100')
    expect(slider.min).toBe(String(GLOW_SIZE_MIN))
    expect(slider.max).toBe(String(GLOW_SIZE_MAX))
    fireEvent.change(slider, { target: { value: '200' } })
    expect((props as unknown as { setGlowSize: (value: number) => void }).setGlowSize).toHaveBeenCalledWith(200)
  })
})

describe('GlassRow ground sample (2026-10-19)', () => {
  // Brightness and the glow switch move the PAGE ground, which the settings
  // page covers with its own fill — the strip is the only in-place target.
  it('renders the strip, hooked to the ground rule, while the layer is on', () => {
    const { container } = render(
      <GlassRow {...makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, dark: true })} />,
    )
    const strip = container.ownerDocument.querySelector('[data-dsh-glass-ground-sample]')
    expect(strip, 'brightness / glow lost their preview target').not.toBeNull()
    expect(screen.getByText(t('glass.previewGround'))).toBeDefined()
  })

  it('does not render it while the layer is off', () => {
    const { container } = render(
      <GlassRow {...makeGlassRow({ enabled: false, mode: 'mica', blur: 5, frost: 20, brightness: 50, dark: true })} />,
    )
    expect(container.ownerDocument.querySelector('[data-dsh-glass-ground-sample]')).toBeNull()
  })
})

describe('GlassRow mode preview (2026-10-19)', () => {
  // mica and compat restyle the header, sidebar, composer and bubbles — none of
  // which are on this page, so the picker cannot show its own result. The row
  // offers the shell's `close` instead of drawing a thumbnail that could go
  // stale (the approach the improvement list already rejected).
  const state = { enabled: true, mode: 'mica' as const, blur: 5, frost: 20, brightness: 50, dark: true }

  it('offers the way out where the settings surface can be closed', () => {
    const onPreviewMain = vi.fn()
    render(<GlassRow {...makeGlassRow(state)} onPreviewMain={onPreviewMain} />)
    fireEvent.click(screen.getByRole('button', { name: t('glass.previewMode') }))
    expect(onPreviewMain).toHaveBeenCalledTimes(1)
  })

  it('does not offer it where there is nothing to close (plugin detail card)', () => {
    render(<GlassRow {...makeGlassRow(state)} />)
    expect(screen.queryByRole('button', { name: t('glass.previewMode') })).toBeNull()
  })
})

describe('GlassRow knobs', () => {
  it('announces each slider with its unit (item Z)', () => {
    // The snapshot object must keep a stable identity: `useSyncExternalStore`
    // compares by reference and would re-render forever on a fresh object
    // (the same contract the real face honours via `overridesSnapshot`).
    const state = { enabled: true, mode: 'mica' as const, headerShape: 'float' as const, blur: 14, frost: 20, brightness: 30, gap: 12, cardOverlay: 100, dark: true }
    const props = {
      t,
      getState: () => state,
      subscribe: () => () => {},
      setEnabled: vi.fn(),
      setMode: vi.fn(),
      setHeaderShape: vi.fn(),
      setBlur: vi.fn(),
      setFrost: vi.fn(),
      setBrightness: vi.fn(),
      resetDefaults: vi.fn(),
    } as unknown as GlassRowProps
    render(<GlassRow {...props} />)

    // The qualitative tier names stay out of the dictionaries on purpose, so
    openAdvanced()
    // the contract is value+unit, not a phrase. Order follows the row: blur,
    // frost, brightness, then the issue #31 card-gap slider.
    const ranges = screen.getAllByRole('slider')
    expect(ranges.map((range) => range.getAttribute('aria-valuetext'))).toEqual(['14px', '20%', '30%', '12px', '100%'])
  })
})

describe('GlassRow knob value box (issue #27)', () => {
  /** Mount the row and return the blur box plus the injected writer spies. */
  function mountKnob(value = 14) {
    const props = makeGlassRow({ enabled: true, mode: 'mica', blur: value, frost: 20, brightness: 30, dark: true })
    render(<GlassRow {...props} />)
    openAdvanced()
    return { props, box: screen.getByRole('textbox', { name: t('glass.blur') }) }
  }

  it('does not write while the user is still typing', () => {
    const { props, box } = mountKnob()
    fireEvent.change(box, { target: { value: '22' } })
    expect(props.setBlur).not.toHaveBeenCalled()
  })

  it('commits the typed value on Enter and clamps it to the axis', () => {
    const { props, box } = mountKnob()
    fireEvent.change(box, { target: { value: '99' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(props.setBlur).toHaveBeenCalledWith(40)
  })

  it('commits on blur and snaps to the 0.5 step', () => {
    const { props, box } = mountKnob()
    fireEvent.change(box, { target: { value: '7.3' } })
    fireEvent.blur(box)
    expect(props.setBlur).toHaveBeenCalledWith(7.5)
  })

  it('drops garbage and Escape drafts without writing', () => {
    const { props, box } = mountKnob()
    fireEvent.change(box, { target: { value: 'abc' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(props.setBlur).not.toHaveBeenCalled()

    fireEvent.change(box, { target: { value: '12' } })
    fireEvent.keyDown(box, { key: 'Escape' })
    expect(props.setBlur).not.toHaveBeenCalled()
    expect((box as HTMLInputElement).value).toBe('14')
  })

  it('steps by the axis step with the arrow keys', () => {
    const { props, box } = mountKnob()
    fireEvent.keyDown(box, { key: 'ArrowUp' })
    expect(props.setBlur).toHaveBeenLastCalledWith(14.5)
    fireEvent.keyDown(box, { key: 'ArrowDown' })
    expect(props.setBlur).toHaveBeenLastCalledWith(13.5)
  })
})

/**
 * The Plugins-page card is a composition, not a fourth UI: it stacks the
 * existing rows so the plugin's own detail page offers the same knobs as the
 * General section. These tests pin that composition (a swap of any child would
 * silently change what the page shows) and that each row keeps its own
 * affordances — including the ones the schema form could never render.
 */
describe('CatppuccinDetailCard (Plugins-page card)', () => {
  /** The three injected faces the apply-side factories hand the card,
   *  minimally faked — the feedback row carries no face of its own. */
  function makeCardProps() {
    return {
      t,
      flavor: makeRow().props,
      glass: makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, dark: true }),
      update: {
        t,
        check: async () => null,
        autoCheck: () => false,
        setAutoCheck: vi.fn(),
        channel: () => 'latest',
        setChannel: vi.fn(),
        subscribePrefs: () => () => {},
        lastAutoResult: () => null,
        subscribeConflict: () => () => {},
        conflictCount: () => 0,
        activeLocale: () => 'zh-CN',
        subscribeLocale: () => () => {},
      },
    } as unknown as CatppuccinDetailCardProps
  }

  it('stacks the flavour, glass, update and feedback rows', () => {
    const { container } = render(<CatppuccinDetailCard {...makeCardProps()} />)
    expect(container.querySelector('[data-catppuccin-detail-card]')).not.toBeNull()
    const text = container.textContent ?? ''
    expect(text).toContain(t('row.title'))
    expect(text).toContain(t('glass.title'))
    expect(text).toContain(t('update.title'))
    expect(text).toContain(t('links.title'))
  })

  it('keeps the affordances a schema-generated form could not render', () => {
    render(<CatppuccinDetailCard {...makeCardProps()} />)
    // One flavour button per theme plus the follow-system choice.
    expect(screen.getAllByRole('button', { name: /Mocha|跟随系统/ }).length).toBeGreaterThan(0)
    // The glass presets and the update-check action travel with the rows.
    expect(screen.getByRole('group', { name: t('glass.presets') })).toBeTruthy()
    expect(screen.getByRole('button', { name: t('update.check') })).toBeTruthy()
    // The feedback row's two GitHub links render on the detail page too.
    expect(screen.getByRole('link', { name: t('links.issue') })).toBeTruthy()
    expect(screen.getByRole('link', { name: t('links.star') })).toBeTruthy()
  })
})

/**
 * The feedback row: pure copy plus two static URLs, no injected face. The
 * contracts worth pinning are the hrefs (a typo'd repo URL would ship
 * silently — nothing type-checks a string against GitHub) and
 * `target="_blank"` (without it the click navigates the DSH UI itself away).
 */
describe('LinksRow (feedback & support)', () => {
  const props = { t } as unknown as LinksRowProps

  it('lists both GitHub links with the right targets', () => {
    render(<LinksRow {...props} />)
    const issue = screen.getByRole('link', { name: t('links.issue') })
    const star = screen.getByRole('link', { name: t('links.star') })
    expect(issue.getAttribute('href')).toBe(ISSUES_URL)
    expect(star.getAttribute('href')).toBe(REPO_URL)
    expect(ISSUES_URL).toBe(`${REPO_URL}/issues`)
  })

  it('opens both links in a new tab so the app is never navigated away', () => {
    render(<LinksRow {...props} />)
    for (const link of [
      screen.getByRole('link', { name: t('links.issue') }),
      screen.getByRole('link', { name: t('links.star') }),
    ]) {
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toContain('noreferrer')
    }
  })
})

/**
 * The settings page (issue #27) is a composition, not a fifth implementation:
 * it adds the page heading on top of the very rows the detail card stacks. The
 * tests pin both facts — the heading copy and the row order — because a
 * reordering here silently changes what the Settings nav entry opens.
 */
describe('settings page (issue #27)', () => {
  function makePageProps() {
    return {
      t,
      close: () => {},
      flavor: makeRow().props,
      glass: makeGlassRow({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, dark: true }),
      update: {
        t,
        check: async () => null,
        autoCheck: () => false,
        setAutoCheck: vi.fn(),
        channel: () => 'latest',
        setChannel: vi.fn(),
        subscribePrefs: () => () => {},
        lastAutoResult: () => null,
        subscribeConflict: () => () => {},
        conflictCount: () => 0,
        activeLocale: () => 'zh-CN',
        subscribeLocale: () => () => {},
      },
    } as unknown as CatppuccinSettingsPageProps
  }

  it('renders the page heading and the four rows in order', () => {
    const { container } = render(<CatppuccinSettingsPage {...makePageProps()} />)
    expect(container.querySelector('[data-catppuccin-settings]')).not.toBeNull()
    expect(container.querySelector('h2')?.textContent).toBe(t('page.title'))
    const rows = [...container.querySelectorAll('[data-catppuccin-row]')]
      .map((row) => row.getAttribute('data-catppuccin-row'))
    expect(rows).toEqual(['flavor', 'glass', 'update', 'links'])
  })

  it('hands the shell close to the mode preview button', () => {
    const close = vi.fn()
    render(<CatppuccinSettingsPage {...makePageProps()} close={close} />)
    fireEvent.click(screen.getByRole('button', { name: t('glass.previewMode') }))
    expect(close).toHaveBeenCalledTimes(1)
  })
})

describe('CatppuccinRow follow mode (issue #36)', () => {
  it('renders the switch only when the host serves overrideTokens', () => {
    const available = makeRow()
    const first = render(<CatppuccinRow {...available.props} />)
    expect(screen.getByRole('switch', { name: t('row.follow') })).toBeTruthy()
    first.unmount()

    // Older hosts have no token-override API, so the feature cannot work at
    // all — a dead switch would be worse than no switch.
    const unavailable = makeRow({}, { followAvailable: false })
    render(<CatppuccinRow {...unavailable.props} />)
    expect(screen.queryByRole('switch', { name: t('row.follow') })).toBeNull()
  })

  it('reports the toggle to the injected face', () => {
    const { props, setFollowSystem } = makeRow()
    render(<CatppuccinRow {...props} />)
    fireEvent.click(screen.getByRole('switch', { name: t('row.follow') }))
    expect(setFollowSystem).toHaveBeenCalledWith(true)
  })

  it('offers the dark half only while following, and never Latte', () => {
    const idle = makeRow()
    const first = render(<CatppuccinRow {...idle.props} />)
    expect(screen.queryByRole('tablist', { name: t('row.followDark') })).toBeNull()
    first.unmount()

    const base = makeRow({}, { followSystem: true })
    const props = {
      ...base.props,
      themes: [
        { id: 'catppuccin-latte', label: 'Latte', accent: '#eff1f5' },
        { id: 'catppuccin-mocha', label: 'Mocha', accent: '#cba6f7' },
        { id: 'catppuccin-macchiato', label: 'Macchiato', accent: '#cad3f5' },
      ],
    } as unknown as CatppuccinRowProps
    render(<CatppuccinRow {...props} />)

    const list = screen.getByRole('tablist', { name: t('row.followDark') })
    const names = [...list.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)
    expect(names).toEqual(['Mocha', 'Macchiato'])
    // Mocha is already selected, so the change has to come from the other one.
    fireEvent.click(screen.getByRole('tab', { name: 'Macchiato' }))
    expect(base.setFollowDark).toHaveBeenCalledWith('catppuccin-macchiato')
  })
})
describe('help badge rides the official tooltip (2026-12-10)', () => {
  // The badge used to carry the whole explanation in a native `title`: mouse
  // only (a title never appears on keyboard focus), ~1s of hover, unstyled, and
  // dead on touch — while it holds the only explanation most knobs have.
  it('is reachable by keyboard and no longer leans on the native title', () => {
    const { props } = makeRow()
    render(<CatppuccinRow {...props} />)
    const badge = screen.getByRole('img', { name: t('row.helpLabel') })
    expect(badge.getAttribute('title'), 'the unstyled native tooltip is back').toBeNull()
    expect(badge.getAttribute('tabindex'), 'the badge is unreachable by keyboard').toBe('0')
  })

  it('shows the long copy on keyboard focus, not just on hover', () => {
    const { props } = makeRow()
    render(<CatppuccinRow {...props} />)
    const badge = screen.getByRole('img', { name: t('row.helpLabel') })
    expect(screen.queryByRole('tooltip'), 'the bubble starts closed').toBeNull()
    fireEvent.focus(badge)
    const bubble = screen.getByRole('tooltip')
    expect(bubble.textContent).toBe(t('row.help'))
    expect(badge.getAttribute('aria-describedby'), 'the bubble is not wired to the anchor').toBe(bubble.id)
  })

  it('also opens on a tap, so touch users can read the copy', () => {
    const { props } = makeRow()
    render(<CatppuccinRow {...props} />)
    fireEvent.click(screen.getByRole('img', { name: t('row.helpLabel') }))
    expect(screen.getByRole('tooltip').textContent).toBe(t('row.help'))
  })

  it('closes again when the badge loses focus', () => {
    const { props } = makeRow()
    render(<CatppuccinRow {...props} />)
    const badge = screen.getByRole('img', { name: t('row.helpLabel') })
    fireEvent.focus(badge)
    expect(screen.getByRole('tooltip')).toBeTruthy()
    fireEvent.blur(badge)
    expect(screen.queryByRole('tooltip'), 'the bubble stays open after blur').toBeNull()
  })
})
describe('GlassRow advanced fold (2026-12-10)', () => {
  // Seven sliders in one column read as a cockpit, so the material knobs are
  // folded by default. Two things have to hold: the fold really hides them (no
  // invisible Tab stops), and the four decisions that change how the skin reads
  // stay reachable without opening it.
  const onState = { enabled: true, mode: 'mica' as const, blur: 14, frost: 20, brightness: 50, gap: 12, glow: true, dark: true }

  it('opens collapsed, with the material knobs out of the document', () => {
    render(<GlassRow {...makeGlassRow(onState)} />)
    const toggle = screen.getByRole('button', { name: t('glass.advanced') })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('slider', { name: t('glass.blur') })).toBeNull()
    expect(screen.queryByRole('group', { name: t('glass.advanced') })).toBeNull()
    // …while the decisions that shape the look stay in view.
    expect(screen.getByRole('switch', { name: t('glass.enable') })).toBeTruthy()
    expect(screen.getByRole('group', { name: t('glass.presets') })).toBeTruthy()
    expect(screen.getByRole('switch', { name: t('glass.glow') })).toBeTruthy()
    expect(screen.getByText(t('glass.previewGround'))).toBeTruthy()
  })

  it('reveals every knob on one click and reports the state', () => {
    render(<GlassRow {...makeGlassRow(onState)} />)
    const toggle = screen.getByRole('button', { name: t('glass.advanced') })
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('group', { name: t('glass.advanced') })).toBeTruthy()
    // blur / frost / brightness / gap / cardOverlay / glowStrength / glowSize
    expect(screen.getAllByRole('slider')).toHaveLength(7)
  })

  it('folds back, and the collapsed block leaves the accessibility tree', () => {
    render(<GlassRow {...makeGlassRow(onState)} />)
    const toggle = screen.getByRole('button', { name: t('glass.advanced') })
    fireEvent.click(toggle)
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('slider', { name: t('glass.blur') })).toBeNull()
  })

  it('wires aria-controls to the block it actually renders', () => {
    render(<GlassRow {...makeGlassRow(onState)} />)
    const toggle = screen.getByRole('button', { name: t('glass.advanced') })
    const target = toggle.getAttribute('aria-controls')
    expect(target, 'the toggle points at nothing').toBeTruthy()
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-controls')).toBe(screen.getByRole('group', { name: t('glass.advanced') }).id)
  })
})

describe('glass row: session-header shape (2026-12-13)', () => {
  // The option exists because DSH 0.3.0 turned that bar into a full-bleed band
  // and the skin's detached card now reads as another product's chrome. Two
  // things must hold: the pick is only offered in mica mode (compat already
  // keeps the stock layout, so a "shape" pick there would be a dead control),
  // and both labels come from the dictionaries.
  const renderWith = (state: Record<string, unknown>) => {
    const snapshot = { enabled: true, blur: 5, frost: 20, brightness: 50, gap: 12, glow: false, glowStrength: 100, glowSize: 100, cardOverlay: 100, dark: true, headerShape: 'float' as const, ...state }
    const props = {
      t,
      getState: () => snapshot,
      subscribe: () => () => {},
      setEnabled: vi.fn(),
      setMode: vi.fn(),
      setHeaderShape: vi.fn(),
      setBlur: vi.fn(),
      setFrost: vi.fn(),
      setBrightness: vi.fn(),
      setGap: vi.fn(),
      setGlow: vi.fn(),
      setGlowStrength: vi.fn(),
      setGlowSize: vi.fn(),
      setCardOverlay: vi.fn(),
      resetDefaults: vi.fn(),
    } as unknown as GlassRowProps
    render(<GlassRow {...props} />)
  }

  it('offers the pick in mica mode, with both labels', () => {
    renderWith({ mode: 'mica' })
    expect(screen.getByText(t('glass.headerShape'))).toBeTruthy()
    expect(screen.getByText(t('glass.headerFloat'))).toBeTruthy()
    expect(screen.getByText(t('glass.headerFlush'))).toBeTruthy()
  })

  it('hides the pick in compat mode (the layout is already stock)', () => {
    renderWith({ mode: 'compat' })
    expect(screen.queryByText(t('glass.headerShape'))).toBeNull()
  })
})

describe('GlassRow header width (2026-12-13)', () => {
  // The session header card gained a width axis because the `follow` branch had
  // silently stopped tracking the transcript (the host moved the width variable
  // onto a sibling of the header). The picker lives in the mica-only block: in
  // compat the header is the host's own flat bar and the axis would move nothing.
  const openFold = (state: Parameters<typeof makeGlassRow>[0]) => {
    const props = makeGlassRow(state)
    render(<GlassRow {...props} />)
    fireEvent.click(screen.getByRole('button', { name: t('glass.advanced') }))
    return props
  }

  it('offers the picker in mica mode and keeps the px knob behind `custom`', () => {
    const props = openFold({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, dark: true })
    // The official `SegmentedControl` is a tablist (role=tab + aria-selected).
    const follow = screen.getByRole('tab', { name: t('glass.headerWidthFollow') })
    expect(follow.getAttribute('aria-selected')).toBe('true')
    // The shipped mode is `follow`, so the px slider must NOT be in the document
    // (a visible knob for a value nothing reads is the trap the gap knob's
    // mica-only gate documents).
    expect(screen.queryByRole('slider', { name: t('glass.headerWidthPx') })).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: t('glass.headerWidthCustom') }))
    expect(props.setHeaderWidth).toHaveBeenCalledWith('custom')
  })

  it('shows the px knob while `custom` is selected', () => {
    const props = openFold({
      enabled: true,
      mode: 'mica',
      blur: 5,
      frost: 20,
      brightness: 50,
      headerWidth: 'custom',
      headerWidthPx: 1180,
      dark: true,
    })
    const knob = screen.getByRole('slider', { name: t('glass.headerWidthPx') })
    fireEvent.change(knob, { target: { value: '1000' } })
    expect(props.setHeaderWidthPx).toHaveBeenCalledWith(1000)
  })

  it('hides the picker in compat mode (the axis would be inert there)', () => {
    openFold({ enabled: true, mode: 'compat', blur: 5, frost: 20, brightness: 50, dark: true })
    expect(screen.queryByRole('tab', { name: t('glass.headerWidthFollow') })).toBeNull()
    expect(screen.queryByRole('tab', { name: t('glass.headerWidthCustom') })).toBeNull()
  })

  it('hides the picker in flush shape (that shape switches the card family off)', () => {
    openFold({ enabled: true, mode: 'mica', blur: 5, frost: 20, brightness: 50, headerShape: 'flush', dark: true })
    expect(screen.queryByRole('tab', { name: t('glass.headerWidthFollow') })).toBeNull()
  })
})
