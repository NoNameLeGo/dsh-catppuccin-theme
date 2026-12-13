#!/usr/bin/env node
/**
 * Generate src/client/palettes.ts — the Catppuccin token tables for the
 * DeepSeek Harness web GUI.
 *
 * Inputs:
 *   - ../../.cache/dsh-ref/dsw-tokens.json          (parsed official design-platform.css)
 *   - ../../.cache/dsh-ref/catppuccin-palette.json  (official Catppuccin palette v1.8.0)
 *
 * Both live outside the repo and are NOT tracked, so they go missing whenever
 * the cache is cleaned. Refresh them against the upstream tag you are adapting
 * to (see AGENTS.md "上游形态与维护核心" for how to pick one):
 *
 *   curl -sL -o ref/design-platform.css \
 *     https://raw.githubusercontent.com/deepseek-ai/deepseek-harness/<tag>/packages/client/ui-theme/src/styles/design-platform.css
 *   node scripts/parse-dsh-tokens.cjs ref/design-platform.css ref/dsw-tokens.json
 *   curl -sL -o ref/ctp-palette.mjs \
 *     https://unpkg.com/@catppuccin/palette@1.8.0/esm/palette.js   # `export default {...}`
 *   node -e "import('.../ctp-palette.mjs').then(m => require('fs').writeFileSync('ref/catppuccin-palette.json', JSON.stringify(m.default, null, 2)))"
 *
 * Note the palette no longer lives at catppuccin/catppuccin's repo root
 * (palette.json is gone as of the 2.0.0 repo rework) — the npm package's
 * esm/palette.js is the same v1.8.0 data.
 *
 * Strategy: every --dsw-static-*, --dsw-alias-*, --dsw-specific-* and
 * --dsw-* (other families) token the official theme stylesheet declares is
 * remapped to a Catppuccin colour for each of the four flavours
 * (Latte / Frappé / Macchiato / Mocha).
 *
 * The official static ladder runs 00 (white) -> 1000 (near-black) and the
 * alias layer flips which end it reads on light vs dark (light: bg-base =
 * bluish-00; dark: bg-base = bluish-950). Each Catppuccin flavour therefore
 * maps the ladder onto its own ramp (Latte: base -> text; dark flavours:
 * text -> crust), and the alias/specific entries keep their var() references
 * so our static overrides flow through automatically. Literal (non-var)
 * alias entries are kept except the brand-primary pin, which is remapped to
 * the Catppuccin brand blue.
 *
 * Re-run after editing the mapping tables below: `node scripts/generate-palettes.mjs`
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const REF = join(__dirname, '..', '..', '.cache', 'dsh-ref')
const OUT = join(__dirname, '..', 'src', 'client', 'palettes.ts')

// Item L: `--pin <sha>` embeds the upstream palette commit SHA into the
// generated header (// UPSTREAM_PIN), so a silently-swapped cache file or a
// hand-pinned refresh becomes auditable. No pin → the header stays the
// generic note (existing behavior).
const pinArg = process.argv.indexOf('--pin')
const UPSTREAM_PIN = pinArg >= 0 && process.argv[pinArg + 1] !== undefined
  ? String(process.argv[pinArg + 1]).trim()
  : null
if (pinArg >= 0 && UPSTREAM_PIN === null) {
  console.error('generate-palettes: --pin requires a SHA argument, e.g. --pin 1a2b3c4d')
  process.exit(1)
}

const official = JSON.parse(readFileSync(join(REF, 'dsw-tokens.json'), 'utf8'))
const catppuccin = JSON.parse(readFileSync(join(REF, 'catppuccin-palette.json'), 'utf8'))

/** Resolve one Catppuccin colour to hex for a flavour. */
function ctp(flavor, name) {
  const col = catppuccin[flavor]?.colors?.[name]
  if (!col) throw new Error(`catppuccin colour "${name}" not found in ${flavor}`)
  return col.hex
}

/** CSS color-mix helper for derived shades that keep the palette canonical. */
function mix(flavor, name, pct, againstName) {
  const a = ctp(flavor, name)
  const b = ctp(flavor, againstName)
  return `color-mix(in srgb, ${a} ${pct}%, ${b})`
}

