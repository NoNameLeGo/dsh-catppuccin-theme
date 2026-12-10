/**
 * Catppuccin local-cache half — the browser-side persistence layer, split out of
 * `index.ts` (2026-12-10) so the plugin wiring and the localStorage reads/writes
 * stop sharing a 1600-line file.
 *
 * What lives here, one concern per group:
 *  - the `dsh.catppuccin.*` storage keys and their typed read/write pairs
 *    (flavour, built-in restore, auto-check, update channel, token overrides,
 *    shiki style, the follow-the-OS pair);
 *  - `overridesSnapshot`, the stable-reference view `useSyncExternalStore` needs
 *    (a fresh object per read loops React forever);
 *  - `writeLocalSection`, the ONLY path that turns an adopted durable section
 *    into the cache (issue #38 — the mapped type makes a new field fail to
 *    compile until it is cached here too);
 *  - the host menu-blur capability probe and its token patch;
 *  - the built-in-preference policy (`builtinPickWins`, issue #6).
 *
 * Every export is re-exported from `index.ts`, so the public surface and every
 * existing import path stay valid.
 */
import { CATPPUCCIN_FLAVORS, type CatppuccinFlavorInfo } from './palettes.ts'
import {
  DEFAULT_AUTO_CHECK,
  DEFAULT_FOLLOW_DARK,
  DEFAULT_SHIKI_STYLE,
  DEFAULT_UPDATE_CHANNEL,
  FOLLOW_DARK_FLAVORS,
  sanitizeOverrides,
  type CatppuccinSettingsSection,
  type FollowDarkFlavor,
  type ShikiStyle,
  type UpdateChannel,
} from '../state.ts'

/** localStorage key carrying the persisted flavour choice. */
export const FLAVOR_STORAGE_KEY = 'dsh.catppuccin.flavor'

/** localStorage key recording the last built-in theme preference. */
export const RESTORE_STORAGE_KEY = 'dsh.catppuccin.restore'

/** localStorage key carrying the auto-check update preference (item H). */
export const AUTO_CHECK_KEY = 'dsh.catppuccin.autoCheck'

/** localStorage key carrying the update channel preference (item I). */
export const UPDATE_CHANNEL_KEY = 'dsh.catppuccin.updateChannel'

/** localStorage key carrying the user token overrides JSON (item K). */
export const OVERRIDES_KEY = 'dsh.catppuccin.overrides'

/** localStorage key carrying the shiki style preference (item M). */
export const SHIKI_STYLE_KEY = 'dsh.catppuccin.shikiStyle'

/** localStorage key carrying the follow-the-OS flag (issue #36). */
export const FOLLOW_SYSTEM_KEY = 'dsh.catppuccin.followSystem'

/** localStorage key carrying the follow-mode dark half (issue #36). */
export const FOLLOW_DARK_KEY = 'dsh.catppuccin.followDark'

/** Accepted flavour values — the four registered theme ids plus `off`. These
 *  MUST stay in sync with the registered themes (guarded by
 *  tests/palettes.spec.ts) because the persisted value is the theme id. */
export const CATPPUCCIN_FLAVOR_VALUES = [
  ...CATPPUCCIN_FLAVORS.map((f) => f.themeId),
  'off',
] as const

/** `off` means: fall back to the official theme (default). */
export type FlavorChoice = (typeof CATPPUCCIN_FLAVOR_VALUES)[number]

/** The flavour whose themeId this is, or `off`. */
export function flavorFromThemeId(themeId: string): FlavorChoice {
  return CATPPUCCIN_FLAVORS.some((f) => f.themeId === themeId) ? themeId as FlavorChoice : 'off'
}

/** The flavour registered for a theme id, or undefined when not a Catppuccin theme. */
export function flavorInfo(themeId: string): CatppuccinFlavorInfo | undefined {
  return CATPPUCCIN_FLAVORS.find((f) => f.themeId === themeId)
}

/** Read the persisted flavour (absent / unknown values mean the default `off`). */
export function readFlavor(): FlavorChoice {
  try {
    const raw = localStorage.getItem(FLAVOR_STORAGE_KEY)
    return raw !== null && (CATPPUCCIN_FLAVOR_VALUES as readonly string[]).includes(raw)
      ? raw as FlavorChoice
      : 'off'
  } catch {
    return 'off'
  }
}

