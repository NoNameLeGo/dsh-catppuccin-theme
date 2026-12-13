/**
 * Fault isolation for the plugin's own `theme/change` listeners.
 *
 * cordis 4.2 (shipped with DSH 0.3.0) changed `ctx.emit` semantics: every
 * listener runs and the emitter then throws
 * `AggregateError('one or more listeners of event "<name>" failed')`
 * (`cordis/src/events.ts`; guide
 * `docs/upgrade-guide/v0.2.3-alpha.3/cordis-emit-error-isolation/`). Before that
 * the first throwing listener simply aborted the dispatch.
 *
 * Either way the exception reaches whoever published. We call
 * `theme.setTheme(...)` from `apply()` — a synchronous path — and `ctx.effect`
 * rethrows, so a single throwing `theme/change` listener turns into
 * `entry FAILED` → the assembly aborts the boot → the official desktop's crash
 * rescue runs `disableAllPlugins()` and every third-party plugin goes down with
 * us. That is the same failure shape `tolerantRegistration` exists for, and the
 * answer is the same: no repaint is worth the user's whole plugin set.
 *
 * Scope: only the listeners THIS plugin registers (flavour restore, glass layer
 * repaint). A peer listener that throws is the host's problem — we cannot catch
 * it from inside.
 */

/** Best-effort message for anything thrown. */
function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Wrap a listener so its own failure is logged instead of thrown.
 *
 * Arguments and the (void) return are forwarded untouched, so the wrapper is a
 * drop-in for `ctx.on(<event>, …)`.
 *
 * @param label - short name for the log line, e.g. `theme restore`.
 * @param listener - the real listener body.
 * @returns the guarded listener.
 */
export function guardedListener<Args extends unknown[]>(
  label: string,
  listener: (...args: Args) => void,
): (...args: Args) => void {
  return (...args: Args): void => {
    try {
      listener(...args)
    } catch (error) {
      console.warn(`[dsh-catppuccin] ${label} listener skipped — ${describe(error)}`)
    }
  }
}
