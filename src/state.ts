/**
 * Durable Catppuccin state — the shared contract between the two halves.
 *
 * Why this exists: localStorage is scoped per origin, so it is the wrong place
 * for the ONLY copy of a preference. It is per-browser (two browsers on one
 * machine disagree), per-loopback-port (a second Desktop instance that lands
 * on the next free port gets a different origin — the official shell pins
 * `19387` and `anywhere-labs/dsh-desktop` starts at `43120` and increments on
 * a bind collision, both observed 2026-09-24), and it disappears whenever the
 * user clears site data. The durable copy lives in the official settings seam
 * under the DSH home, which is the machine-wide truth every browser and every
 * profile entry reads.
 *
 * (Historical note, corrected 2026-09-24: the 0.5.0 rationale claimed DSH
 * Desktop launched the profile with `--port 0`, "a fresh random port every
 * launch". That was already untrue when 0.5.0 shipped — the community shell
 * pinned a stable port on 2026-08-21, and the official shell passes an
 * explicit `--port 19387`. The design is unchanged and still justified by the
 * reasons above, but do not repeat the port-per-launch claim.)
 *
 * Since 0.5.0 the DURABLE copy lives in the official settings seam, which
 * persists under the DSH home exactly like the legacy
 * `$DSH_HOME/catppuccin-state.json` did — origin-independent, so it survives
 * the Desktop's per-launch port churn. The legacy file is kept as a
 * read-only migration source (`src/legacy-state.ts`) and rolled into the
 * settings document once (`src/index.ts`). Browser localStorage remains the
 * in-browser cache and cross-tab sync bus, and the Client's fallback when the
 * settings transport is unavailable. This module is dependency-free so both
 * bundles inline it (like `update-check.ts`).
 *
 * The seam itself is version-dependent (issue #15): DSH <= 0.1.6-alpha.2
 * serves a Client `ctx.settingsScope` bound to a namespace the plugin
 * registers itself (`CATPPUCCIN_SETTINGS_NS`), while >= 0.1.7-alpha.1 serves
 * `ctx.configForms` projecting the plugin's volatile `Config` form, keyed by
 * the PROFILE ENTRY ID (`CATPPUCCIN_ENTRY_ID`). Both are addressed from this
 * one contract (see `src/client/state-sync.ts`).
 */
export const STATE_VERSION = 1

/** Release channels the update check knows about (a persisted preference;
 *  `selectNewest` in `update-check.ts` consumes it). */
export type UpdateChannel = 'latest' | 'beta'

/** Shiki syntax-highlighting style variants (see `src/client/shiki-tokens.ts`). */
export type ShikiStyle = 'default' | 'italic-comments'

/** Legacy settings namespace (DSH <= 0.1.6-alpha.2): the Host registers it
 *  through `settings.installSection`, the Client binds it through
 *  `ctx.settingsScope` (see `src/settings-catppuccin.ts`). */
export const CATPPUCCIN_SETTINGS_NS = 'catppuccin'

/**
 * Profile entry id carrying the plugin (DSH >= 0.1.7-alpha.1): the settings
 * service projects our volatile `Config` into a form named by the ACTIVE
 * PROFILE ENTRY's id, so this constant is the new seam's namespace.
 *
 * It is a CONTRACT with `cordis.patch.yml`: the `insert` row whose `name` is
 * `@nonamelego/dsh-catppuccin` must keep `id: dsh-catppuccin`, because the
 * Client can only address the form by that id (asserted by
 * `tests/settings-seam.spec.ts`). A user who renames the entry loses the new
 * seam and degrades to localStorage-only — the legacy seam is unaffected,
 * since that namespace is registered by the plugin itself.
 */
export const CATPPUCCIN_ENTRY_ID = 'dsh-catppuccin'

/** State file name under the DSH home (kept next to the Desktop-managed
 *  `cordis.patch.yml` so it survives the Desktop's per-launch port churn). */
export const STATE_FILENAME = 'catppuccin-state.json'

/**
 * Whether a raw settings view carries a user layer at all.
 *
 * The two seams answer this differently and the difference is load-bearing
 * (issue #15): the NEW form's `user` is the profile patch's `override`, which
 * `configEditor.configuration()` defaults to `{}` — so "absent" arrives as an
 * EMPTY OBJECT, and `!== undefined` would be true forever. The LEGACY
 * document omits the field entirely when the document holds no such section,
 * so the old `!== undefined` test stays correct there. Callers must use the
 * predicate their channel defines (see `src/client/state-sync.ts`).
 * @param user - a snapshot's raw user layer.
 * @returns whether it holds at least one entry.
 */
export function hasUserLayerSection(user: unknown): boolean {
  return typeof user === 'object' && user !== null && !Array.isArray(user) && Object.keys(user).length > 0
}