/** Whether localStorage carries an EXPLICIT `off` flavour choice.
 *
 * `readFlavor()` maps both "no value" and "off" to `off`, and the two are not
 * the same thing: an absent value only means THIS browser/origin never chose
 * (a first visit, cleared site data, or a second Desktop instance that landed
 * on the next free loopback port), while the durable store — which may
 * legitimately hold a flavour picked elsewhere — is machine-wide. Only a
 * literal `off` in storage proves the user (or another window) actually turned
 * the flavour off, which is the case the cross-tab restore must act on
 * (audit F4). */
export function readExplicitFlavorOff(): boolean {
  try {
    return localStorage.getItem(FLAVOR_STORAGE_KEY) === 'off'
  } catch {
    return false
  }
}

/** Persist the flavour choice (storage failures keep the in-memory state). */
export function writeFlavor(choice: FlavorChoice): void {
  try {
    localStorage.setItem(FLAVOR_STORAGE_KEY, choice)
  } catch {
    /* in-memory state still applies for this tab */
  }
}

/** Remember a built-in preference (system/light/dark) whenever the runtime is
 *  not on a Catppuccin flavour, so switching the plugin off restores the
 *  user's pre-plugin choice instead of dropping them onto 'system'. The boot
 *  preference is the settings-document value, so this survives Desktop's
 *  per-launch port churn without joining the durable state schema. */
export function rememberBuiltinPreference(preference: string): void {
  if ((CATPPUCCIN_FLAVOR_VALUES as readonly string[]).includes(preference)) return
  try {
    localStorage.setItem(RESTORE_STORAGE_KEY, preference)
  } catch {
    /* nothing to restore later — 'off' falls back to 'system' */
  }
}

/** The preference to restore when turning the flavour off (default: system). */
export function readRestoredPreference(): 'system' | 'light' | 'dark' {
  try {
    const raw = localStorage.getItem(RESTORE_STORAGE_KEY)
    return raw === 'light' || raw === 'dark' ? raw : 'system'
  } catch {
    return 'system'
  }
}

/** Read the persisted auto-check flag (absent means the shipped default: on). */
export function readAutoCheck(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_CHECK_KEY)
    return raw === null ? DEFAULT_AUTO_CHECK : raw === 'true'
  } catch {
    return DEFAULT_AUTO_CHECK
  }
}

/** Persist the auto-check flag. */
export function writeAutoCheck(value: boolean): void {
  try {
    localStorage.setItem(AUTO_CHECK_KEY, String(value))
  } catch {
    /* in-memory state still applies */
  }
}

/** Read the persisted update channel (absent means `latest`). */
export function readUpdateChannel(): UpdateChannel {
  try {
    return localStorage.getItem(UPDATE_CHANNEL_KEY) === 'beta' ? 'beta' : DEFAULT_UPDATE_CHANNEL
  } catch {
    return DEFAULT_UPDATE_CHANNEL
  }
}

/** Persist the update channel. */
export function writeUpdateChannel(value: UpdateChannel): void {
  try {
    localStorage.setItem(UPDATE_CHANNEL_KEY, value)
  } catch {
    /* in-memory state still applies */
  }
}

/** Read the persisted token overrides (unparseable/absent → empty map).
 *
 * Sanitized on read (`sanitizeOverrides`, the same guard the settings document
 * goes through) so localStorage and the durable section always have the SAME
 * shape. Without it a key that is not a `--` token (e.g. `dsw-static-blue-500`
 * typed without the dashes) lives in localStorage only: the hydration compares
 * the two shapes, sees a difference, and "the document wins" overwrites the
 * entry — the user's row vanished a debounce-beat after it was typed. */
export function readOverrides(): Record<string, string> {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY)
    if (raw === null) return {}
    return sanitizeOverrides(JSON.parse(raw))
  } catch {
    return {}
  }
}

/** Persist the token overrides (storage failures keep the in-memory state). */
export function writeOverrides(value: Record<string, string>): void {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(value))
  } catch {
    /* in-memory state still applies */
  }
}

let overridesSnapshotCache: Record<string, string> | null = null

