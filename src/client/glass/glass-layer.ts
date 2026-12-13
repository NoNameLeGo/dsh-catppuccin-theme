/**
 * Catppuccin glass layer — one toggleable glassmorphism skin over the whole
 * Web surface, riding on top of the Catppuccin themes. Everything the layer
 * owns is an effect: the CSS hooks ride a `data-dsh-glass` attribute on
 * <html> (the stylesheet only applies under it), the seam stamps ride a
 * MutationObserver, and the page-edge fade bands are DOM elements — so
 * switching the flag off (or unloading the plugin) restores the stock UI
 * exactly: no residue, no reload.
 *
 * The page ground is an AMBIENT field built from the active theme's own
 * tokens (issue #25): a same-family wash plus two low-alpha glows over the
 * `bg-base` colour (the CSS lives in glass.module.css). The brightness knob
 * mixes white/black straight into the base stop AND fades the ambience out
 * at the extremes, so a maxed-out slider still collapses to the pure-white /
 * pure-black ground. The 0.2.x animated scene (drifting blobs + hue rotation
 * + a hue knob) stays removed — the STATIC field is what makes the glass
 * fills readable; blur is not involved.
 *
 * The enable flag and every knob persist in localStorage — the in-browser
 * cache and cross-tab sync bus. The DURABLE copy of the same state lives in
 * the official settings store under the DSH home (namespace `catppuccin` / the
 * profile entry form, see `src/state.ts` — the Host declares it, the Client
 * binds whichever seam the host serves through `src/client/state-sync.ts` and
 * hydrates via `applyRemote` / `getRemoteState`):
 * required because localStorage is per-browser and per-origin, while the DSH
 * home is the machine-wide truth (see the rationale in `src/state.ts`). On
 * profiles without a usable settings transport the layer simply keeps working
 * from localStorage alone. The enable flag and knobs themselves stay
 * client-only visual preferences shared with the plugin alone, needing no host
 * configuration.
 */
import type { Context } from '@deepseek-ai/cordis'
// Type-only: pulls the theme plugin's Context merge (ctx.theme + theme/change).
import type {} from '@deepseek-ai/dsh-client-ui-theme/client'
import { startGlassSeamStamper } from './glass-seams.ts'
import { startHeaderWidthMirror } from './glass-header-width.ts'
import { GLASS_CSS_TEXT } from './glass-css.gen.ts'
import { guardedListener } from '../listener-guard.ts'
import {
  CARD_OVERLAY_MAX,
  CARD_OVERLAY_MIN,
  DEFAULT_GLASS,
  GLASS_GAP_MAX,
  GLASS_GAP_MIN,
  GLOW_SIZE_MAX,
  GLOW_SIZE_MIN,
  GLOW_STRENGTH_MAX,
  HEADER_WIDTH_MAX,
  HEADER_WIDTH_MIN,
  type GlassState,
  type HeaderWidthMode,
} from '../../state.ts'

/** html attribute selecting the glass layer: CSS hooks and page effects. */
export const GLASS_ATTRIBUTE = 'data-dsh-glass'

/** html attribute selecting the mica (floating-card) layout rules. */
export const GLASS_FLOAT_ATTRIBUTE = 'data-dsh-glass-float'

/** html attribute selecting the compatibility (stock-layout) rules. */
export const GLASS_COMPAT_ATTRIBUTE = 'data-dsh-glass-compat'

/** Set on <html> when the session header keeps upstream's flush band instead of
 *  the skin's detached glass card (2026-12-13, `glass.headerShape`). */
export const GLASS_HEADER_FLUSH_ATTRIBUTE = 'data-dsh-glass-header-flush'

/** The knob-driven custom properties `applySettings()` publishes. They live on
 *  <html> (the stylesheet's root scope) and are MIRRORED onto <body> for one
 *  reason: the official desktop shell re-reads its native caption colour when
 *  <body>'s style attribute changes (`syncWindowsAppearance` in the shell's
 *  `lib/preload-app.cjs` observes that attribute, `data-ds-dark-theme` and
 *  the <head> subtree) — see `applySettings`. */
const GLASS_KNOB_PROPERTIES = [
  '--dsh-glass-blur',
  '--dsh-glass-frost',
  '--dsh-glass-brightness-black',
  '--dsh-glass-brightness-white',
  '--dsh-glass-glow',
  '--dsh-glass-gap',
  '--dsh-glass-glow-strength',
  '--dsh-glass-glow-size',
  '--dsh-glass-card-overlay',
] as const

/** localStorage key carrying the layer enable flag. */
export const GLASS_ENABLED_KEY = 'dsh.catppuccin.glass.enabled'

/** Plugin identity stamped onto the lazily-mounted glass <style> tag (the
 *  shell's unload cleanup keys off `data-plugin`). */