/** The four registered Catppuccin theme ids. MUST stay in sync with the
 *  `themeId` of `CATPPUCCIN_FLAVORS` in `src/client/palettes.ts` — guarded by
 *  `tests/state.spec.ts` — because the persisted flavour value IS the theme id. */
export const CATPPUCCIN_THEME_IDS = [
  'catppuccin-latte',
  'catppuccin-frappe',
  'catppuccin-macchiato',
  'catppuccin-mocha',
] as const

/** A persisted flavour choice: one registered theme id or `off` (fall back to
 *  the official theme). */
export type FlavorValue = (typeof CATPPUCCIN_THEME_IDS)[number] | 'off'

/**
 * The LIGHT end of "follow the OS" (issue #36). Latte is the only light
 * flavour Catppuccin ships, so the light half is a constant instead of a
 * setting — a picker here would offer exactly one real option.
 */
export const FOLLOW_LIGHT_FLAVOR = 'catppuccin-latte' as const

/** The flavours the follow mode may use for its DARK end. Only the three dark
 *  flavours: Latte here would paint a light palette into the dark half. */
export const FOLLOW_DARK_FLAVORS = [
  'catppuccin-frappe',
  'catppuccin-macchiato',
  'catppuccin-mocha',
] as const

/** The dark end of follow mode (one of {@link FOLLOW_DARK_FLAVORS}). */
export type FollowDarkFlavor = (typeof FOLLOW_DARK_FLAVORS)[number]

/** Shipped follow-mode dark end: Mocha, Catppuccin's most common dark pick. */
export const DEFAULT_FOLLOW_DARK: FollowDarkFlavor = 'catppuccin-mocha'

/** Shipped follow-mode flag: off, i.e. 0.6.x behaviour exactly. */
export const DEFAULT_FOLLOW_SYSTEM = false

/** Durable glass-layer settings (no derived `dark` field — that resolves at
 *  runtime from the active theme). */
