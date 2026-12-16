/**
 * Catppuccin glass settings row — the second row of the plugin's own settings
 * page (issue #27) and of the plugin detail card. Holds the master on/off
 * switch plus every glass knob: mode (mica / compatibility), blur, frost and
 * backdrop brightness. Every write goes straight through to the glass layer,
 * so the skin moves live.
 *
 * Issue #27 (visual language): the two toggles are the official `Switch` atom
 * and the mode pick is the official `SegmentedControl`; the presets are
 * official `Button`s (a SegmentedControl cannot express "no preset matches").
 * The knobs stay a hand-drawn range — upstream ships no slider primitive — but
 * the value beside each slider is an editable box on the official input
 * geometry, so a precise value no longer has to be dragged.
 */
import { useId, useState, useSyncExternalStore } from 'react'
import { Button, SegmentedControl, Switch } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { SETTINGS_DEFAULTS, type GlassRowState } from './glass-layer.ts'
import { CARD_OVERLAY_MAX, CARD_OVERLAY_MIN, GLASS_GAP_MAX, GLASS_GAP_MIN, GLOW_SIZE_MAX, GLOW_SIZE_MIN, GLOW_STRENGTH_MAX, HEADER_WIDTH_MAX, HEADER_WIDTH_MIN, type HeaderWidthMode } from '../../state.ts'
import type { CatppuccinKey } from '../locales.ts'
import { HelpBadge } from '../HelpBadge.tsx'
import css from './GlassRow.module.css'
import rowCss from '../settings-row.module.css'

/** Injected business face: the layer state seat plus every knob write. */
export interface GlassRowInjected {
  /** Current layer state snapshot. */
  getState: () => GlassRowState
  /** Subscribe to layer state changes. Returns the disposer. */
  subscribe: (listener: () => void) => () => void
  /** Switch the glass layer on or off. */
  setEnabled: (enabled: boolean) => void
  /** Set the rendering mode ('mica' floating cards or 'compat' stock layout). */
  setMode: (mode: 'mica' | 'compat') => void
  /** Set the session-header shape ('float' card or upstream's 'flush' band;
   *  mica mode only — compat already keeps the stock layout). */
  setHeaderShape: (shape: 'float' | 'flush') => void
  /** Set the glass blur radius, px. */
  setBlur: (value: number) => void
  /** Set the glass frost amount, 0-100. */
  setFrost: (value: number) => void
  /** Set the backdrop brightness, 0-100. */
  setBrightness: (value: number) => void
  /** Set the floating-card inset, px (4-24) — issue #31. */
  setGap: (value: number) => void
  /** Toggle the two static ground glows (issue #26; wash-only is the default). */
  setGlow: (value: boolean) => void
  /** Set the ground-glow strength, 0-`GLOW_STRENGTH_MAX`% of the shipped look
   *  (issue #32; 100 = the 0.6.3 alphas). */
  setGlowStrength: (value: number) => void
  /** Set the ground-glow SPREAD, 100-250% of the shipped radii (issue #32
   *  follow-up; 100 = unchanged). */
  setGlowSize: (value: number) => void
  /** Set the fill solidity of the panels a third party renders inside the
   *  composer card, 30-180% of the host's own menu alpha (issue #41 material
   *  half; 100 = the stock fill). */
  setCardOverlay: (value: number) => void
  /** Choose which width the session header card takes (`follow` = the reading
   *  column, `custom` = the px knob) — 2026-12-13. Mica only. */
  setHeaderWidth: (mode: HeaderWidthMode) => void
  /** Set the custom session-header width, px (480-2400) — 2026-12-13. */
  setHeaderWidthPx: (value: number) => void
  /** Restore every knob to the shipped defaults. */
  resetDefaults: () => void
  /** Close the settings surface so the user can look at the real main UI. The
   *  only honest preview of a LAYOUT switch: mica vs compat restyles the header,
   *  sidebar, composer and bubbles, none of which live on this page. Absent
   *  where the row cannot close anything (the plugin detail card), in which case
   *  the button is not offered. */
  onPreviewMain?: () => void
}

/** Full component props: runtime share + locale seat + injected face. */
export type GlassRowProps = PropsRuntime<'settings.general.item'> & PropsLocale<'catppuccin'> & GlassRowInjected

/** Number formatting for the value box: no float noise from the 0.5 step. */
const formatValue = (value: number): string => String(Math.round(value * 100) / 100)

