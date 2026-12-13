/**
 * Header-width mirror for the Catppuccin glass layer (2026-12-13).
 *
 * WHY THIS EXISTS — the bug it fixes. The mica header card is capped at the
 * READING column + 32px so that it lines up with the composer card (audit ⑤,
 * `docs/frame-language-audit-2026-10-19.md`). It used to read
 * `--dsh-chat-user-width` straight from CSS: on the hosts audit ⑤ was measured
 * on (0.2.0-rc.2 / 0.2.1-rc.2) ui-conversation wrote that pair onto
 * `[data-phase]`'s root, i.e. the header's own PARENT, so the header inherited
 * it. DSH 0.3.0 changed the seat: `ConversationWidthControls.publishWidths()`
 * now writes both variables on the element it receives — the
 * `[data-conversation-content]` body — (`container.style.setProperty(...)`),
 * and the header is that element's SIBLING. CSS cannot read a sibling's custom
 * property, so the header silently fell back to the static `clamp(680px, …,
 * 920px)` and stopped responding to the transcript drag: measured by the
 * reporter as "调了正文部分是不会改变标题栏的宽度的".
 *
 * WHAT IT DOES. Copies the two variables the header wants — the reading width
 * (`--dsh-chat-user-width`, the dragged preference) and the column width
 * (`--dsh-conversation-column-width`, the fallback's input) — from every
 * `[data-conversation-content]` onto its nearest `[data-phase]` root, under
 * plugin-owned names (`--dsh-glass-body-width` / `--dsh-glass-column-width`).
 * The stylesheet then reads the mirror first and the host names second, so a
 * host that still publishes on the root keeps working with no extra branch.
 *
 * COST. The host re-writes the inline width on every drag frame, so the
 * observer needs `attributes` (a drag produces no childList mutations). Both
 * signals are coalesced into one pass per animation frame, and the pass only
 * writes when a value actually changed — its own write re-enters the observer
 * once, finds nothing to do, and stops there.
 */

/** The host's conversation body: the element ui-conversation publishes widths on. */
const CONTENT_SELECTOR = '[data-conversation-content]'

/** Conversations carry this on their root; the header is a child of it. */
const PHASE_SELECTOR = '[data-phase]'

/** Host-owned source variables. */
const BODY_WIDTH_SOURCE = '--dsh-chat-user-width'
const COLUMN_WIDTH_SOURCE = '--dsh-conversation-column-width'

/** Plugin-owned mirror variables (what `glass.module.css` reads). */
const BODY_WIDTH_MIRROR = '--dsh-glass-body-width'
const COLUMN_WIDTH_MIRROR = '--dsh-glass-column-width'

const MIRRORED_PROPERTIES = [BODY_WIDTH_MIRROR, COLUMN_WIDTH_MIRROR] as const

/** Copy one inline custom property, skipping the write when it did not move. */
function copy(from: HTMLElement, to: HTMLElement, source: string, target: string): void {
  const value = from.style.getPropertyValue(source).trim()
  if (value === to.style.getPropertyValue(target).trim()) return
  if (value === '') to.style.removeProperty(target)
  else to.style.setProperty(target, value)
}

/**
 * One mirror pass: publish every conversation body's widths on its phase root.
 * Exported for the unit test — the observer wiring is the only caller.
 */
export function mirrorHeaderWidths(): void {
  const done = new Set<HTMLElement>()
  for (const content of document.querySelectorAll<HTMLElement>(CONTENT_SELECTOR)) {
    const root = content.closest<HTMLElement>(PHASE_SELECTOR)
    // A phase root hosting several bodies would need a real merge; the host
    // renders one Conversation body per root, so first-wins is exact today and
    // harmless (the second body would simply report its own width first).
    if (root === null || done.has(root)) continue
    done.add(root)
    copy(content, root, BODY_WIDTH_SOURCE, BODY_WIDTH_MIRROR)
    copy(content, root, COLUMN_WIDTH_SOURCE, COLUMN_WIDTH_MIRROR)
  }
}

/** Drop every mirrored property, so a retracted layer leaves no residue. */
function clearMirrors(): void {
  for (const target of MIRRORED_PROPERTIES) {
    for (const element of document.querySelectorAll<HTMLElement>(PHASE_SELECTOR)) {
      element.style.removeProperty(target)
    }
  }
}

/**
 * Keep the mirror live while the glass layer is mounted.
 *
 * The observer callback is debounced through `requestAnimationFrame`, the same
 * cadence `startGlassSeamStamper` uses: a drag emits one style write per frame
 * and a streamed answer emits one childList batch per token, so a frame merges
 * all of them into one pass.
 *
 * @returns a disposer that disconnects the observer, cancels a pending frame,
 *  and removes the mirrored properties.
 */
export function startHeaderWidthMirror(): () => void {
  mirrorHeaderWidths()
  let frame: number | undefined
  let disposed = false
  const run = (): void => {
    frame = undefined
    if (disposed) return
    mirrorHeaderWidths()
  }
  const schedule = (): void => {
    // A callback can already be queued as a microtask when the disposer runs —
    // disconnect() does not recall it (the same trap `startGlassSeamStamper`
    // documents; full-suite timing is what exposes it).
    if (disposed) return
    if (frame !== undefined) return
    frame = requestAnimationFrame(run)
  }
  const observer = new MutationObserver(schedule)
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style'],
  })
  return () => {
    disposed = true
    observer.disconnect()
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    clearMirrors()
  }
}