export interface GlassState {
  /** Layer enable flag. */
  enabled: boolean
  /** Rendering mode. */
  mode: 'mica' | 'compat'
  /**
   * Session-header shape in mica mode (2026-12-13).
   *
   * `float` = the shipped look since 0.6: the top bar becomes a detached glass
   * card that the transcript scrolls UNDER (the `-95px` shift). `flush` keeps
   * upstream's own box — a full-bleed band with its 0.5px bottom border that the
   * content never passes behind — and only the palette/ground applies.
   *
   * Why an option and not a flip: DSH 0.3.0 redesigned that bar as a flush band
   * with a view-tab strip (对话/轨迹/…); the detached card now reads as a
   * different product's chrome. Flipping the default would silently restyle
   * every existing profile, so the shipped value stays `float` and the row
   * exposes the choice. See `docs/glass-header-shape.md`.
   */
  headerShape: 'float' | 'flush'
  /** Glass blur radius, px (0-40). */
  blur: number
  /** Glass fill frost, 0-100. */
  frost: number
  /** Backdrop brightness, 0-100. */
  brightness: number
  /**
   * Floating-card inset, px (issue #31, {@link GLASS_GAP_MIN}..{@link GLASS_GAP_MAX}).
   *
   * The whitespace between every mica-mode card and the window edge: the
   * sidebar sheet's margin on all four sides, the header card's top margin,
   * the trajectory card's top/bottom margin and the composer bar's bottom pad.
   * ONE knob for all of them, because they were all a hardcoded 12px and the
   * reporter's problem ("在我这块屏上略挤") is the whole chrome reading tight,
   * not one card.
   *
   * It deliberately does NOT touch content width: the chat column keeps its
   * upstream-computed width and the reading-column gutter (`calc(100% - 32px)`)
   * stays a literal. The sidebar SHEET does narrow by the delta, because its
   * margin is taken out of the (upstream-fixed) sidebar column — that trade is
   * the documented semantics, see `docs/issue-gh-31-card-gap.md`.
   */
  gap: number
  /**
   * How strong the ground glows read, percent of the shipped 0.6.3 look
   * (`GLOW_STRENGTH_DEFAULT` = 100 = the alphas issue #25 shipped; 0 = gone).
   * Only meaningful while {@link glow} is on — a separate scalar instead of
   * folding the switch into the number, because the settings seam reads
   * "resolves to the shipped default" as "no user choice yet": merging the two
   * would make every existing `glow: true` document (which has no strength
   * field) resolve to 0 and silently switch the glows off.
   *
   * The ceiling is a PROVISIONAL, deliberately conservative number: the glows
   * are painted under text, and Latte is the strictest scheme (both glows sit
   * on `#eff1f5`). 200% keeps the brand glow's peak alpha at 24%, which is the
   * last step that plausibly leaves `label-primary` at AA over the brightest
   * patch — the CDP contrast run that pins the real limit is listed as an open
   * item in `docs/issue-32-glow-tuning.md` §6. Lower this constant if that run
   * disagrees; never raise it without one.
   */
  glowStrength: number
  /**
   * How far the two ground glows SPREAD, percent of the shipped 0.6.3 geometry
   * (issue #32 follow-up, 100 = `58% 46%` / `48% 42%` as #25 drew them).
   * `GLOW_SIZE_MIN` is 100 on purpose — the knob only ENLARGES, and its left
   * end is the shipped look, so "unchanged" is always reachable without
   * guessing. Enlarging keeps the peak alpha where it was (the radius is
   * geometry, not opacity) and flattens the falloff, which is the answer to
   * the reporter's real complaint: at 200% strength on Latte the TWO centre
   * patches read as "a stuck-on colour dab"; spreading them does not touch the
   * peak, it just stops the light piling up in the corner. It also LOWERS the
   * per-pane variation issue #26 measured, because the gradient slope across a
   * pane shrinks with the radius.
   *
   * Only meaningful while {@link glow} is on. Positions stay hardcoded — the
   * "where is the light" axis is deliberately not exposed (see
   * `docs/issue-32-glow-tuning.md` §2).
   */
  glowSize: number
  /**
   * Fill solidity of the composer card's INNER floating panels, in percent of
   * the host's own menu-surface alpha (issue #41 material half, 2026-11-17).
   * 100 = exactly the stock menu fill (`palettes.ts`: `bg-layer-3` at 58% light
   * / 45% dark), which is what a panel borrowing `--dsw-menu-surface-fill`
   * inside the card rendered before this knob existed — so an untouched profile
   * is byte-identical.
   *
   * Why this axis and not a blur slider: measured on the live shell, the blur
   * radius is NOT a continuum. With `blur(40px)` and `blur(14px)` the surviving
   * high-pass structure inside a 420×320 panel read 0.12% / 0.32% of the
   * unpaneled pixels (both read as flat grey), and only removing the filter
   * outright restored 54%. So the fix collapses the blur to `none` in the card
   * subtree, and what is left to trade is how much the panel hides what is
   * behind it: at `none`, alpha 45% kept 56% structure, 60% → 35%, 75% → 10%,
   * 90% → 4%. Low = you can still read the transcript through the panel, high =
   * the panel is a clean plate. Numbers in
   * `docs/issue-41-composer-stacking-trap.md` §11.
   */
  cardOverlay: number
  /**
   * Which width the mica-mode session header card (顶栏 / title card) takes:
   * {@link HeaderWidthMode}. `follow` = the reading column + 32px, the audit ⑤
   * alignment with the composer card; `custom` = {@link headerWidthPx}.
   *
   * Why the axis exists at all: the header card reads
   * `--dsh-chat-user-width` to line up with the transcript, but DSH 0.3.0
   * publishes that variable on `[data-conversation-content]` — a SIBLING of the
   * header — so the header could never see a drag (see
   * `docs/header-width-follow.md`). The client mirrors the value onto the
   * `[data-phase]` root so `follow` works again, and this knob is the escape
   * hatch for "I want it wider than the transcript".
   */
  headerWidth: HeaderWidthMode
  /**
   * The custom header width, px ({@link HEADER_WIDTH_MIN}..{@link HEADER_WIDTH_MAX}).
   * Read only while {@link headerWidth} is `custom`; kept as a separate field
   * instead of "0 = follow" because the settings seam reads "resolves to the
   * shipped defaults" as "no user choice yet" — a sentinel would have made
   * every custom width below the floor indistinguishable from "untouched".
   */
  headerWidthPx: number
  /**
   * The optional ground GLOWS (issue #26, 2026-10-16). The page ground is
   * always a same-family wash (the "C" answer to the reporter's report: the
   * wash gives the glass something to transmit without localising the
   * brightness); this knob adds back the two static radial glows that shipped
   * in 0.6.3-beta.0 (issue #25) for users who liked them.
   *
   * Default OFF, and that default IS the reported fix: the glows are fixed to
   * screen coordinates while the glass panes sit elsewhere, so each pane
   * transmits a different slice of them — measured on the live page, one
   * sidebar card read ΔRGB (12,15,21) between its own top and bottom with the
   * glows on, and ≤(4,4,5) with the wash alone (see
   * `docs/issue-26-ambient-ground.md` / the CHANGELOG entry). The knob exists
   * because #25 was filed by the same reporter: rather than deleting the look
   * outright, it stays an opt-in.
   */
  glow: boolean
}