/* ------------------------------------------------------------------ *
 * Mapping tables: official token family -> Catppuccin colour plan     *
 * ------------------------------------------------------------------ */

/**
 * Neutral (bluish) grayscale ladder, 00 (lightest) -> 1000 (darkest).
 * Mapped onto the Catppuccin ramp per scheme family. Latte reads the ladder
 * light-end-first (00 -> base, 1000 -> text); dark flavours read it
 * dark-end-first for surfaces (bg-base = bluish-950 must be the deepest
 * surface, crust) while the top of the ladder stays the text ramp.
 */
const bluishLightPlan = {
  '00': 'base', '50': 'mantle', '60': 'mantle',
  // 0.3.0 inserted three half-steps (55 / 90 / 310). Each one sits between two
  // existing rungs and joins the LOWER one (the same "near end" rule the plan
  // already follows where several steps collapse: 50/60, 500/550, 750/875).
  // `bluish-55` is the illustration background (ScheduleEmptyIllustration), so
  // this rung decides whether that empty state reads as a pale sheet or — with
  // the old `?? 'text'` fallback — as near-black ink (audit 0.3.0 §3.1.3).
  '55': 'mantle', '90': 'surface0', '310': 'overlay1',
  '75': 'surface0', '100': 'surface1', '150': 'surface2',
  '200': 'overlay0', '250': 'overlay0', '300': 'overlay1',
  '400': 'overlay2', '500': 'subtext0', '550': 'subtext0',
  '600': 'subtext1', '700': 'subtext1',
  '750': 'text', '800': 'text', '850': 'text',
  '875': 'text', '900': 'text', '950': 'text', '1000': 'text',
}
const bluishDarkPlan = {
  '00': 'text', '50': 'text', '60': 'subtext1',
  // Mirror of the light plan for the 0.3.0 half-steps: the dark alias layer
  // never consumes them (illustration-* reads 850/750/700/600 there), but every
  // static needs a rung or the generator stops (see ladderStep).
  '55': 'text', '90': 'subtext1', '310': 'overlay1',
  '75': 'subtext1', '100': 'subtext0', '150': 'subtext0',
  '200': 'overlay2', '250': 'overlay2', '300': 'overlay1',
  '400': 'overlay0', '500': 'surface2', '550': 'surface1',
  '600': 'surface1', '700': 'surface0', '750': 'surface0',
  '800': 'surface0', '850': 'base',
  '875': 'mantle', '900': 'mantle', '950': 'crust', '1000': 'crust',
}

/** Brand blue ladder (--dsw-static-deepseek-* / --dsw-static-blue-*).
 *  500 = the brand blue itself; lighter steps are mixed toward the scheme's
 *  base surface, darker steps toward the deepest surface (`crust`, named per
 *  step in the dark plan — see issue #11). */
const blueLightPlan = {
  '50': ['blue', 8], '50p': ['blue', 12], '75': ['blue', 16], '100': ['blue', 22],
  '200': ['blue', 34], '300': ['blue', 48], '400': ['blue', 65],
  '450': ['blue', 82], '500': ['blue', 100], '600': ['blue', 82],
  '700-delete': ['blue', 66], '800': ['blue', 50], '900': ['blue', 38],
  '950': ['blue', 26],
}
const blueDarkPlan = {
  '50': ['blue', 10], '50p': ['blue', 14], '75': ['blue', 18], '100': ['blue', 24],
  '200': ['blue', 36], '300': ['blue', 50], '400': ['blue', 66],
  '450': ['blue', 84], '500': ['blue', 100], '600': ['blue', 84],
  '700-delete': ['blue', 68],
  // The dark end is a *surface* tint, not a dim accent: alias tokens such as
  // state-business-tertiary paint it under a blue label (issue #11), so it has
  // to stay near the deepest surface instead of drifting into mid-tone.
  '800': ['blue', 18, 'crust'], '900': ['blue', 14, 'crust'],
  '950': ['blue', 10, 'crust'],
}