/** Stable-reference snapshot of the token overrides for `useSyncExternalStore`.
 * `readOverrides()` parses localStorage and returns a NEW object per call —
 * a React store whose getSnapshot returns a fresh reference every time loops
 * forever ("Maximum update depth exceeded") and the settings row crashes.
 * This accessor returns the SAME object while the persisted map is unchanged
 * and swaps only when the content actually differs. */
export function overridesSnapshot(): Record<string, string> {
  const next = readOverrides()
  const cached = overridesSnapshotCache
  if (cached !== null && JSON.stringify(cached) === JSON.stringify(next)) return cached
  overridesSnapshotCache = next
  return next
}

/** Read the persisted shiki style (absent means the shipped default). */
export function readShikiStyle(): ShikiStyle {
  try {
    return localStorage.getItem(SHIKI_STYLE_KEY) === 'italic-comments' ? 'italic-comments' : DEFAULT_SHIKI_STYLE
  } catch {
    return DEFAULT_SHIKI_STYLE
  }
}

/** Persist the shiki style. */
export function writeShikiStyle(value: ShikiStyle): void {
  try {
    localStorage.setItem(SHIKI_STYLE_KEY, value)
  } catch {
    /* in-memory state still applies */
  }
}

/** Read the persisted follow-the-OS flag (issue #36; absent means off). */
export function readFollowSystem(): boolean {
  try {
    return localStorage.getItem(FOLLOW_SYSTEM_KEY) === 'true'
  } catch {
    return false
  }
}

/** Persist the follow-the-OS flag. */
export function writeFollowSystem(value: boolean): void {
  try {
    localStorage.setItem(FOLLOW_SYSTEM_KEY, String(value))
  } catch {
    /* in-memory state still applies */
  }
}

/** Read the follow-mode dark half (only the three dark flavours are legal). */
export function readFollowDark(): FollowDarkFlavor {
  try {
    const raw = localStorage.getItem(FOLLOW_DARK_KEY)
    return raw !== null && (FOLLOW_DARK_FLAVORS as readonly string[]).includes(raw)
      ? raw as FollowDarkFlavor
      : DEFAULT_FOLLOW_DARK
  } catch {
    return DEFAULT_FOLLOW_DARK
  }
}

/** Persist the follow-mode dark half. */
export function writeFollowDark(value: FollowDarkFlavor): void {
  try {
    localStorage.setItem(FOLLOW_DARK_KEY, value)
  } catch {
    /* in-memory state still applies */
  }
}

/**
 * Turn one ADOPTED durable section back into local state — the only place a
 * settings-document section is written into the localStorage cache.
 *
 * Issue #38 (2026-11-06): this used to be two hand-copied field lists inside
 * the adoption path, and #36 added `followSystem` / `followDark` to the section
 * without adding them to either. Two origins (Desktop `dsh-app://app` + a LAN
 * web client on another port) then adopted the document without caching the
 * pair, so every publish saw "local ≠ document" and pushed its own stale value
 * back — measured in production at ~0.8 `settings/mutate` per second,
 * ping-ponging `followDark` between two flavours and rewriting
 * `cordis.patch.yml` forever. The record below is a mapped type over the
 * section, so a field added to `CatppuccinSettingsSection` fails to compile
 * until it is cached here too (same drift class as `stateToMutateOps`, which
 * got a derived guard in issue #26).
 *
 * ⚠️ `glass` is written LAST on purpose. `applyRemote` republishes
 * synchronously (`sync()` → `theme/change` → the `glass.subscribe` hook) and
 * that publish runs `queuePersist`, which snapshots `buildLocalState()` on the
 * spot. Writing the glass material earlier — where the pre-#38 code had it,
 * right after the flavour — leaves the follow pair un-cached at snapshot time,
 * so the adoption arms `pendingLocalSection` with a section no flush can ever
 * settle; issue #31's guard 1 then swallows the NEXT external document edit.
 * Verified with a two-snapshot repro: appending the two writes at the END of
 * the adoption block stops the loop but still loses the following edit.
 *
 * @param section - the section the settings document resolved to.
 * @param glass - the glass layer; `applyRemote` caches the knobs and republishes.
 */