/** The whole durable state the plugin persists. */
export interface CatppuccinState {
  /** Schema version; anything else is treated as unknown and defaulted. */
  version: typeof STATE_VERSION
  /** Selected flavour (theme id or `off`). */
  flavor: FlavorValue
  /**
   * Follow the OS light/dark scheme (issue #36): Latte for the light half,
   * {@link followDark} for the dark half.
   *
   * This is a SEPARATE axis from {@link flavor} on purpose. A registered theme
   * carries ONE `colorScheme`, so "light and dark at once" cannot be expressed
   * as a theme id; the runtime keeps the official preference on `system` and
   * stacks a `{ light, dark }` token layer instead (see `applyFollowLayer` in
   * `src/client/index.ts`). A follow value inside `FlavorValue` would also
   * break the "the persisted value IS the theme id" invariant that
   * `readFlavor` / `bootPaletteRows` / `CATPPUCCIN_FLAVOR_VALUES` all rely on.
   *
   * Invariant (enforced by `sanitizeState`): `followSystem` is never true
   * while `flavor` is `off` — turning the plugin off must not leave a layer
   * painting the UI.
   */
  followSystem: boolean
  /** The dark half of follow mode ({@link FOLLOW_DARK_FLAVORS}). */
  followDark: FollowDarkFlavor
  /** Glass-layer settings (enable flag + knobs). */
  glass: GlassState
  /** Automatically re-check for updates (boot + periodic, while on). */
  autoCheck: boolean
  /** Release channel the update check chases. */
  updateChannel: UpdateChannel
  /** Per-token `--dsw-*` overrides merged LAST into the active theme. */
  overrides: Record<string, string>
  /** Shiki syntax-highlighting style variant. */
  shikiStyle: ShikiStyle
}

/** The settings-document section: `CatppuccinState` minus the synthetic
 *  `version` field — the official seam resolves defaults, composition and the
 *  user layer itself, so no plugin-side version is stored. */
export interface CatppuccinSettingsSection {
  /** Selected flavour (theme id or `off`). */
  flavor: FlavorValue
  /** Follow the OS light/dark scheme (issue #36). */
  followSystem: boolean
  /** The dark half of follow mode. */
  followDark: FollowDarkFlavor
  /** Glass-layer settings (enable flag + knobs). */
  glass: GlassState
  /** Automatically re-check for updates (boot + periodic, while on). */
  autoCheck: boolean
  /** Release channel the update check chases. */
  updateChannel: UpdateChannel
  /** Per-token `--dsw-*` overrides merged LAST into the active theme. */
  overrides: Record<string, string>
  /** Shiki syntax-highlighting style variant. */
  shikiStyle: ShikiStyle
}

/** Lower bound of the floating-card inset (issue #31). 4px is the tightest a
 *  card can sit against the window edge and still read as a floating sheet —
 *  below that the rim and the drop shadow collapse into the edge. */
export const GLASS_GAP_MIN = 4

/** Upper bound of the floating-card inset (issue #31). 24px is where the
 *  collapsed sidebar rail's right-edge cap (16px, see the CSS) starts to be
 *  exceeded on purpose rather than by accident: every value above 16 makes the
 *  rail overlap the transcript's card, so the ceiling keeps that at 8px. */
export const GLASS_GAP_MAX = 24
/** Upper bound of the ground-glow strength (issue #32), in percent of the
 *  shipped look. A contrast budget, not a taste number: the glows are painted
 *  under text and Latte is the strictest scheme. Evidence now exists — the
 *  reporter measured body text on Latte at 100% ≈ 6.1:1 and 200% ≈ 5.7:1
 *  (both AA; the top-bar label 4.3 → 4.2 was already low before the glows), so
 *  200% stays. Raise it only with a new measurement; see
 *  {@link GlassState.glowStrength} and `docs/issue-32-glow-tuning.md` §6. */
export const GLOW_STRENGTH_MAX = 200

/** The shipped glow strength: 100% = exactly the two alphas issue #25
 *  introduced, so a profile that never opens the new knob renders the same
 *  ground it rendered in 0.6.6. */
export const GLOW_STRENGTH_DEFAULT = 100

/** Lower bound of the glow SPREAD (issue #32 follow-up). 100% = the shipped
 *  0.6.3 geometry, i.e. the knob only enlarges: a tighter hotspot is what the
 *  reporter complained about, so the axis starts at "unchanged". */
export const GLOW_SIZE_MIN = 100

/** Upper bound of the glow spread, in percent of the shipped radii (2.5x).
 *  Above this the two ellipses cover the whole page and the field stops
 *  reading as two light sources — it becomes an off-centre wash, which is the
 *  wash's job, not the glows'. */
export const GLOW_SIZE_MAX = 250

/** The shipped glow spread: 100% = `58% 46%` / `48% 42%` exactly as #25 drew
 *  them, so an untouched profile renders the 0.6.x ground. */
export const GLOW_SIZE_DEFAULT = 100

/** Lower bound of the card-overlay solidity (issue #41 material half), in
 *  percent of the host's menu-surface alpha. 30% is the point where a panel
 *  still reads as a surface rather than a tint — below it the panel's own
 *  content (which sits ON this fill) starts losing contrast against the
 *  transcript sliding underneath. Measured: 45% → 56% of the backdrop's
 *  structure survives, 30% would push past 70%. */