const GLASS_STYLE_PLUGIN = '@nonamelego/dsh-catppuccin'
const GLASS_STYLE_TAG_ID = 'glass.module.css'

/** The lazily-mounted glass stylesheet <style> tag (undefined while the
 *  layer is off — item II: the glass CSS only enters the document while
 *  the glass layer is enabled, instead of being injected at plugin load). */
let glassStyleTag: HTMLStyleElement | null = null

/** Default state when nothing is stored yet: off (the stock UI stays stock). */
export const DEFAULT_ENABLED = DEFAULT_GLASS.enabled

/** Tunable glass knobs. */
export interface GlassSettings {
  /** Rendering mode: mica (frosted floating cards) or the stock layout with a generic glass material. */
  mode: 'mica' | 'compat'
  /**
   * Session-header shape in mica mode (2026-12-13): `float` = the shipped
   * detached glass card the transcript slides under; `flush` = upstream's own
   * full-bleed band, palette/ground only. See `docs/glass-header-shape.md`.
   */
  headerShape: 'float' | 'flush'
  /** Glass backdrop blur radius, px. */
  blur: number
  /** Glass fill opacity, 0-100 (50 = the shipped look; drives the frost multiplier). */
  frost: number
  /** Backdrop brightness, 0-100 (0 = pure black, 50 = transparent, 100 = pure white; half-range per scheme). */
  brightness: number
  /**
   * Floating-card inset, px (issue #31). The whitespace between the mica-mode
   * cards and the window edge — sidebar sheet (all four sides), header card
   * (top), trajectory card (top/bottom) and the composer bar's bottom pad.
   * Content width is untouched; the sidebar sheet narrows by the delta because
   * its margin comes out of the upstream-fixed sidebar column.
   */
  gap: number
  /**
   * Ground-glow strength, percent of the shipped 0.6.3 alphas (issue #32).
   * 100 = the look issue #25 shipped, 0 = invisible, ceiling
   * `GLOW_STRENGTH_MAX`. A separate scalar instead of "0 = off" so that every
   * existing document (`glow: true`, no strength field) resolves to 100 and
   * keeps its look — see `GlassState.glowStrength` in `src/state.ts`.
   * Only read by the stylesheet while {@link glow} is on.
   */
  glowStrength: number
  /**
   * How far the two ground glows SPREAD, percent of the shipped radii (issue
   * #32 follow-up): 100 = `58% 46%` / `48% 42%` exactly as #25 drew them, and
   * the knob only enlarges up to `GLOW_SIZE_MAX`. Radius is geometry, not
   * opacity, so the peak stays where it was and the falloff just flattens —
   * which is the fix for "the light piles up in the top-left corner".
   */
  glowSize: number
  /**
   * Fill solidity of the panels a third party renders INSIDE the composer
   * card, percent of the host's own menu-surface alpha (issue #41 material
   * half). 100 = the stock fill, which is what those panels rendered before
   * the knob existed. Collapse-vs-hide trade-off, see
   * `GlassState.cardOverlay` in `src/state.ts`.
   */
  cardOverlay: number
  /**
   * Which width the session header card (顶栏) takes: `follow` = the reading
   * column + 32px (the audit ⑤ alignment), `custom` = {@link headerWidthPx}.
   * The mica-only axis; see `GlassState.headerWidth` in `src/state.ts` for why
   * the follow branch needs the JS mirror at all.
   */
  headerWidth: HeaderWidthMode
  /** The custom header width, px (read only while {@link headerWidth} is `custom`). */
  headerWidthPx: number
  /**
   * Enable the two static ground glows (issue #26). OFF by default: the page
   * ground is the same-family WASH only, because the glows are fixed to screen
   * coordinates and every translucent pane therefore transmits a different
   * slice of them (measured: one sidebar card read ΔRGB (12,15,21) between its
   * own top and bottom with the glows on, ≤(4,4,5) with the wash alone — the
   * reporter's "三块玻璃读出三种底色"). The switch keeps the 0.6.3-beta.0 look
   * available on request instead of deleting it (issue #25 asked for it).
   */
  glow: boolean
}

/** The full state the settings row mirrors (settings + enable flag + scheme). */
export interface GlassRowState extends GlassSettings {
  /** Layer enable flag. */
  enabled: boolean
  /** Resolved palette is dark (the brightness knob darkens). */
  dark: boolean
}

/**
 * Shipped knob defaults — the knob-only view of `DEFAULT_GLASS` in
 * `src/state.ts` (the single source of truth, inlined into both bundles).
 * The shipped look aligns with the reference project
 * (DSH-Transparent-UI-Plugin / Aqua): mica mode, blur 5px, frost 20
 * (the 0-100 slider maps to a 0-1.4 alpha multiplier via frost/50, so 20
 * reads as a light frost) and neutral backdrop brightness.
 */