/**
 * One slider plus an editable value box, wired to a single number.
 *
 * Editing contract (issue #27): the box stages what is typed and commits on
 * Enter or blur — never per keystroke. Per-keystroke writes would re-run the
 * layer's setters (and the debounced persist) on every character, which is the
 * same trap item TT hit on the token-override editor. Out-of-range drafts clamp,
 * garbage reverts, Escape drops the draft, and Up/Down step by the axis step.
 */
function Knob(props: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  onChange: (value: number) => void
}): React.JSX.Element {
  const { label, value, min, max, step, unit, onChange } = props
  const [draft, setDraft] = useState<string | null>(null)
  const labelId = `${useId()}-knob`

  /** Clamp to the axis, then snap to the step (float noise rounded away). */
  const clampSnap = (n: number): number => {
    const clamped = Math.min(max, Math.max(min, Number.isFinite(n) ? n : value))
    const snapped = Math.round(clamped / step) * step
    return Math.min(max, Math.max(min, Math.round(snapped * 1000) / 1000))
  }

  const commit = (): void => {
    if (draft === null) return
    const parsed = Number.parseFloat(draft.replace(',', '.'))
    setDraft(null)
    if (!Number.isFinite(parsed)) return
    const next = clampSnap(parsed)
    if (next !== value) onChange(next)
  }

  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0

  return (
    <div className={css.knob}>
      <span className={css.knobLabel} id={labelId}>{label}</span>
      <input
        type="range"
        className={css.slider}
        min={min}
        max={max}
        step={step}
        value={value}
        // Item Z: the raw number is announced without its unit otherwise. The
        // qualitative tier names stay out of the locale dictionaries on purpose
        // (7 languages × 3 knobs of invented copy buys little over parity).
        aria-labelledby={labelId}
        aria-valuetext={`${value}${unit}`}
        style={{ '--fill': `${fill}%` } as React.CSSProperties}
        onChange={(e) => { onChange(clampSnap(Number(e.target.value))) }}
      />
      <span className={css.numberWrap}>
        <input
          type="text"
          inputMode="decimal"
          className={css.number}
          aria-labelledby={labelId}
          value={draft ?? formatValue(value)}
          onChange={(e) => { setDraft(e.target.value) }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
              e.currentTarget.blur()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              setDraft(null)
              e.currentTarget.blur()
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              // The axis step, not the browser's default caret move.
              e.preventDefault()
              setDraft(null)
              onChange(clampSnap(value + (e.key === 'ArrowUp' ? step : -step)))
            }
          }}
        />
        <span className={css.unit}>{unit}</span>
      </span>
    </div>
  )
}

/** One-click material presets — blur/frost/brightness triples the row applies
 *  through the existing setters (the debounced persist coalesces the burst
 *  into one Host write). Brightness stays neutral (50) so every preset works
 *  in both schemes; the knobs remain for fine tuning. */
const GLASS_PRESETS: readonly { id: string; key: CatppuccinKey; blur: number; frost: number; brightness: number }[] = [
  { id: 'clear', key: 'glass.presetClear', blur: 0, frost: 8, brightness: 50 },
  { id: 'standard', key: 'glass.presetStandard', blur: SETTINGS_DEFAULTS.blur, frost: SETTINGS_DEFAULTS.frost, brightness: SETTINGS_DEFAULTS.brightness },
  { id: 'frosted', key: 'glass.presetFrosted', blur: 12, frost: 45, brightness: 50 },
]

/**
 * Floating-card inset presets (issue #31) — a SEPARATE axis from the material
 * presets above, and deliberately not folded into them: `activePreset` matches
 * on the blur/frost/brightness triple, so a gap-only change would otherwise
 * flip the material row to "custom" for no reason. The three tiers sit inside
 * the knob's 4-24 range; the slider stays for anything in between.
 */
const GAP_PRESETS: readonly { id: string; key: CatppuccinKey; gap: number }[] = [
  { id: 'compact', key: 'glass.gapCompact', gap: 8 },
  { id: 'standard', key: 'glass.gapStandard', gap: SETTINGS_DEFAULTS.gap },
  { id: 'loose', key: 'glass.gapLoose', gap: 20 },
]

/** Id of the folded block, wired to the toggle's aria-controls attribute. */
const ADVANCED_ID = 'catppuccin-glass-advanced'
/**
 * Render the glass row: title, the master switch, and — while enabled — the
 * mode picker and every knob.
 * @param props - composed slot props.
 * @returns the settings row.
 */