export const CARD_OVERLAY_MIN = 30

/** Upper bound of the card-overlay solidity, percent of the host's alpha.
 *  180% takes the dark fill from 45% to 81% — opaque enough that the panel is
 *  a plate and the transcript behind it is gone. The cap exists because the
 *  alpha saturates at 1 anyway; past it the knob would be a dead zone. */
export const CARD_OVERLAY_MAX = 180

/** The shipped card-overlay solidity: 100% = the host's own menu fill, so a
 *  profile that never opens this knob renders the panel exactly as 0.7.4 did. */
export const CARD_OVERLAY_DEFAULT = 100

/**
 * Which width the mica-mode session header card takes.
 *
 * `follow` reproduces the intent of audit ⑤: the top bar is the hero surface and
 * lines up with the composer card, which is capped at the READING column + 32px.
 * `custom` overrides that cap with {@link GlassState.headerWidthPx}, for the
 * reason the reporter raised: the reading column is drag-resizable, so a header
 * glued to it can never be made wider than the transcript.
 */
export type HeaderWidthMode = 'follow' | 'custom'

/** Floor of the custom header width, px. Below it the title row, the view tab
 *  strip and the right-hand utilities no longer fit on one line (upstream's own
 *  header wraps at ~460px, and the tab strip needs its own row under that) —
 *  the knob would then be a control that makes the chrome worse. */
export const HEADER_WIDTH_MIN = 480

/** Ceiling of the custom header width, px. Not a layout limit: the stylesheet
 *  always clamps the card to `100% - 32px`, so this is only the slider's end. */
export const HEADER_WIDTH_MAX = 2400

/** Shipped custom width: the 920px design cap the fallback used before this
 *  knob existed, so switching to `custom` starts from today's look. */
export const HEADER_WIDTH_DEFAULT = 920

/** Shipped header-width mode: follow the reading column (the pre-knob intent,
 *  i.e. an untouched profile renders exactly what audit ⑤ designed). */
export const DEFAULT_HEADER_WIDTH_MODE: HeaderWidthMode = 'follow'

/** Shipped glass defaults — the single source of truth; the client glass layer
 *  (`src/client/glass/glass-layer.ts`) derives its knob defaults from here. */
export const DEFAULT_GLASS: GlassState = {
  enabled: false,
  mode: 'mica',
  headerShape: 'float',
  blur: 5,
  frost: 20,
  brightness: 50,
  // The 0.6.x chrome: every floating card sat 12px in from the window edge.
  // This default IS the pre-#31 look, so an untouched profile renders
  // byte-identically to 0.6.x.
  gap: 12,
  glowStrength: GLOW_STRENGTH_DEFAULT,
  glowSize: GLOW_SIZE_DEFAULT,
  cardOverlay: CARD_OVERLAY_DEFAULT,
  headerWidth: DEFAULT_HEADER_WIDTH_MODE,
  headerWidthPx: HEADER_WIDTH_DEFAULT,
  glow: false,
}

/** Shipped update-check preference: automatic checks on. */
export const DEFAULT_AUTO_CHECK = true
/** Shipped update-check channel: chase the stable `latest` tag. */
export const DEFAULT_UPDATE_CHANNEL: UpdateChannel = 'latest'
/** Shipped syntax-highlighting style. */
export const DEFAULT_SHIKI_STYLE: ShikiStyle = 'default'

/** A fully default state: no Catppuccin flavour and no glass. */
export function defaultState(): CatppuccinState {
  return {
    version: STATE_VERSION,
    flavor: 'off',
    followSystem: DEFAULT_FOLLOW_SYSTEM,
    followDark: DEFAULT_FOLLOW_DARK,
    glass: { ...DEFAULT_GLASS },
    autoCheck: DEFAULT_AUTO_CHECK,
    updateChannel: DEFAULT_UPDATE_CHANNEL,
    overrides: {},
    shikiStyle: DEFAULT_SHIKI_STYLE,
  }
}

/**
 * Keep only well-formed custom token overrides: string values under a `--`
 * key (the token shape `--dsw-*` names). Everything else is dropped so a
 * hand-edited document can never smuggle junk into the theme registration.
 */
export function sanitizeOverrides(input: unknown): Record<string, string> {
  const out: Record<string, string> = {}
  if (typeof input !== 'object' || input === null) return out
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === 'string' && key.startsWith('--')) out[key] = value
  }
  return out
}

/**
 * Whether a raw overrides map carries entries {@link sanitizeOverrides} would
 * drop — a key that is not a `--` token, or a non-string value.
 *
 * The settings-document schema types `overrides` as a dict of strings only, so
 * a hand-edited document can hold such entries. The client reads them away but
 * never wrote the cleaned map back, so every settings publish re-ran the
 * "document wins" adoption for a difference nothing could clear (audit F7).
 * The caller uses this to push the sanitized shape back once, so the document
 * converges instead of drifting forever.
 */