export function writeLocalSection(
  section: CatppuccinSettingsSection,
  glass: { applyRemote(state: CatppuccinSettingsSection['glass']): void },
): void {
  // `(value: never) => void` keeps the record free of variance friction while
  // still forcing EVERY key of the section to be present.
  const writers: { [K in keyof CatppuccinSettingsSection]: (value: never) => void } = {
    flavor: writeFlavor,
    followSystem: writeFollowSystem,
    followDark: writeFollowDark,
    autoCheck: writeAutoCheck,
    updateChannel: writeUpdateChannel,
    overrides: writeOverrides,
    shikiStyle: writeShikiStyle,
    // Last: it republishes, and that publish re-reads the whole cache.
    glass: (value) => glass.applyRemote(value),
  }
  for (const key of Object.keys(writers) as (keyof CatppuccinSettingsSection)[]) {
    // One assertion for the loop: the record is exhaustive by construction, but
    // TypeScript cannot correlate two indexes driven by the same union key.
    const write = writers[key] as (value: unknown) => void
    write(section[key])
  }
}

/**
 * Does this host ship the menu blur that makes a translucent menu surface work?
 *
 * `--dsw-specific-menu` only became translucent together with the blur: upstream
 * 0.1.7-alpha.1 changed it from `var(--dsw-alias-bg-layer-3)` to a literal
 * 58%/50% neutral AND introduced `--dsw-menu-backdrop-filter: blur(40px)
 * saturate(150%)` in the same release (checked against the 0.1.6-alpha.1 tag,
 * which still has the opaque ladder step and no blur token). On an older host —
 * `latest` is still the 0.1.5 line — the same fill would be *plain*
 * transparency: the transcript would show through the menu with nothing to
 * soften it, and the token also paints panels that carry text (queue dock, todo
 * panel, goal bar, job list, stat dialog, …).
 *
 * Read through <body>'s computed style, where ui-theme declares both tokens.
 * `--dsw-mask-blur` is probed first as a sanity check: it exists in every host
 * we support, so an empty read means the theme stylesheet is not in the cascade
 * yet (or the environment exposes no computed styles). Answering "false" then
 * is the safe side — the opaque fill is correct for every host that predates
 * the blur.
 */
export function hostHasMenuBlur(): boolean {
  if (typeof getComputedStyle !== 'function') return false
  const body = document.body
  if (body === null) return false
  const styles = getComputedStyle(body)
  if (styles.getPropertyValue('--dsw-mask-blur').trim() === '') return false
  return styles.getPropertyValue('--dsw-menu-backdrop-filter').trim() !== ''
}

/**
 * Token patch for `--dsw-specific-menu`: the flavour's translucent fill stands
 * where the host declares the matching blur (the value lives in palettes.ts),
 * and the opaque pre-0.1.7 ladder step is injected everywhere else. Applied
 * BEFORE the user overrides, so an explicit `--dsw-specific-menu` in the
 * overrides editor still wins.
 */
export function menuSurfaceFor(hostHasBlur: boolean): Record<string, string> {
  return hostHasBlur ? {} : { '--dsw-specific-menu': 'var(--dsw-alias-bg-layer-3)' }
}

/** Built-in preferences the Appearance row can explicitly pick. */
const BUILTIN_PREFERENCES = ['light', 'dark', 'system'] as const
/** Built-in preference union (exported only because the boot restore path in
 *  `index.ts` narrows with `isBuiltinPreference`). */
export type BuiltinPreference = (typeof BUILTIN_PREFERENCES)[number]

/** Type guard for the built-in preference union (see above). */
export function isBuiltinPreference(value: string): value is BuiltinPreference {
  return (BUILTIN_PREFERENCES as readonly string[]).includes(value)
}

/** Whether an observed built-in preference wins over the persisted flavour.
 *  Only a light/dark value the user explicitly picked in THIS session — the
 *  recorded `liveBuiltinPick` from the setTheme wrapper — wins. Values adopted
 *  from the settings document at boot/reload (`livePick` null) never win
 *  (issue #6: a doc persisted as `ui-theme.preference: light` was mistaken for
 *  a user choice and buried the flavour on every refresh/restart), and
 *  "system" never wins: while a flavour is on, the Catppuccin row is the
 *  active controller and the Appearance row must not bury the persisted
 *  choice. A user's explicit light/dark pick still wins immediately (matching
 *  livePick) and choosing "off" in the Catppuccin row restores it. */
export function builtinPickWins(
  preference: string,
  livePick: BuiltinPreference | null,
): boolean {
  if (preference !== 'light' && preference !== 'dark') return false
  return preference === livePick
}
