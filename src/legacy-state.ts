/**
 * Legacy durable-state read — the one-shot migration source for 0.5.0.
 *
 * Up to 0.4.x the plugin persisted its state in a small JSON file under the
 * DSH home (`catppuccin-state.json`), served to the Client through the
 * `/catppuccin/state` route. 0.5.0 migrates persistence to the official
 * settings seam (`ctx.settings` Host-side, and whichever Client transport the
 * host serves — see `src/client/state-sync.ts`), which is durable across
 * browsers and origins just like the file was (it lives in the DSH home). The legacy file is READ-ONLY here: 0.5.0 migrates its content into
 * the settings document once and keeps the file on disk as a rollback copy
 * (an affected user can restore their old state by hand from it).
 *
 * Host-only module (node:fs / node:path resolve at runtime in the DSH
 * process); the Client never sees it.
 */
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { STATE_FILENAME, sanitizeState, type CatppuccinState } from './state.ts'

/** The DSH home the running process owns — `$DSH_HOME` when set, else
 *  `~/.dsh`. Port-independent and stable across restarts, so it is the right
 *  root for the plugin's legacy state file. (Moved here from the removed
 *  `profile-detect.ts`.) */
function defaultDshHome(): string {
  return process.env.DSH_HOME?.trim() || join(homedir(), '.dsh')
}

/** Absolute path of the legacy state file under a DSH home. */
export function legacyStateFilePath(home = defaultDshHome()): string {
  return join(home, STATE_FILENAME)
}

/** Read the legacy durable state; absent or unparseable input means none yet. */
export function readLegacyState(home = defaultDshHome()): CatppuccinState | null {
  try {
    return sanitizeState(JSON.parse(readFileSync(legacyStateFilePath(home), 'utf8')))
  } catch {
    // Missing file (fresh install or a user who never wrote state) or a
    // corrupt/partial write — nothing to migrate.
    return null
  }
}