export function hasUnpersistableOverrides(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null) return false
  return Object.entries(raw).some(([key, value]) => typeof value !== 'string' || !key.startsWith('--'))
}

/** Clamp a finite number into [min, max]; non-finite values fall back. */
function clampFinite(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback
}

/**
 * Normalize arbitrary input (JSON from disk or the wire) into a valid state:
 * unknown/missing fields fall back to defaults, out-of-range numbers clamp,
 * and unknown flavours/invalid enums fall back too. The Host applies this on
 * both read and write so a corrupt file or a hand-crafted payload can never
 * poison the plugin's settings.
 */
export function sanitizeState(input: unknown): CatppuccinState {
  const state = defaultState()
  if (typeof input !== 'object' || input === null) return state
  const raw = input as Record<string, unknown>

  const flavor = raw.flavor
  if (typeof flavor === 'string' && (CATPPUCCIN_THEME_IDS as readonly string[]).includes(flavor)) {
    state.flavor = flavor as FlavorValue
  } else if (flavor === 'off') {
    state.flavor = 'off'
  }

  // Issue #36: the follow-mode pair. Absent fields keep their shipped
  // defaults, so a document written by 0.6.x rolls forward untouched.
  // `followDark` is restricted to the three DARK flavours — Latte would paint
  // a light palette into the dark half of the layer.
  const followDark = raw.followDark
  state.followDark = typeof followDark === 'string' && (FOLLOW_DARK_FLAVORS as readonly string[]).includes(followDark)
    ? followDark as FollowDarkFlavor
    : DEFAULT_FOLLOW_DARK
  state.followSystem = raw.followSystem === true
  // Invariant: "off" wins over follow. Turning the plugin off must retire the
  // layer, or a document could keep `followSystem: true` while the user asked
  // for the official theme — the layer would keep painting Catppuccin tokens.
  if (state.flavor === 'off') state.followSystem = false

  const glass = typeof raw.glass === 'object' && raw.glass !== null
    ? raw.glass as Record<string, unknown>
    : {}
  state.glass.enabled = glass.enabled === true
  state.glass.mode = glass.mode === 'compat' ? 'compat' : 'mica'
  // 2026-12-13: header shape. Absent = the shipped detached card, so a document
  // written before this option existed renders exactly what it rendered then.
  state.glass.headerShape = glass.headerShape === 'flush' ? 'flush' : 'float'
  state.glass.blur = clampFinite(glass.blur, 0, 40, DEFAULT_GLASS.blur)
  state.glass.frost = clampFinite(glass.frost, 0, 100, DEFAULT_GLASS.frost)
  state.glass.brightness = clampFinite(glass.brightness, 0, 100, DEFAULT_GLASS.brightness)
  // Issue #31: the floating-card inset. Its own range (not 0-100) — a
  // hand-edited document must not be able to push the cards off the window.
  state.glass.gap = clampFinite(glass.gap, GLASS_GAP_MIN, GLASS_GAP_MAX, DEFAULT_GLASS.gap)
  // Issue #32: the glow STRENGTH. Its own range, and an absent field means the
  // shipped 100% — a document written by 0.6.x has `glow: true` and no
  // strength, and must keep rendering exactly what it rendered then.
  state.glass.glowStrength = clampFinite(glass.glowStrength, 0, GLOW_STRENGTH_MAX, DEFAULT_GLASS.glowStrength)
  // Issue #32 follow-up: the glow SPREAD. Its own range (100-250%) — a
  // hand-edited document must not be able to collapse the two light sources
  // into a pinhole or blow them up past the page.
  state.glass.glowSize = clampFinite(glass.glowSize, GLOW_SIZE_MIN, GLOW_SIZE_MAX, DEFAULT_GLASS.glowSize)
  // Issue #41 material half: how solid the card's inner panels are, percent of
  // the host's menu alpha. Absent field = the shipped 100% (the stock fill), so
  // every existing document keeps the look it had before this knob existed.
  state.glass.cardOverlay = clampFinite(glass.cardOverlay, CARD_OVERLAY_MIN, CARD_OVERLAY_MAX, DEFAULT_GLASS.cardOverlay)
  // 2026-12-13: the header-width pair. The MODE decides whether the px knob is
  // read at all, and the px value keeps its own range so a hand-edited document
  // cannot push the title card past the window (the stylesheet clamps to the
  // column as well, but the document must not hold nonsense either).
  state.glass.headerWidth = glass.headerWidth === 'custom' ? 'custom' : 'follow'
  state.glass.headerWidthPx = clampFinite(glass.headerWidthPx, HEADER_WIDTH_MIN, HEADER_WIDTH_MAX, DEFAULT_GLASS.headerWidthPx)
  // Issue #26: boolean-only, shipped OFF (the wash-only ground is the fix).
  state.glass.glow = glass.glow === true

  // Preference fields: absent values keep their shipped defaults, so a v1
  // document (predating them) rolls forward without a migration step.
  state.autoCheck = raw.autoCheck !== false
  state.updateChannel = raw.updateChannel === 'beta' ? 'beta' : 'latest'
  state.overrides = sanitizeOverrides(raw.overrides)
  state.shikiStyle = raw.shikiStyle === 'italic-comments' ? 'italic-comments' : 'default'

  return state
}