/** One blue-ladder step (`[colour, pct, surface?]`, 100% = the accent itself). */
function blueStep(flavor, plan, step) {
  const [col, pct, surface] = plan[step] ?? ['blue', 100]
  return pct === 100 ? ctp(flavor, col) : mix(flavor, col, pct, surface ?? 'base')
}

/**
 * Upstream ships alpha-suffixed statics since 0.1.7 (`--dsw-static-green-500-a08`
 * / `-a12`, consumed by `--dsw-alias-code-diff-added` / `-deleted`): the suffix
 * means "this step, at N% alpha", not a ladder step. Without splitting it off
 * the step falls through to the family's 100% default, so every diff tint would
 * render as a fully opaque block instead of a pale wash.
 */
function splitAlpha(base) {
  const m = base.match(/^(.*)-a(\d{2})$/)
  return m ? { step: m[1], alpha: Number(m[2]) } : { step: base, alpha: null }
}

/**
 * Fold one flat `color-mix(in srgb, #a p%, #b)` into its sRGB hex — the same
 * arithmetic the browser performs, kept in the generator so an alpha token
 * stays a *single* mix (`#hex N%, transparent`) instead of nesting a mix inside
 * a mix. Nested values are equivalent but opaque to readers and to the
 * `color-mix` matchers in tests/palettes.spec.ts.
 */
