/**
 * Shared "?" help badge used by the settings rows.
 *
 * 2026-12-10 (user-facing): the copy moved out of the native `title` attribute
 * and into the official `Tooltip`. A `title` is mouse-only — it never appears on
 * keyboard focus — takes about a second of hover, renders in OS chrome no
 * stylesheet can reach, and does nothing at all on touch, while it carries the
 * only explanation most knobs have. `Tooltip` injects `aria-describedby` plus the
 * hover/focus handlers into a single anchor child, so the same sentence now
 * arrives on Tab; `openOnClick` covers touch, where there is no hover to wait
 * for, and `portal` renders the bubble under `body` because the settings shell
 * clips and confines `z-index` (issue #33).
 *
 * The badge itself stays a plain focusable span: short accessible name on
 * `aria-label`, the long copy in the bubble.
 */
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import rowCss from './settings-row.module.css'

/**
 * Render the badge.
 * @param props.label - accessible name (localized "what is this" copy).
 * @param props.help - the full help text, shown in the tooltip bubble.
 * @returns the badge element, wrapped in the official tooltip.
 */
export function HelpBadge({ label, help }: { label: string; help: string }): React.JSX.Element {
  return (
    <Tooltip label={help} side="top" maxWidth={280} delayMs={150} openOnClick portal>
      <span role="img" aria-label={label} tabIndex={0} className={rowCss.help}>
        ?
      </span>
    </Tooltip>
  )
}