/**
 * Version-aware migration of an arbitrary persisted document. Version 1
 * documents roll forward through `sanitizeState` (every field added since
 * v1 has a sanitize-time default, so no structural step exists yet); future
 * versions chain their steps here, oldest first. Documents from a NEWER
 * plugin keep every field `sanitizeState` understands instead of being
 * nuked — a downgrade never destroys user state. The version-upgrade
 * convention lives in `docs/state-migrations.md` (item Y).
 */
export function migrate(raw: unknown): CatppuccinState {
  if (typeof raw !== 'object' || raw === null) return defaultState()
  const record = raw as Record<string, unknown>
  const version = typeof record.version === 'number' ? record.version : 1
  // Future schema steps chain here, oldest first:
  //   let current: unknown = record
  //   if (version < 2) current = migrateV1toV2(current)
  //   if (version < 3) current = migrateV2toV3(current)
  // (the state contract of each step is spelled out in docs/state-migrations.md)
  return sanitizeState(record)
}

/** Whether a normalized state carries nothing beyond the shipped defaults —
 *  i.e. the user never actually chose anything worth persisting. Used to tell
 *  "no durable state yet" apart from "an explicit default choice". */
export function isDefaultState(state: CatppuccinState): boolean {
  const expected = defaultState()
  return state.flavor === expected.flavor
    && state.followSystem === expected.followSystem
    && state.followDark === expected.followDark
    && state.glass.enabled === expected.glass.enabled
    && state.glass.mode === expected.glass.mode
    && state.glass.headerShape === expected.glass.headerShape
    && state.glass.blur === expected.glass.blur
    && state.glass.frost === expected.glass.frost
    && state.glass.brightness === expected.glass.brightness
    && state.glass.gap === expected.glass.gap
    && state.glass.glowStrength === expected.glass.glowStrength
    && state.glass.glowSize === expected.glass.glowSize
    && state.glass.cardOverlay === expected.glass.cardOverlay
    && state.glass.headerWidth === expected.glass.headerWidth
    && state.glass.headerWidthPx === expected.glass.headerWidthPx
    && state.glass.glow === expected.glass.glow
    && state.autoCheck === expected.autoCheck
    && state.updateChannel === expected.updateChannel
    && Object.keys(state.overrides).length === 0
    && state.shikiStyle === expected.shikiStyle
}

/** Default settings-document section: no flavour and no glass (mirrors
 *  `defaultState()` minus the synthetic `version`). */
export function defaultSettingsSection(): CatppuccinSettingsSection {
  return {
    flavor: 'off',
    followSystem: DEFAULT_FOLLOW_SYSTEM,
    followDark: DEFAULT_FOLLOW_DARK,
    glass: { ...DEFAULT_GLASS },
    autoCheck: DEFAULT_AUTO_CHECK,
    updateChannel: DEFAULT_UPDATE_CHANNEL,
    overrides: {},
    shikiStyle: DEFAULT_SHIKI_STYLE,
  }
}

/** Drop the synthetic `version` field: full state → settings-document section. */
export function settingsSectionFromState(state: CatppuccinState): CatppuccinSettingsSection {
  return {
    flavor: state.flavor,
    followSystem: state.followSystem,
    followDark: state.followDark,
    glass: { ...state.glass },
    autoCheck: state.autoCheck,
    updateChannel: state.updateChannel,
    overrides: { ...state.overrides },
    shikiStyle: state.shikiStyle,
  }
}

/** Lift a settings-document section back into the full state-shaped contract
 *  (re-sanitized so a hand-edited document can never poison the plugin). */
export function stateFromSettingsSection(section: CatppuccinSettingsSection): CatppuccinState {
  return sanitizeState(section)
}

/** Field-for-field equality of two override maps — the same rule
 *  {@link settingsSectionsEqual} applies to them (both directions, so a key
 *  that only one side holds makes them differ). */
export function sameOverrides(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => b[key] === a[key])
}

/** Whether two settings sections are field-for-field equal (used to skip
 *  redundant mirror writes and to recognize the Host echoing our own write). */