export const SETTINGS_DEFAULTS: GlassSettings = {
  mode: DEFAULT_GLASS.mode,
  headerShape: DEFAULT_GLASS.headerShape,
  blur: DEFAULT_GLASS.blur,
  frost: DEFAULT_GLASS.frost,
  brightness: DEFAULT_GLASS.brightness,
  gap: DEFAULT_GLASS.gap,
  glowStrength: DEFAULT_GLASS.glowStrength,
  glowSize: DEFAULT_GLASS.glowSize,
  cardOverlay: DEFAULT_GLASS.cardOverlay,
  headerWidth: DEFAULT_GLASS.headerWidth,
  headerWidthPx: DEFAULT_GLASS.headerWidthPx,
  glow: DEFAULT_GLASS.glow,
}

/** Numeric knob keys and their localStorage names. */
const NUMERIC_KEYS = {
  blur: 'dsh.catppuccin.glass.blur',
  frost: 'dsh.catppuccin.glass.frost',
  brightness: 'dsh.catppuccin.glass.brightness',
  gap: 'dsh.catppuccin.glass.gap',
  glowStrength: 'dsh.catppuccin.glass.glow-strength',
  glowSize: 'dsh.catppuccin.glass.glow-size',
  cardOverlay: 'dsh.catppuccin.glass.card-overlay',
  headerWidthPx: 'dsh.catppuccin.glass.header-width-px',
} as const
type NumericKey = keyof typeof NUMERIC_KEYS

/** Per-knob [min, max]. One table instead of the old `key === 'blur' ? 40 : 100`
 *  test: the gap knob is the first one that is NOT zero-based (4-24, issue
 *  #31), and a shared "0 to max" clamp would have silently turned its floor
 *  into 0 and its ceiling into 100. */
const NUMERIC_BOUNDS: Record<NumericKey, readonly [number, number]> = {
  blur: [0, 40],
  frost: [0, 100],
  brightness: [0, 100],
  gap: [GLASS_GAP_MIN, GLASS_GAP_MAX],
  // Issue #32: the glow strength has its own ceiling (a contrast budget, not a
  // taste number) — folding it into the 0-100 arm would snap the slider back to
  // 100 the moment it is dragged past it.
  glowStrength: [0, GLOW_STRENGTH_MAX],
  // Issue #32 follow-up: the spread is NOT zero-based either — 100% is the
  // shipped geometry and the knob only enlarges, so the floor is deliberate.
  glowSize: [GLOW_SIZE_MIN, GLOW_SIZE_MAX],
  // Issue #41 material half: percent of the host's menu alpha. Not zero-based —
  // 0% would be an invisible panel, and the floor is where the panel stops
  // reading as a surface at all.
  cardOverlay: [CARD_OVERLAY_MIN, CARD_OVERLAY_MAX],
  // 2026-12-13: the custom header width. Its own range — 480px is where the
  // host's own header starts wrapping its controls, and the ceiling is only the
  // slider's end (the stylesheet clamps to the column regardless).
  headerWidthPx: [HEADER_WIDTH_MIN, HEADER_WIDTH_MAX],
}

/** The localStorage names of the numeric knobs — the reverse of
 *  `NUMERIC_KEYS`. Used by the cross-tab `storage` handler: the event's `key`
 *  is a localStorage name (`dsh.catppuccin.glass.blur`), so it must be matched
 *  against the VALUES, never with `key in NUMERIC_KEYS` (that tests the object's
 *  property names — `blur`/`frost`/`brightness` — and is false for every real
 *  storage key, which silently killed cross-tab knob sync; audit F1). */
const NUMERIC_STORAGE_KEYS: readonly string[] = Object.values(NUMERIC_KEYS)

const MODE_KEY = 'dsh.catppuccin.glass.mode'

/** localStorage key of the session-header shape (2026-12-13). */
const HEADER_SHAPE_KEY = 'dsh.catppuccin.glass.headerShape'

/** localStorage key of the header-width MODE ('follow' or 'custom'). */
const HEADER_WIDTH_MODE_KEY = 'dsh.catppuccin.glass.header-width'

/** localStorage key of the ground-glow switch (issue #26). */
const GLOW_KEY = 'dsh.catppuccin.glass.glow'

/** Clamp a numeric knob into its `NUMERIC_BOUNDS` range. Two knobs are NOT
 *  0-100 and would silently snap back if folded into that arm: `gap` (issue
 *  #31, 4-24px) and `glowStrength` (issue #32, 0-`GLOW_STRENGTH_MAX`% — a
 *  contrast budget, not a taste number). */
function clampSetting(key: NumericKey, value: number): number {
  const [min, max] = NUMERIC_BOUNDS[key]
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : SETTINGS_DEFAULTS[key]
}