function flattenMix(value) {
  const m = value.match(/^color-mix\(in srgb, (#[0-9a-f]{6}) (\d+)%, (#[0-9a-f]{6})\)$/)
  if (m === null) return value
  const ch = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const p = Number(m[2]) / 100
  const [ca, cb] = [ch(m[1]), ch(m[3])]
  return `#${ca.map((c, i) => Math.round(c * p + cb[i] * (1 - p)).toString(16).padStart(2, '0')).join('')}`
}

/** Re-express a resolved colour at upstream's own alpha percentage. */
function withAlpha(value, pct) {
  return `color-mix(in srgb, ${flattenMix(value)} ${pct}%, transparent)`
}

/** Semantic status families. */
const greenPlan = { '100': ['green', 18], '400': ['green', 80], '500': ['green', 100], '900': ['green', 30] }
const redPlan = { '50': ['red', 10], '100': ['red', 20], '400': ['red', 70], '500': ['red', 100], '600': ['red', 100], '900': ['red', 34] }
const amberPlan = { '100': ['peach', 20], '400': ['peach', 70], '500': ['peach', 100], '600': ['peach', 100], '900': ['peach', 32] }

/**
 * Dark-only override for the status families' 900 step. `state-success-tertiary`
 * and `state-warn-tertiary` are *tinted surfaces* that a bright label sits on
 * (the official `contextGreen` / `warn-label` chips), so in dark flavours the
 * 900 step has to hug the deepest surface instead of drifting into mid-tone —
 * the same failure the blue ladder had before issue #11 (measured 3.18–4.37:1
 * against the label with the generic `base` mix). Light flavours keep the
 * generic mix: there the 900 step is a pale chip under a dark label instead.
 * `red-900` has no alias consumer, so it is deliberately left alone.
 *
 * Sweep (label-on-tint contrast, 10→30% toward crust): 14% overshoots upstream
 * (6.3–9.3 vs the official 5.25/5.53) and washes the hue out; 22% drops Frappé
 * amber to 4.54 — too thin a floor. 18% lands 4.96–8.30, i.e. upstream's ratio
 * band with visible chroma, and matches the blue ladder's own 800 step.
 */
const darkStatusTint = { 'green-900': ['green', 18, 'crust'], 'amber-900': ['peach', 18, 'crust'] }

/**
 * Violet accent (0.3.0's new family). Upstream ships two steps — `400`
 * #a78bfa (bright) and `600` #7c3aed (deep) — and both are *consumed*, so they
 * cannot stay on the generator's family fallback:
 *
 *   chart-tools          -> 400   the context-meter ring in the composer dock row
 *   hovercard-state-done -> 400   Forge SessionList / ReviewPage "done" labels
 *   state-done-primary   -> 600 light, 400 dark  (Forge review states, slot
 *                                inspector, timeline level-2)
 *
 * Catppuccin's violet is `mauve`. `400` is mauve as-is (the bright step); `600`
 * keeps upstream's two-level ordering by deepening mauve 20% toward the scheme's
 * ink end — `text` in Latte, `crust` in the dark flavours. (The audit drafted
 * `mix(mauve, 80, crust)`; that direction only darkens a dark flavour — in Latte
 * `crust` is the *lightest* surface, so it would have washed the step out.)
 * Rule 1 / rule 3: the hue is the official palette's own violet, only the rung
 * moves. See tests/palettes.spec.ts "upstream 0.3.0 adaptation".
 */
const violetPlan = {
  light: { '400': ['mauve', 100], '600': ['mauve', 80, 'text'] },
  dark: { '400': ['mauve', 100], '600': ['mauve', 80, 'crust'] },
}

/**
 * One bluish / neutral ladder rung. An unmapped step is a HARD ERROR.
 *
 * 0.3.0 added `bluish-55 / -90 / -310`; the old `bluishPlan[step] ?? 'text'`
 * fallback would have mapped all three to `text` — Latte's illustration
 * background would have become near-black ink and nothing would have failed
 * (dry run in docs/issue-0.2.2-rc.5-0.3.0-rc.1-adaptation-audit.md §3.1.3).
 * A silent colour is worse than a failed generator: the next upstream rung must
 * be a decision, not an accident.
 */
function ladderStep(flavor, plan, step) {
  const name = plan[step]
  if (name === undefined) {
    throw new Error(
      `generate-palettes: unmapped ladder step "${step}" — add it to bluishLightPlan / bluishDarkPlan ` +
        'before regenerating (a silent fallback here paints the step as --dsw-static-text)',
    )
  }
  return ctp(flavor, name)
}

/* ------------------------------------------------------------------ *
 * static layer                                                        *
 * ------------------------------------------------------------------ */

function staticTokens(flavor) {
  const dark = catppuccin[flavor].dark
  const bluishPlan = dark ? bluishDarkPlan : bluishLightPlan
  const bluePlan = dark ? blueDarkPlan : blueLightPlan
  const violetSteps = dark ? violetPlan.dark : violetPlan.light
  const out = {}
  for (const [name, value] of Object.entries(official.light_static)) {
    const { step: base, alpha } = splitAlpha(name.replace(/^dsw-static-/, ''))
    let hex
    if (base.startsWith('neutral-bluish-')) {
      hex = ladderStep(flavor, bluishPlan, base.slice('neutral-bluish-'.length))
    } else if (base.startsWith('neutral-')) {
      hex = ladderStep(flavor, bluishPlan, base.slice('neutral-'.length))
    } else if (base.startsWith('violet-')) {
      const step = base.slice('violet-'.length)
      const [col, pct, surface] = violetSteps[step] ?? ['mauve', 100]
      hex = pct === 100 ? ctp(flavor, col) : mix(flavor, col, pct, surface ?? 'base')
    } else if (base.startsWith('deepseek-')) {
      hex = blueStep(flavor, bluePlan, base.slice('deepseek-'.length))
    } else if (base.startsWith('blue-')) {
      hex = blueStep(flavor, bluePlan, base.slice('blue-'.length))
    } else if (base.startsWith('green-')) {
      const step = base.slice('green-'.length)
      const [col, pct, surface] = (dark ? darkStatusTint[base] : undefined) ?? greenPlan[step] ?? ['green', 100]
      hex = pct === 100 ? ctp(flavor, col) : mix(flavor, col, pct, surface ?? 'base')
    } else if (base.startsWith('red-')) {
      const step = base.slice('red-'.length)
      const [col, pct, surface] = redPlan[step] ?? ['red', 100]
      hex = pct === 100 ? ctp(flavor, col) : mix(flavor, col, pct, surface ?? 'base')
    } else if (base.startsWith('amber-')) {
      const step = base.slice('amber-'.length)
      const [col, pct, surface] = (dark ? darkStatusTint[base] : undefined) ?? amberPlan[step] ?? ['peach', 100]
      hex = pct === 100 ? ctp(flavor, col) : mix(flavor, col, pct, surface ?? 'base')
    } else {
      // No family matched: a new upstream family must be mapped deliberately,
      // not painted as text (same lesson as ladderStep).
      throw new Error(`generate-palettes: unmapped static family for --dsw-static-${base}`)
    }
    out[name] = alpha === null ? hex : withAlpha(hex, alpha)
  }
  // The brand-blue "900" step is a readable *label* colour sitting on a light
  // tinted surface (the hero "预览版" badge via --dsw-alias-label-primary-bluish).
  // The generic light plan mixes every step toward the light base surface, which
  // washes 900 out to a pale tint. Pin it to a dark blue (mixed toward the dark
  // text colour) so it stays legible on the light badge. Only this one step is
  // consumed as text, so the override is safe; the dark flavours mix toward a
  // dark base already and are left alone.
  if (!dark) out['dsw-static-blue-900'] = mix(flavor, 'blue', 30, 'text')
  return out
}

/* ------------------------------------------------------------------ *
 * alias + specific layers                                             *
 * ------------------------------------------------------------------ */

/**
 * Dark-flavour label readability overrides (issue #7).
 *
 * The official stylesheet's dark alias layer points the weak label tokens at
 * the bluish ladder's mid steps (secondary -> 300, tertiary -> 400, caption ->
 * 600, dimmed -> 750). Those steps are *light-to-mid greys* in the stock theme
 * because the stock theme never redefines the static ladder. Our dark flavours
 * map the very same steps to Catppuccin overlay/surface colours (which is what
 * makes the ladder useful for surfaces), so the aliases inherit dark text on
 * dark backgrounds — e.g. Macchiato caption (#494d64) on a menu (#363a4f)
 * measured 1.35:1, nearly invisible.
 *
 * Fix: keep the ladder untouched and point these label aliases at the light end
 * of the ramp instead, so the full hierarchy stays monotonic and readable:
 * primary (bluish-50/text) > primary-dimmed (75/subtext1) > secondary
 * (150/subtext0) > tertiary (200/overlay2) > caption (300/overlay1) > dimmed
 * (400/overlay0). Latte already reads the ladder light-end-first and is left
 * alone. See issue #7. The primary-dimmed step (75) was contributed via
 * PR #8 review.
 */
const darkLabelReadabilityOverrides = {
  // issue #11: the selected segment of a segmented pick (and the host's
  // trajectory "user" badge) paints a blue label on the blue-800 tint:
  // state-business-primary on state-business-tertiary. Official dark pairs
  // #34415b with #679efe (4.6:1); our dark ladder put 52% blue and 66% blue
  // next to each other, collapsing the pair to ~1.25:1 — invisible. With the
  // 800 step back at the deepest surface, the accent itself reads on it.
  'dsw-alias-state-business-primary': 'var(--dsw-static-deepseek-500)',
  'dsw-alias-label-primary-dimmed': 'var(--dsw-static-neutral-bluish-75)',
  'dsw-alias-label-secondary': 'var(--dsw-static-neutral-bluish-150)',
  'dsw-alias-label-tertiary': 'var(--dsw-static-neutral-bluish-200)',
  'dsw-alias-label-caption': 'var(--dsw-static-neutral-bluish-300)',
  'dsw-alias-label-dimmed': 'var(--dsw-static-neutral-bluish-400)',
  // 0.1.7 added `--dsw-alias-link` (markdown links are painted with it), and
  // upstream's dark value is the bright deepseek-400 rgb(122,170,255) —
  // 7.83:1 on the dark page. Our dark blue ladder's 400 step is a 66% mix
  // toward the page, which lands 3.94:1 (Frappé) / 4.38 (Macchiato) / 4.79
  // (Mocha): under AA for body text. Link text is read, not decoration, so
  // the same full-accent step the state-business pair uses is the right
  // ladder rung here too — no hue change (rule 1 / rule 3).
  'dsw-alias-link': 'var(--dsw-static-deepseek-500)',
}

/**
 * Light-flavour alias overrides (same shape as the dark table).
 *
 * The document-preview pair moved twice upstream. 0.1.7 shipped a DARK surface
 * with a LIGHT label (`bg -> bluish-750`, `label -> bluish-200`), which collapsed
 * under Latte's light-end-first ladder (3.07:1) and used to be patched on the
 * label. 0.2.0 **flipped the light pair**: a near-white surface
 * (`bg -> bluish-100` = official rgb(235,238,242)) under mid-dark text
 * (`label -> bluish-700` = official rgb(97,102,107)); upstream's own pair reads
 * 4.84:1.
 *
 * The retired label pin cannot simply be dropped: our light ladder maps
 * bluish-100 to `surface1` (#bcc0cc, 188,192,204) — 47 levels darker than the
 * official value — so the official label step (Latte bluish-700 = subtext1
 * #5c5f77) would land 3.44:1, under AA. Rule 3's first lever is the ladder step,
 * not the colour, and the ladder step whose official counterpart is closest in
 * lightness to bluish-100 is bluish-50 (official rgb(249,250,251), ours = mantle
 * #e6e9ef). Pinning the *surface* there restores AA with the official label step
 * and keeps the pair light-on-light, which is now upstream's own direction.
 * tests/palettes.spec.ts locks both the step and the ratio.
 */
const lightReadabilityOverrides = {
  'dsw-alias-bg-document-preview': 'var(--dsw-static-neutral-bluish-50)',
}

/**
 * Alias tokens whose upstream value is a **literal colour** — the only kind the
 * "keep the var() ref and let our static overrides flow through" mechanism
 * cannot reach. 0.2.0 added seven alias ones (the eighth literal,
 * `--dsw-menu-surface-fill`, lives outside the alias family — see
 * otherOverrides); each would otherwise paint the stock neutral/green/red inside
 * a Catppuccin UI (rule 1: an official value that does not hold under DSH is
 * exactly the case the deviation process covers).
 *
 * `--dsw-alias-file-diff-*` (the file-comparison view: line background, line
 * number gutter, and the +/- marker bar). Upstream light is a pale green/red
 * wash, dark a deep one, with the gutter one notch weaker than the line in both
 * schemes (light: rgb(237,247,237) vs rgb(230,244,231); dark: rgb(19,32,22) vs
 * rgb(31,49,36)). A half-strength wash reproduces that order in both schemes —
 * weaker over a light page reads lighter, weaker over a dark page reads deeper —
 * so no second hue is invented and no ladder step is added: the tint reuses the
 * same palette accent and alpha statics the code-diff aliases have used since
 * 0.1.7. The marker is the full accent (upstream's marker is the saturated
 * green/red of its own scheme, bright in dark).
 *
 * `--dsw-alias-menu-group-header-fill` is the sticky group header inside a menu:
 * upstream keeps it at 94% in both schemes exactly so it stays legible over the
 * translucent menu material. Re-point it at the ladder step the menu itself
 * derives from (`bg-layer-3`, see specificOverrides) at upstream's own alpha, so
 * header and menu stay one material.
 */
const aliasLiteralOverrides = {
  'dsw-alias-file-diff-added-bg': {
    light: 'var(--dsw-static-green-500-a08)',
    dark: 'var(--dsw-static-green-500-a12)',
  },
  'dsw-alias-file-diff-added-gutter': {
    light: 'color-mix(in srgb, var(--dsw-static-green-500) 4%, transparent)',
    dark: 'color-mix(in srgb, var(--dsw-static-green-500) 6%, transparent)',
  },
  'dsw-alias-file-diff-added-marker': {
    light: 'var(--dsw-static-green-500)',
    dark: 'var(--dsw-static-green-500)',
  },
  'dsw-alias-file-diff-deleted-bg': {
    light: 'var(--dsw-static-red-600-a08)',
    dark: 'var(--dsw-static-red-400-a12)',
  },
  'dsw-alias-file-diff-deleted-gutter': {
    light: 'color-mix(in srgb, var(--dsw-static-red-500) 4%, transparent)',
    dark: 'color-mix(in srgb, var(--dsw-static-red-500) 6%, transparent)',
  },
  'dsw-alias-file-diff-deleted-marker': {
    light: 'var(--dsw-static-red-500)',
    dark: 'var(--dsw-static-red-500)',
  },
  'dsw-alias-menu-group-header-fill': {
    light: 'color-mix(in srgb, var(--dsw-alias-bg-layer-3) 94%, transparent)',
    dark: 'color-mix(in srgb, var(--dsw-alias-bg-layer-3) 94%, transparent)',
  },
}

/** Alias tokens: keep official values (var() refs resolve through our static overrides). */
function aliasTokens(flavor) {
  const dark = catppuccin[flavor].dark
  const table = dark ? official.dark_alias : official.light_alias
  const overrides = dark ? darkLabelReadabilityOverrides : lightReadabilityOverrides
  const out = {}
  for (const [name, value] of Object.entries(table)) {
    // Hard-coded brand colour pin remapped to the Catppuccin brand blue;
    // everything else keeps its official value, except the readability
    // overrides above and the literal-valued families below.
    if (name === 'dsw-alias-brand-primary-new-colorprimary-new-color') {
      out[name] = ctp(flavor, 'blue')
    } else if (overrides[name] !== undefined) {
      out[name] = overrides[name]
    } else if (aliasLiteralOverrides[name] !== undefined) {
      out[name] = dark ? aliasLiteralOverrides[name].dark : aliasLiteralOverrides[name].light
    } else {
      out[name] = value
    }
  }
  return out
}

/**
 * `dsw-specific-menu` is the one specific token upstream stopped deriving from
 * the ladder. As of 0.1.7 it hard-codes a translucent neutral
 * (light `rgba(248, 249, 250, 0.58)` / dark `rgba(48, 49, 54, 0.5)`) so menus
 * can ride the new `--dsw-menu-backdrop-filter: blur(40px) saturate(150%)`
 * (ui-theme/styles/gradient-shadow-text.css; macOS gets the same hues at 94%
 * via web/base.css). Keeping that literal would drop the Catppuccin hue from
 * every menu and popover surface — 10+ consumers paint
 * `background: var(--dsw-specific-menu)` (MenuView, PopupSelectView, QueueDock,
 * ContextMeter, TodoPanel, GoalBar, JobListAction, ModelSelect, dockkit, …).
 * Re-point the token at the ladder step the alias named before the change
 * (`bg-layer-3`) while keeping upstream's OWN alpha, so the translucency — and
 * the blur that only makes sense with it — stays intact.
 */
const specificOverrides = {
  // 0.2.0 changed the shape as well: upstream now derives the menu material from
  // `--dsw-menu-surface-fill`, so we mirror that indirection and own the base
  // token instead (see otherOverrides below).
  'dsw-specific-menu': {
    light: 'var(--dsw-menu-surface-fill)',
    dark: 'var(--dsw-menu-surface-fill)',
  },
}

function specificTokens(flavor) {
  const dark = catppuccin[flavor].dark
  const table = dark ? official.dark_specific : official.light_specific
  const out = {}
  for (const [name, value] of Object.entries(table)) {
    const override = specificOverrides[name]
    out[name] = override === undefined ? value : dark ? override.dark : override.light
  }
  return out
}

/**
 * The fourth bucket: `--dsw-*` tokens outside the static / alias / specific
 * families. 0.2.0 introduced the first one — `--dsw-menu-surface-fill`, the base
 * material for menus, popovers and other elevated surfaces, which
 * `--dsw-specific-menu` now references. Upstream's value is a literal
 * translucent neutral (light `rgba(248,249,250,.58)` / dark `rgba(67,69,74,.45)`);
 * keeping it would drop the Catppuccin hue from every floating surface. Point it
 * at the ladder step the menu alias itself used before 0.2.0 (`bg-layer-3`) with
 * **upstream's own alpha**, so the translucency that `--dsw-menu-backdrop-filter`
 * expects survives (the menu's dark alpha moved 50% → 45% because that is
 * upstream's new base value, not a local choice).
 */
const otherOverrides = {
  'dsw-menu-surface-fill': {
    light: 'color-mix(in srgb, var(--dsw-alias-bg-layer-3) 58%, transparent)',
    dark: 'color-mix(in srgb, var(--dsw-alias-bg-layer-3) 45%, transparent)',
  },
}

function otherTokens(flavor) {
  const dark = catppuccin[flavor].dark
  const table = dark ? official.dark_other : official.light_other
  const out = {}
  for (const [name, value] of Object.entries(table)) {
    const override = otherOverrides[name]
    out[name] = override === undefined ? value : dark ? override.dark : override.light
  }
  return out
}

/* ------------------------------------------------------------------ *
 * emit                                                                *
 * ------------------------------------------------------------------ */

const FLAVORS = [
  { id: 'latte', label: 'Latte' },
  { id: 'frappe', label: 'Frappé' },
  { id: 'macchiato', label: 'Macchiato' },
  { id: 'mocha', label: 'Mocha' },
]

const lines = []
lines.push(`/**
 * AUTO-GENERATED by scripts/generate-palettes.mjs — do not edit by hand.
 * Catppuccin token tables for the DeepSeek Harness web GUI.
 * Source palette: https://github.com/catppuccin/catppuccin (palette.json v1.8.0).
${UPSTREAM_PIN !== null ? ` * // UPSTREAM_PIN: ${UPSTREAM_PIN}
` : ''} * Each flavour carries a flat dictionary of every --dsw-static-*,
 * --dsw-alias-* and --dsw-specific-* token the official theme stylesheet
 * declares, plus the --dsw-* tokens outside those families (0.2.0's
 * --dsw-menu-surface-fill). Alias/specific entries keep their var() references
 * so the static overrides below flow through automatically; literal (non-var)
 * entries are remapped to Catppuccin colours — see aliasLiteralOverrides.
 */`)

lines.push(`export type CatppuccinFlavorId = 'latte' | 'frappe' | 'macchiato' | 'mocha'`)

lines.push(`export interface CatppuccinFlavorInfo {
  /** Theme id registered into ThemeRuntime. */
  themeId: string
  /** Base color scheme this flavour builds on. */
  colorScheme: 'light' | 'dark'
  /** Display label. */
  label: string
  /** Accent colour for the settings row swatch. */
  accent: string
  /** Token dictionary (--dsw-* names). */
  tokens: Record<string, string>
}`)

for (const f of FLAVORS) {
  const staticT = staticTokens(f.id)
  const aliasT = aliasTokens(f.id)
  const specificT = specificTokens(f.id)
  const otherT = otherTokens(f.id)
  const tokens = { ...staticT, ...aliasT, ...specificT, ...otherT }
  const accent = ctp(f.id, 'blue')
  const colorScheme = catppuccin[f.id].dark ? 'dark' : 'light'

  lines.push(``)
  lines.push(`export const CATPPUCCIN_${f.id.toUpperCase()}: CatppuccinFlavorInfo = {`)
  lines.push(`  themeId: 'catppuccin-${f.id}',`)
  lines.push(`  colorScheme: '${colorScheme}',`)
  lines.push(`  label: '${f.label}',`)
  lines.push(`  accent: '${accent}',`)
  lines.push(`  tokens: {`)
  for (const [name, value] of Object.entries(tokens)) {
    lines.push(`    ${JSON.stringify(`--${name}`)}: ${JSON.stringify(value)},`)
  }
  lines.push(`  },`)
  lines.push(`}`)
}

lines.push(``)
lines.push(`export const CATPPUCCIN_FLAVORS: readonly CatppuccinFlavorInfo[] = [`)
for (const f of FLAVORS) lines.push(`  CATPPUCCIN_${f.id.toUpperCase()},`)
lines.push(`]`)

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, lines.join('\n') + '\n')
console.log(`wrote ${OUT} (${FLAVORS.length} flavours)`)