export function settingsSectionsEqual(a: CatppuccinSettingsSection, b: CatppuccinSettingsSection): boolean {
  return a.flavor === b.flavor
    && a.followSystem === b.followSystem
    && a.followDark === b.followDark
    && a.glass.enabled === b.glass.enabled
    && a.glass.mode === b.glass.mode
    && a.glass.headerShape === b.glass.headerShape
    && a.glass.blur === b.glass.blur
    && a.glass.frost === b.glass.frost
    && a.glass.brightness === b.glass.brightness
    && a.glass.gap === b.glass.gap
    && a.glass.glowStrength === b.glass.glowStrength
    && a.glass.glowSize === b.glass.glowSize
    && a.glass.cardOverlay === b.glass.cardOverlay
    && a.glass.headerWidth === b.glass.headerWidth
    && a.glass.headerWidthPx === b.glass.headerWidthPx
    && a.glass.glow === b.glass.glow
    && a.autoCheck === b.autoCheck
    && a.updateChannel === b.updateChannel
    && a.shikiStyle === b.shikiStyle
    && sameOverrides(a.overrides, b.overrides)
}

/**
 * Replay the local changes a window made BEFORE the durable channel became
 * usable onto the document state — the issue #30 fix.
 *
 * The R2 mechanism (`pendingLocalPush` in `src/client/index.ts`) exists so a
 * change made during the boot window is not rolled back by the first snapshot
 * the settings scope resolves. It used to replay the WHOLE local state, and on
 * a fresh origin (empty localStorage: a new port, a cleared site, a webview
 * partition) "the whole local state" is nothing but the shipped defaults — so
 * the first snapshot rewrote the document to `flavor: off`, `glass.enabled:
 * false`, `mode: mica`. The trigger is not even a user action: the glass layer
 * republishes on every `theme/change`, and `ui-theme` adopts its preference on
 * every boot.
 *
 * This replays only the fields whose value moved away from `baseline` — the
 * local section as of the last moment the window knew it was in sync with the
 * document (boot, or the last adoption / successful write). Everything else
 * keeps the document's value, and `changed === false` tells the caller to take
 * the ordinary "document wins" adoption path instead of writing anything.
 *
 * ⚠️ Every field of {@link CatppuccinSettingsSection} must be carried here.
 * A missing one is SILENT in both directions — a boot-window change to it is
 * dropped, and (because the caller's whole-state fallback is gone) nothing
 * else would notice. Same rule as `stateToMutateOps` (issue #26), and
 * `tests/state.spec.ts` holds a drift guard that fails when a field is added
 * without a mutant here.
 *
 * Known gap (accepted): a delta cannot tell "untouched" from "explicitly set
 * to the current default", so setting a field BACK to its default value inside
 * the boot window yields to the document. The window is sub-second and the
 * direction is "document wins", i.e. no durable data is lost.
 *
 * @param document - the section the settings document resolved (wins).
 * @param baseline - the local section at the last sync point.
 * @param local - the local section right now.
 * @returns the merged state plus whether anything actually differed.
 */
export function replayLocalChanges(
  document: CatppuccinState,
  baseline: CatppuccinSettingsSection,
  local: CatppuccinSettingsSection,
): { state: CatppuccinState; changed: boolean } {
  // A fresh section (glass/overrides cloned) so the caller's document state is
  // never mutated in place.
  const merged = settingsSectionFromState(document)
  let changed = false
  const carry = <K extends 'flavor' | 'followSystem' | 'followDark' | 'autoCheck' | 'updateChannel' | 'shikiStyle'>(key: K): void => {
    if (local[key] !== baseline[key]) {
      merged[key] = local[key]
      changed = true
    }
  }
  const carryGlass = <K extends keyof GlassState>(key: K): void => {
    if (local.glass[key] !== baseline.glass[key]) {
      merged.glass[key] = local.glass[key]
      changed = true
    }
  }
  carry('flavor')
  // Issue #36: the follow pair rides the same replay as every other top-level
  // field — a boot-window toggle of it must survive the first snapshot.
  carry('followSystem')
  carry('followDark')
  carryGlass('enabled')
  carryGlass('mode')
  carryGlass('headerShape')
  carryGlass('blur')
  carryGlass('frost')
  carryGlass('brightness')
  carryGlass('gap')
  carryGlass('glowStrength')
  carryGlass('glowSize')
  carryGlass('cardOverlay')
  carryGlass('headerWidth')
  carryGlass('headerWidthPx')
  carryGlass('glow')
  carry('autoCheck')
  carry('updateChannel')
  carry('shikiStyle')
  // The override map is carried as a WHOLE map: a per-key replay cannot express
  // a removal (the local map simply lacks the key), and the boot window is far
  // too short for two windows to edit different tokens inside it.
  if (!sameOverrides(local.overrides, baseline.overrides)) {
    merged.overrides = { ...local.overrides }
    changed = true
  }
  return { state: sanitizeState(merged), changed }
}