/** Read one numeric knob from localStorage (absent/parse failure means the default). */
function readSetting(key: NumericKey): number {
  try {
    const raw = localStorage.getItem(NUMERIC_KEYS[key])
    return raw === null ? SETTINGS_DEFAULTS[key] : clampSetting(key, Number(raw))
  } catch {
    return SETTINGS_DEFAULTS[key]
  }
}

/** Persist one numeric knob (storage failures keep the in-memory state). */
function writeSetting(key: NumericKey, value: number): void {
  try {
    localStorage.setItem(NUMERIC_KEYS[key], String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Read the rendering mode ('mica' or 'compat'). */
function readMode(): 'mica' | 'compat' {
  try {
    return localStorage.getItem(MODE_KEY) === 'compat' ? 'compat' : 'mica'
  } catch {
    return 'mica'
  }
}

/** Read the session-header shape ('float' or 'flush'). */
function readHeaderShape(): 'float' | 'flush' {
  try {
    return localStorage.getItem(HEADER_SHAPE_KEY) === 'flush' ? 'flush' : 'float'
  } catch {
    return 'float'
  }
}

/** Persist the rendering mode. */
function writeMode(value: 'mica' | 'compat'): void {
  try {
    localStorage.setItem(MODE_KEY, value)
  } catch {
    /* in-memory state still applies */
  }
}

/** Persist the session-header shape. */
function writeHeaderShape(value: 'float' | 'flush'): void {
  try {
    localStorage.setItem(HEADER_SHAPE_KEY, value)
  } catch {
    /* in-memory state still applies */
  }
}

/** Read the header-width mode (absent storage means the shipped `follow`). */
function readHeaderWidthMode(): HeaderWidthMode {
  try {
    return localStorage.getItem(HEADER_WIDTH_MODE_KEY) === 'custom' ? 'custom' : 'follow'
  } catch {
    return SETTINGS_DEFAULTS.headerWidth
  }
}

/** Persist the header-width mode. */
function writeHeaderWidthMode(value: HeaderWidthMode): void {
  try {
    localStorage.setItem(HEADER_WIDTH_MODE_KEY, value)
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Read the persisted enable flag (absent storage means the default). */
function readEnabled(): boolean {
  try {
    const raw = localStorage.getItem(GLASS_ENABLED_KEY)
    return raw === null ? DEFAULT_ENABLED : raw === 'true'
  } catch {
    return DEFAULT_ENABLED
  }
}

/** Persist the enable flag (storage failures keep the in-memory state). */
function writeEnabled(value: boolean): void {
  try {
    localStorage.setItem(GLASS_ENABLED_KEY, String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Read the ground-glow switch (absent storage means the shipped default: off). */
function readGlow(): boolean {
  try {
    const raw = localStorage.getItem(GLOW_KEY)
    return raw === null ? SETTINGS_DEFAULTS.glow : raw === 'true'
  } catch {
    return SETTINGS_DEFAULTS.glow
  }
}

/** Persist the ground-glow switch. */
function writeGlow(value: boolean): void {
  try {
    localStorage.setItem(GLOW_KEY, String(value))
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Resolved scheme from the theme service (falls back to the body attribute). */
function resolveDark(ctx: Context): boolean {
  try {
    return ctx.theme.getTheme().active.colorScheme === 'dark'
  } catch {
    return document.body.hasAttribute('data-ds-dark-theme')
  }
}

/**
 * The page-edge fade bands injected while enabled (ported from
 * DSH-Transparent-UI-Plugin): two fixed-position, click-through strips
 * that blur the chat content melting into the viewport edges. Both are
 * removed together on disable. The page ground itself is pure CSS (the
 * body rule), so no backdrop element is needed.
 */
const FADE_MARKUP = [
  '<span data-dsh-glass-fade="top" aria-hidden="true"></span>',
  '<span data-dsh-glass-fade="bottom" aria-hidden="true"></span>',
].join('')

/**
 * Owns the glass layer lifecycle: reads the durable enable flag and knobs,
 * and applies / retracts every layer on change. Cross-tab flips arrive through
 * the storage event; the seam observer and every subscription are released
 * when the plugin fiber is disposed.
 */
export class GlassLayer {
  private enabled = false
  private settings: GlassSettings = { ...SETTINGS_DEFAULTS }
  /** Cached snapshot for the settings row (stable reference between changes). */
  private snapshot: GlassRowState
  private readonly listeners = new Set<() => void>()
  private dark = false
  private seamDisposer: (() => void) | undefined
  /** Header-width mirror (2026-12-13): republishes the transcript width on the
   *  conversation's phase root so the header card can read it. */
  private widthMirrorDisposer: (() => void) | undefined
  private readonly ctx: Context

  /**
   * @param ctx - owning client context (listeners ride this fiber).
   */
  constructor(ctx: Context) {
    this.ctx = ctx
    this.enabled = readEnabled()
    this.reloadSettings()
    this.dark = resolveDark(ctx)
    this.snapshot = this.buildSnapshot()

    ctx.effect(() => {
      const onStorage = (event: StorageEvent): void => {
        if (event.key === null) { this.reloadSettings(); this.enabled = readEnabled(); this.sync() }
        else if (event.key === GLASS_ENABLED_KEY) {
          this.enabled = readEnabled()
          this.sync()
        } else if (
          event.key === MODE_KEY
          || event.key === HEADER_SHAPE_KEY
          || event.key === HEADER_WIDTH_MODE_KEY
          || event.key === GLOW_KEY
          || NUMERIC_STORAGE_KEYS.includes(event.key)
        ) {
          this.reloadSettings()
          if (this.enabled) this.applySettings()
          this.publish()
        }
      }
      window.addEventListener('storage', onStorage)
      // Follow the Appearance switch: the brightness knob's half-range and
      // the mix direction flip with the resolved scheme. Runs even while
      // disabled so the settings row stays correct.
      // Guarded (0.3.0 / cordis 4.2): this listener runs inside every
      // `theme.setTheme()` dispatch, including the ones our own `apply()` makes,
      // so an exception here would surface as `entry FAILED` and take the whole
      // plugin set down. See src/client/listener-guard.ts.
      const themeListener = ctx.on(
        'theme/change',
        guardedListener('glass layer', () => {
          this.dark = resolveDark(ctx)
          if (this.enabled) this.applySettings()
          this.publish()
        }),
      )
      return () => {
        window.removeEventListener('storage', onStorage)
        themeListener()
        this.unmount()
      }
    }, 'catppuccin: glass layer lifecycle')

    // Apply the restored state: mount the layer when the persisted flag is on
    // (the settings row reflects the same snapshot, so the two stay in sync).
    this.sync()
  }

  /** Current state snapshot (stable reference until the next change). */
  getSnapshot(): GlassRowState {
    return this.snapshot
  }

  /** Subscribe to snapshot changes. Returns the disposer. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /** The durable subset of the current layer state (no derived `dark`). */
  getRemoteState(): GlassState {
    return {
      enabled: this.enabled,
      mode: this.settings.mode,
      headerShape: this.settings.headerShape,
      blur: this.settings.blur,
      frost: this.settings.frost,
      brightness: this.settings.brightness,
      gap: this.settings.gap,
      glowStrength: this.settings.glowStrength,
      glowSize: this.settings.glowSize,
      cardOverlay: this.settings.cardOverlay,
      headerWidth: this.settings.headerWidth,
      headerWidthPx: this.settings.headerWidthPx,
      glow: this.settings.glow,
    }
  }

  /** Overlay durable state hydrated from the Host file: persist it to
   *  localStorage (the cache), apply it to the live layer, and republish so
   *  the settings row reflects the restored choice. */
  applyRemote(remote: GlassState): void {
    this.enabled = remote.enabled
    this.settings = {
      mode: remote.mode === 'compat' ? 'compat' : 'mica',
      headerShape: remote.headerShape === 'flush' ? 'flush' : 'float',
      blur: clampSetting('blur', remote.blur),
      frost: clampSetting('frost', remote.frost),
      brightness: clampSetting('brightness', remote.brightness),
      gap: clampSetting('gap', remote.gap),
      glowStrength: clampSetting('glowStrength', remote.glowStrength),
      glowSize: clampSetting('glowSize', remote.glowSize),
      cardOverlay: clampSetting('cardOverlay', remote.cardOverlay),
      headerWidth: remote.headerWidth === 'custom' ? 'custom' : 'follow',
      headerWidthPx: clampSetting('headerWidthPx', remote.headerWidthPx),
      glow: remote.glow === true,
    }
    writeEnabled(this.enabled)
    writeMode(this.settings.mode)
    writeHeaderShape(this.settings.headerShape)
    writeSetting('blur', this.settings.blur)
    writeSetting('frost', this.settings.frost)
    writeSetting('brightness', this.settings.brightness)
    writeSetting('gap', this.settings.gap)
    writeSetting('glowStrength', this.settings.glowStrength)
    writeSetting('glowSize', this.settings.glowSize)
    writeSetting('cardOverlay', this.settings.cardOverlay)
    writeHeaderWidthMode(this.settings.headerWidth)
    writeSetting('headerWidthPx', this.settings.headerWidthPx)
    writeGlow(this.settings.glow)
    this.sync()
  }

  /** Flip the layer: persist, then apply or retract every owned effect. */
  setEnabled(value: boolean): void {
    if (value === this.enabled) return
    this.enabled = value
    writeEnabled(value)
    this.sync()
  }

  /** Set the rendering mode ('mica' or 'compat'). */
  setMode(value: 'mica' | 'compat'): void {
    if (value === this.settings.mode) return
    this.settings.mode = value
    writeMode(value)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Set the session-header shape ('float' card or upstream's 'flush' band). */
  setHeaderShape(value: 'float' | 'flush'): void {
    if (value === this.settings.headerShape) return
    this.settings.headerShape = value
    try {
      localStorage.setItem(HEADER_SHAPE_KEY, value)
    } catch {
      /* in-memory state still applies for this tab */
    }
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Set the glass blur radius (px). */
  setBlur(value: number): void {
    const next = clampSetting('blur', value)
    if (next === this.settings.blur) return
    this.settings.blur = next
    writeSetting('blur', next)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Set the glass frost amount (0-100). */
  setFrost(value: number): void {
    const next = clampSetting('frost', value)
    if (next === this.settings.frost) return
    this.settings.frost = next
    writeSetting('frost', next)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Set the backdrop brightness (0-100: 0 = pure black, 50 = transparent, 100 = pure white). */
  setBrightness(value: number): void {
    const next = clampSetting('brightness', value)
    if (next === this.settings.brightness) return
    this.settings.brightness = next
    writeSetting('brightness', next)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /**
   * Set the floating-card inset (px, 4-24) — issue #31.
   *
   * Layout-only: it writes `--dsh-glass-gap`, which the mica rules read for the
   * sidebar sheet's margin, the header/trajectory margins and the composer
   * bar's bottom pad. No repaint of any material, so a drag is cheap; the
   * presets call it with a constant.
   */
  setGap(value: number): void {
    const next = clampSetting('gap', value)
    if (next === this.settings.gap) return
    this.settings.gap = next
    writeSetting('gap', next)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Toggle the two static ground glows (issue #26; wash-only is the default). */
  setGlow(value: boolean): void {
    if (value === this.settings.glow) return
    this.settings.glow = value
    writeGlow(value)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Set the ground-glow strength, percent of the shipped look (issue #32).
   *  Only scales the two radial layers — the wash is deliberately untouchable
   *  (it is the issue #26 default) and the switch stays the on/off. */
  setGlowStrength(value: number): void {
    const next = clampSetting('glowStrength', value)
    if (next === this.settings.glowStrength) return
    this.settings.glowStrength = next
    writeSetting('glowStrength', next)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Set the ground-glow SPREAD, percent of the shipped radii (issue #32
   *  follow-up). Geometry only: the peak alpha stays put, the falloff flattens
   *  — and positions stay hardcoded (no "where" axis, see
   *  `docs/issue-32-glow-tuning.md` §2). */
  /** Set the fill solidity of the panels rendered INSIDE the composer card,
   *  percent of the host's own menu alpha (issue #41 material half). 100 = the
   *  stock fill; the blur itself is collapsed by the stylesheet, so this is the
   *  only continuous axis left (see `docs/issue-41-composer-stacking-trap.md`
   *  §11 — with the blur left on, this knob measures as a no-op). */
  setCardOverlay(value: number): void {
    const next = clampSetting('cardOverlay', value)
    if (next === this.settings.cardOverlay) return
    this.settings.cardOverlay = next
    writeSetting('cardOverlay', next)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /**
   * Choose which width the session header card takes (2026-12-13): `follow` =
   * the reading column + 32px (audit ⑤), `custom` = {@link setHeaderWidthPx}.
   * Layout-only — it flips one custom property, so a live flip is cheap.
   */
  setHeaderWidth(value: HeaderWidthMode): void {
    const next: HeaderWidthMode = value === 'custom' ? 'custom' : 'follow'
    if (next === this.settings.headerWidth) return
    this.settings.headerWidth = next
    writeHeaderWidthMode(next)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Set the custom header width, px (480-2400). Only read while the mode is
   *  `custom`; the width the stylesheet actually renders is still clamped to the
   *  conversation column, so a value past it is not a layout break. */
  setHeaderWidthPx(value: number): void {
    const next = clampSetting('headerWidthPx', value)
    if (next === this.settings.headerWidthPx) return
    this.settings.headerWidthPx = next
    writeSetting('headerWidthPx', next)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  setGlowSize(value: number): void {
    const next = clampSetting('glowSize', value)
    if (next === this.settings.glowSize) return
    this.settings.glowSize = next
    writeSetting('glowSize', next)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Restore every knob to the shipped defaults (persisted immediately). */
  resetDefaults(): void {
    this.settings = { ...SETTINGS_DEFAULTS }
    writeMode(this.settings.mode)
    writeHeaderShape(this.settings.headerShape)
    writeSetting('blur', this.settings.blur)
    writeSetting('frost', this.settings.frost)
    writeSetting('brightness', this.settings.brightness)
    writeSetting('gap', this.settings.gap)
    writeSetting('glowStrength', this.settings.glowStrength)
    writeSetting('glowSize', this.settings.glowSize)
    writeSetting('cardOverlay', this.settings.cardOverlay)
    writeHeaderWidthMode(this.settings.headerWidth)
    writeSetting('headerWidthPx', this.settings.headerWidthPx)
    writeGlow(this.settings.glow)
    if (this.enabled) this.applySettings()
    this.publish()
  }

  /** Re-read every knob from localStorage into memory. */
  private reloadSettings(): void {
    this.settings = {
      mode: readMode(),
      headerShape: readHeaderShape(),
      blur: readSetting('blur'),
      frost: readSetting('frost'),
      brightness: readSetting('brightness'),
      gap: readSetting('gap'),
      glowStrength: readSetting('glowStrength'),
      glowSize: readSetting('glowSize'),
      cardOverlay: readSetting('cardOverlay'),
      headerWidth: readHeaderWidthMode(),
      headerWidthPx: readSetting('headerWidthPx'),
      glow: readGlow(),
    }
  }

  private buildSnapshot(): GlassRowState {
    return { ...this.settings, enabled: this.enabled, dark: this.dark }
  }

  private publish(): void {
    this.snapshot = this.buildSnapshot()
    for (const listener of this.listeners) listener()
  }

  private sync(): void {
    if (this.enabled) this.mount()
    else this.unmount()
    this.publish()
  }

  /** Write the knob-driven CSS variables and mode attributes onto <html>. */
  private applySettings(): void {
    const style = document.documentElement.style
    const dark = this.dark
    const knobs: Record<(typeof GLASS_KNOB_PROPERTIES)[number], string> = {
      '--dsh-glass-blur': `${this.settings.blur}px`,
      // Frost 0-100 → a 0-1.4 alpha multiplier (50 = 1x). Capped so max frost
      // stays translucent frosted glass instead of collapsing to a solid slab.
      '--dsh-glass-frost': String(Math.min(this.settings.frost / 50, 1.4)),
      // Backdrop brightness: dark mode darkens (0 = pure black, 50 = off),
      // light mode brightens (50 = off, 100 = pure white) — the knob's range
      // and the mix direction both follow the resolved scheme. The body
      // background rule mixes these fractions straight into the solid ground.
      '--dsh-glass-brightness-black': String(dark ? Math.max(0, (50 - this.settings.brightness) / 50) : 0),
      '--dsh-glass-brightness-white': String(dark ? 0 : Math.max(0, (this.settings.brightness - 50) / 50)),
      // Ground glows (issue #26): 1 = on, 0 = off. The stylesheet multiplies the
      // two radial layers' alpha by this, so the shipped ground is the wash alone
      // and the switch restores the 0.6.3-beta.0 look without editing the sheet.
      // The expression stays INLINE in the `background` declaration (the #25
      // invalidation trap): it is read directly there, never through a
      // intermediate custom property.
      '--dsh-glass-glow': this.settings.glow ? '1' : '0',
      // Floating-card inset (issue #31), px straight through. Every consumer
      // reads it in a `margin` / `padding` / `calc()` — never inside a
      // `color-mix`, so the #25 invalidation trap does not apply: a length that
      // travels through a custom property does recompute on change.
      '--dsh-glass-gap': `${this.settings.gap}px`,
      // Ground-glow STRENGTH (issue #32): a plain multiplier on both radial
      // alphas, 100% = the shipped 0.6.3 look. Kept as its own property rather
      // than folding it into `--dsh-glass-glow` — that one is the 0/1 switch
      // issue #26 locked, and the two answer different questions (on/off vs
      // how much). Read inline in the `background` declaration, same #25
      // invalidation trap as above.
      '--dsh-glass-glow-strength': String(this.settings.glowStrength / 100),
      // Ground-glow SPREAD (issue #32 follow-up): a multiplier on the two
      // radial SIZES only. 100% = `58% 46%` / `48% 42%` as #25 shipped them.
      // Same #25 trap — read inline in `background`, never through an
      // intermediate property.
      '--dsh-glass-glow-size': String(this.settings.glowSize / 100),
      // Card-inner panel fill (issue #41 material half): a MULTIPLIER on the
      // host's own menu-surface alpha, 1 = stock. A multiplier rather than an
      // absolute alpha on purpose — the stock alpha differs per scheme (58%
      // light / 45% dark, `palettes.ts`), and an absolute default would have to
      // pick one and silently restyle the other scheme. Read inline by the card
      // rules in `glass.module.css` (`calc(base * this)`), never through an
      // intermediate property that a `color-mix` weight would then freeze —
      // the #25 invalidation trap.
      '--dsh-glass-card-overlay': String(this.settings.cardOverlay / 100),
    }
    for (const [property, value] of Object.entries(knobs)) style.setProperty(property, value)

    // Session header card width (2026-12-13). `custom` writes the px value; the
    // `follow` branch must REMOVE the property, not set it to an empty string —
    // the stylesheet's fallback chain is `var(--dsh-glass-header-width, <follow
    // expression>)`, and an empty value would win the cascade and make the card
    // collapse instead of falling through.
    if (this.settings.headerWidth === 'custom') style.setProperty('--dsh-glass-header-width', `${this.settings.headerWidthPx}px`)
    else style.removeProperty('--dsh-glass-header-width')

    // Rendering mode: the float rules key off data-dsh-glass-float; the
    // compat (generic glass) rules key off data-dsh-glass-compat.
    const compat = this.settings.mode === 'compat'
    document.documentElement.toggleAttribute(GLASS_FLOAT_ATTRIBUTE, !compat)
    document.documentElement.toggleAttribute(GLASS_COMPAT_ATTRIBUTE, compat)
    // Session-header shape (2026-12-13): the float header recipe (detached
    // card + the -95px scroll-under shift) is skipped while this attribute is
    // on, which leaves upstream's own full-bleed band in place — palette and
    // ground still apply, because those come from the tokens, not from the
    // card rule. Only meaningful in mica mode; compat already keeps the stock
    // layout, so the attribute is harmless there.
    document.documentElement.toggleAttribute(
      GLASS_HEADER_FLUSH_ATTRIBUTE,
      this.settings.headerShape === 'flush',
    )

    // Desktop caption sync (2026-10-16): the official shell re-reads its native
    // caption colour only when <body>'s style attribute (or the <head> subtree)
    // changes — and its first read happens when this plugin's <style> tag lands,
    // i.e. BEFORE the mode attributes above exist. Mirroring the knobs onto
    // <body> is therefore what makes that probe see the mica caption override at
    // mount time, and what carries a slider move to the title bar afterwards.
    // Same values as <html>'s, so nothing else in the page moves.
    const body = document.body
    if (body !== null) for (const [property, value] of Object.entries(knobs)) body.style.setProperty(property, value)
  }

  private mount(): void {
    this.ensureStyle()
    document.documentElement.setAttribute(GLASS_ATTRIBUTE, '')
    this.applySettings()
    this.ensureFades()
    if (this.seamDisposer === undefined) this.seamDisposer = startGlassSeamStamper()
    // 2026-12-13: the header card's `follow` branch needs the transcript width,
    // which the host publishes on a sibling of the header — see
    // `glass-header-width.ts`.
    if (this.widthMirrorDisposer === undefined) this.widthMirrorDisposer = startHeaderWidthMirror()
  }

  private unmount(): void {
    document.documentElement.removeAttribute(GLASS_ATTRIBUTE)
    document.documentElement.removeAttribute(GLASS_FLOAT_ATTRIBUTE)
    document.documentElement.removeAttribute(GLASS_COMPAT_ATTRIBUTE)
    document.documentElement.removeAttribute(GLASS_HEADER_FLUSH_ATTRIBUTE)
    for (const node of document.querySelectorAll('[data-dsh-glass-fade]')) node.remove()
    this.seamDisposer?.()
    this.seamDisposer = undefined
    this.widthMirrorDisposer?.()
    this.widthMirrorDisposer = undefined
    this.releaseStyle()
    document.documentElement.style.removeProperty('--dsh-glass-header-width')
    // Drop the mirrored knobs too: with the mode attributes gone the caption
    // override no longer applies, and removing them from <body>'s style is what
    // makes the shell's caption observer re-read (and pick the theme's own
    // sidebar fill back up) instead of keeping the last mica colour.
    const body = document.body
    if (body !== null) for (const property of GLASS_KNOB_PROPERTIES) body.style.removeProperty(property)
  }

  /** Mount the glass stylesheet <style> tag (lazy — first enable only;
   *  re-append when toggling back on). The CSS text ships in the bundle as
   *  `GLASS_CSS_TEXT` (see `glass-css.gen.ts`), so no document work happens
   *  while the layer is off and only a detached/re-attached tag marks the
   *  on/off boundary after the first mount. */
  private ensureStyle(): void {
    if (glassStyleTag !== null) {
      document.head.append(glassStyleTag)
      return
    }
    const tag = document.createElement('style')
    tag.dataset.plugin = GLASS_STYLE_PLUGIN
    tag.dataset.pluginCss = GLASS_STYLE_TAG_ID
    tag.textContent = GLASS_CSS_TEXT
    document.head.append(tag)
    glassStyleTag = tag
  }

  /** Remove the lazily-mounted stylesheet tag (the layer's CSS leaves the
   *  document with it; the body attribute removal already made every rule
   *  inert). */
  private releaseStyle(): void {
    glassStyleTag?.remove()
    glassStyleTag = null
  }

  /** Insert the page-edge fade bands (or reuse the existing ones). */
  private ensureFades(): void {
    if (document.querySelector('[data-dsh-glass-fade]') !== null) return
    const holder = document.createElement('div')
    holder.innerHTML = FADE_MARKUP
    for (const node of Array.from(holder.children)) {
      if (node instanceof HTMLElement) document.body.append(node)
    }
  }
}