export function GlassRow({ t, getState, subscribe, setEnabled, setMode, setHeaderShape, setBlur, setFrost, setBrightness, setGap, setGlow, setGlowStrength, setGlowSize, setCardOverlay, setHeaderWidth, setHeaderWidthPx, resetDefaults, onPreviewMain }: GlassRowProps): React.JSX.Element {
  const state = useSyncExternalStore(subscribe, getState)
  const { enabled, mode, headerShape, blur, frost, brightness, gap, glow, glowStrength, glowSize, cardOverlay, headerWidth, headerWidthPx, dark } = state

  // The brightness knob only ever offers the half that makes sense for the
  // resolved scheme: dark mode darkens (0-50), light mode brightens (50-100).
  const bgMin = dark ? 0 : 50
  const bgMax = dark ? 50 : 100
  const bgDisplay = Math.min(bgMax, Math.max(bgMin, brightness))

  // The preset whose knobs exactly match the live state (none = custom).
  const activePreset = GLASS_PRESETS.find(
    (p) => p.blur === blur && p.frost === frost && p.brightness === brightness,
  )?.id ?? ''

  // Issue #31: same idea on the layout axis, matched only on `gap`.
  const activeGapPreset = GAP_PRESETS.find((p) => p.gap === gap)?.id ?? ''

  // Folded by default (2026-12-10); component-local on purpose — see the note below.
  const [advancedOpen, setAdvancedOpen] = useState(false)

  // 2026-12-10 (user-facing): the material sliders are FOLDED by default, so the
  // row opens with the four decisions that actually change how the skin reads
  // (master switch, mode, preset, the two page-ground controls) instead of seven
  // sliders. The state is component-local on purpose: persisting "was the fold
  // open" would add a durable field, and a durable field means touching the five
  // places AGENTS.md lists for schema changes (issue #38 was the last time one
  // of them was forgotten).

  return (
    <div className={rowCss.row} data-catppuccin-row="glass">
      <div className={rowCss.title}>
        {t('glass.title')}
        <HelpBadge label={t('glass.helpLabel')} help={t('glass.help')} />
      </div>
      <div className={rowCss.desc}>{t('glass.description')}</div>
      <div className={css.controls}>
        <div className={css.row}>
          <span className={css.rowLabel}>{t('glass.enable')}</span>
          <Switch checked={enabled} onChange={(next) => { setEnabled(next) }} label={t('glass.enable')} />
        </div>
        {enabled && (
          <>
            <div className={css.row}>
              <span className={css.rowLabel}>{t('glass.mode')}</span>
              <SegmentedControl
                id="catppuccin-glass-mode"
                label={t('glass.mode')}
                value={mode}
                options={[
                  { value: 'mica' as const, label: t('glass.modeMica') },
                  { value: 'compat' as const, label: t('glass.modeCompat') },
                ]}
                onChange={(next) => { setMode(next) }}
              />
              {/* Mode restyles surfaces that are NOT on this page (header card,
                  sidebar sheet, composer, bubbles), so the picker cannot show
                  its own result. Closing the settings surface is the only
                  preview that is not a drawing of the UI — and unlike a
                  thumbnail it cannot go stale. */}
              {onPreviewMain !== undefined && (
                <Button size="sm" variant="ghost" onClick={onPreviewMain}>
                  {t('glass.previewMode')}
                </Button>
              )}
            </div>
            <div className={css.rowHint}>{t('glass.modeHint')}</div>
            {/* 2026-12-13: the session header's shape. MICA ONLY — compat keeps
                the stock layout already, so the pick has no meaning there (same
                gating as the gap knob below). The control lives next to the mode
                because both are LAYOUT decisions the settings page cannot show:
                the header is not on this page, hence the same preview button. */}
            {mode === 'mica' && (
              <>
                <div className={css.row}>
                  <span className={css.rowLabel}>{t('glass.headerShape')}</span>
                  <SegmentedControl
                    id="catppuccin-glass-header-shape"
                    label={t('glass.headerShape')}
                    value={headerShape}
                    options={[
                      { value: 'float' as const, label: t('glass.headerFloat') },
                      { value: 'flush' as const, label: t('glass.headerFlush') },
                    ]}
                    onChange={(next) => { setHeaderShape(next) }}
                  />
                </div>
                <div className={css.rowHint}>{t('glass.headerHint')}</div>
                {/* 2026-12-16: only the detached header is a rimmed glass card.
                    Flush keeps upstream's band with no rim, so the hierarchy
                    note would be false there. This explains the intentional
                    rim/fill tiers, not a new control. */}
                {headerShape === 'float' && (
                  <div className={css.rowHint} data-dsh-glass-rim-hint="">{t('glass.rimHint')}</div>
                )}
              </>
            )}
            <div className={css.row}>
              <span className={css.rowLabel}>{t('glass.presets')}</span>
              <div className={css.presetGroup} role="group" aria-label={t('glass.presets')}>
                {GLASS_PRESETS.map((preset) => (
                  <Button
                    key={preset.id}
                    size="sm"
                    variant={activePreset === preset.id ? 'primary' : 'outline'}
                    aria-pressed={activePreset === preset.id}
                    onClick={() => {
                      setBlur(preset.blur)
                      setFrost(preset.frost)
                      setBrightness(preset.brightness)
                    }}
                  >
                    {t(preset.key)}
                  </Button>
                ))}
              </div>
            </div>
            {/* Issue #26 / 2026-12-10: the ground glows are opt-in, and they stay
                OUTSIDE the advanced fold even though every other material knob
                moved into it. It is a different axis from the panes — a light
                field fixed to the screen — and together with the strip below it
                is the only in-place proof that the page ground moved. */}
            <div className={css.row}>
              <span className={css.rowLabel}>{t('glass.glow')}</span>
              <Switch checked={glow} onChange={(next) => { setGlow(next) }} label={t('glass.glow')} />
            </div>
            <div className={css.rowHint}>{t('glass.glowHint')}</div>

            {/* Ground sample: brightness and the glow switch move the PAGE
                ground, which this dialog covers with its own bluish fill — so
                both knobs were unverifiable in place. The strip is painted by
                the body's ground rule itself (`glass.module.css` lists both
                selectors, one declaration), so what it shows is the page, not
                an illustration of it. No blur: the strip IS the ground. */}
            <div className={css.sampleRow}>
              <span className={css.knobLabel}>{t('glass.previewGround')}</span>
              <div className={css.groundSample} data-dsh-glass-ground-sample="" aria-hidden="true" />
            </div>
            <div className={css.rowHint}>{t('glass.previewGroundHint')}</div>

            {/* 2026-12-10 (user-facing): seven sliders in one column made the row
                read as a cockpit. The fold keeps the decisions that change the
                look (master switch / mode / preset / the two page-ground
                controls) in view and puts pure material tuning behind one
                button. The block is NOT rendered while collapsed, so no folded
                control can sit invisibly in the Tab order. */}
            <button
              type="button"
              className={css.advancedToggle}
              aria-expanded={advancedOpen}
              aria-controls={ADVANCED_ID}
              aria-label={t('glass.advanced')}
              onClick={() => { setAdvancedOpen((open) => !open) }}
            >
              <span className={css.advancedChevron} aria-hidden="true">{advancedOpen ? '▾' : '▸'}</span>
              <span>{t('glass.advanced')}</span>
            </button>

            {advancedOpen && (
              <div className={css.advanced} id={ADVANCED_ID} role="group" aria-label={t('glass.advanced')}>
            <Knob label={t('glass.blur')} value={blur} min={0} max={40} step={0.5} unit="px" onChange={setBlur} />
            <Knob label={t('glass.frost')} value={frost} min={0} max={100} step={1} unit="%" onChange={setFrost} />
            <Knob label={t('glass.brightness')} value={bgDisplay} min={bgMin} max={bgMax} step={1} unit="%" onChange={setBrightness} />
            <div className={css.rowHint}>
              {t(dark ? 'glass.brightnessHintDark' : 'glass.brightnessHintLight')}
            </div>
            {/* Issue #31: the floating-card inset. MICA ONLY — in compat mode
                the layout rules are all gated on data-dsh-glass-float, so this
                knob would move nothing while looking perfectly live. The hint
                says so instead of leaving a dead slider on screen. */}
            {mode === 'mica' && (
              <>
                <div className={css.row}>
                  <span className={css.rowLabel}>{t('glass.gap')}</span>
                  <div className={css.presetGroup} role="group" aria-label={t('glass.gap')}>
                    {GAP_PRESETS.map((preset) => (
                      <Button
                        key={preset.id}
                        size="sm"
                        variant={activeGapPreset === preset.id ? 'primary' : 'outline'}
                        aria-pressed={activeGapPreset === preset.id}
                        onClick={() => { setGap(preset.gap) }}
                      >
                        {t(preset.key)}
                      </Button>
                    ))}
                  </div>
                </div>
                <Knob label={t('glass.gap')} value={gap} min={GLASS_GAP_MIN} max={GLASS_GAP_MAX} step={1} unit="px" onChange={setGap} />
                <div className={css.rowHint}>{t('glass.gapHint')}</div>
                {/* Issue #41 material half: the one continuous axis left after the
                    borrowed menu blur collapsed to `none`. 100% = the host's own
                    menu alpha (so an untouched profile is unchanged); dragging it
                    down lets the panel transmit the transcript underneath, dragging
                    it up turns the panel into a clean plate. NOT a blur-radius
                    knob: measured on the live shell, 40px and 14px are the same
                    flat grey — only on/off does anything. */}
                <Knob
                  label={t('glass.cardOverlay')}
                  value={cardOverlay}
                  min={CARD_OVERLAY_MIN}
                  max={CARD_OVERLAY_MAX}
                  step={5}
                  unit="%"
                  onChange={setCardOverlay}
                />
                <div className={css.rowHint}>{t('glass.cardOverlayHint')}</div>
                {/* 2026-12-13: the session header card's width. Mica only, same
                    reason as the two knobs above — the card geometry lives in the
                    float rules; in compat mode the header is the host's own flat
                    bar and this picker would move nothing. `follow` is the
                    shipped mode: the top bar tracks the reading column, which is
                    what the transcript drag needs to reach. `custom` exists
                    because a header glued to the transcript can never be made
                    wider than it, and that is exactly what was asked for.
                    Also gated on `headerShape === 'float'`: the `flush` shape
                    turns the whole card family off (it IS upstream's full-bleed
                    band), so there is no card width left to set — a live-looking
                    slider there would be a control with no target. */}
                {headerShape === 'float' && (
                  <>
                    <div className={css.row}>
                      <span className={css.rowLabel}>{t('glass.headerWidth')}</span>
                      <SegmentedControl
                        id="catppuccin-glass-header-width"
                        label={t('glass.headerWidth')}
                        value={headerWidth}
                        options={[
                          { value: 'follow' as const, label: t('glass.headerWidthFollow') },
                          { value: 'custom' as const, label: t('glass.headerWidthCustom') },
                        ]}
                        onChange={(next) => { setHeaderWidth(next) }}
                      />
                    </div>
                    {headerWidth === 'custom' && (
                      <Knob
                        label={t('glass.headerWidthPx')}
                        value={headerWidthPx}
                        min={HEADER_WIDTH_MIN}
                        max={HEADER_WIDTH_MAX}
                        step={10}
                        unit="px"
                        onChange={setHeaderWidthPx}
                      />
                    )}
                    <div className={css.rowHint}>{t('glass.headerWidthHint')}</div>
                  </>
                )}
              </>
            )}

            {/* Issue #32: how strong the glows read. Rendered ONLY while the
                switch above is on — with the glows off this knob would be a
                control with no target (the same reason the whole knob block
                hides behind the master switch). 100% is the shipped 0.6.3
                look, so a user who only drags this one number still knows
                where "unchanged" is. */}
            {glow && (
              <>
                <Knob
                  label={t('glass.glowStrength')}
                  value={glowStrength}
                  min={0}
                  max={GLOW_STRENGTH_MAX}
                  step={5}
                  unit="%"
                  onChange={setGlowStrength}
                />
                {/* Issue #32 follow-up: how far they SPREAD. Same conditional:
                    a spread knob over switched-off glows is a dead control. The
                    axis starts at 100% (= the shipped geometry) on purpose —
                    the whole point is that the light stops piling up in one
                    corner, so "smaller than shipped" is not a useful end. */}
                <Knob
                  label={t('glass.glowSize')}
                  value={glowSize}
                  min={GLOW_SIZE_MIN}
                  max={GLOW_SIZE_MAX}
                  step={5}
                  unit="%"
                  onChange={setGlowSize}
                />
              </>
            )}

              </div>
            )}

            <div className={css.row}>
              <Button size="sm" variant="outline" onClick={() => { resetDefaults() }}>
                {t('glass.reset')}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
