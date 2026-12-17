// @vitest-environment jsdom
/**
 * Glass blur budget guard (issue #13).
 *
 * `backdrop-filter` is not free: any value other than `none` promotes the
 * element to a compositing layer whose backdrop is re-read every frame — the
 * blur radius is irrelevant, and `blur(0px)` costs the same as `blur(20px)`.
 * That only pays for itself where the surface actually covers CHANGING content.
 *
 * This skin paints an AMBIENT page ground (`glass.module.css`, the body rule —
 * since issue #25 a same-family wash plus two low-alpha glows; before that a
 * single flat colour). Either way the field is LOW-FREQUENCY — a gradient with
 * a hundreds-of-px period, which `blur(≤40px)` cannot visibly move — so every
 * surface that floats over nothing but that ground blurs an identity —
 * measured when the ground was still flat (issue #13), the frosted fill was
 * pixel-identical with the blur removed (0 of 19184 pixels once the surface's
 * own content is hidden); the only pixels that move are the glyphs drawn above
 * it, which get re-antialiased because the surface becomes a composited layer
 * (≤16/255 on the sidebar sheet, ≤64/255 on a chat bubble). Issue #13 measured
 * the bill for that: ~80% GPU on the 3D engine during streaming with mica,
 * <30% with compat, and no sensitivity to the blur slider.
 *
 * The guard below locks the two halves of the answer:
 *  - surfaces over the ground field (sidebar sheet, chat bubbles, trajectory
 *    panel) must NOT carry a backdrop-filter — blurring them is pure waste;
 *  - the surfaces that do cover moving content (top bar over the transcript,
 *    composer, edge fades) must keep it — deleting those would be a silent
 *    downgrade of the skin instead of a performance fix. Menus are on that
 *    side of the line too, but since issue #22 their blur rides MenuSurface's
 *    OWN material plane (`--dsw-menu-backdrop-filter`), so the needle for
 *    them lives in the "menu seat" block below instead of a literal
 *    `backdrop-filter` declaration.
 *
 * If this test fails after adding a blur, ask first whether the element has
 * anything but the page ground behind it.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { DEFAULT_GLASS } from '../src/state.ts'

// Resolved to a STRING path on purpose: this spec runs under jsdom, where the
// global `URL` is jsdom's own implementation, and handing that object to
// `fs.readFileSync` fails with "The URL must be of scheme file".
const CSS = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'client', 'glass', 'glass.module.css'),
  'utf8',
)

/** Selectors known to sit over the page ground field (issue #13; ambient
 *  since issue #25 — the field stays low-frequency, so the blur verdict is
 *  unchanged). `ground-sample` is the settings strip that IS the ground (see
 *  the "settings ground sample" block): a blur on it would be the worst case
 *  of the same waste. `task-manager-page` (issue #40 follow-up) IS the ground
 *  too — its plate shares the body declaration, so nothing moves behind it.
 *  `plugin-header-part` (2026-12-17) is the plugin page's tab strip: it floats
 *  over the static ground at rest and over the #40 band's opaque ground copy
 *  while the bar is stuck — never over moving content. (Do NOT widen this to a
 *  bare `header`: the session top bar legitimately blurs the transcript.) */
const GROUND_ONLY = /sidebarCol|bubble|trajectory|ground-sample|task-manager-page|plugin-header-part/

/** The individual selectors of a rule (a rule may carry a selector LIST — the
 *  ground rule does, since it paints both <body> and the settings strip). */
const selectorList = (selector: string): string[] => selector.split(',').map((part) => part.trim())

/** Selectors whose backdrop is genuinely moving/heterogeneous content.
 *  The composer blurs from its `::before` material plane, not from the element
 *  itself (issue #19) — the element hosts the trigger palette, so a blur on it
 *  would be that palette's backdrop root. (Menus are asserted separately in
 *  the issue #22 block: their blur moved onto upstream's own material plane.)
 *  The dock strip joined this list in issue #29: it is the surface the
 *  transcript scrolls UNDER, so its blur is paid for, not wasted. */
const VISIBLE = [
  'header',
  '[data-composer-card]::before',
  '[data-dsh-glass-fade]',
  "[class*='dock']::before",
]
const normalize = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** Every `selector { decls }` pair, comments stripped (nested at-rules come out
 *  as their inner rules, which is all this guard needs). */
const rules = [...CSS.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
  (match) => ({ selector: normalize(match[1] ?? ''), decls: match[2] ?? '' }),
)

/** The 2026-12-13 header-shape gate: `glass.headerShape: 'flush'` turns the
 *  detached card family (and its scroll-under shift) off, leaving upstream's
 *  own full-bleed bar. Every card rule must carry it — a rule that escapes the
 *  gate draws the card back on top of the option. */
const FLOAT_NOT_FLUSH = '[data-dsh-glass-float]:not([data-dsh-glass-header-flush])'

/** The `backdrop-filter` value of a rule, if any. */
const blurOf = (decls: string): string | undefined =>
  /(?:^|;)\s*backdrop-filter\s*:\s*([^;]+)/.exec(decls)?.[1]?.trim()

/** The value of one declaration, whitespace-collapsed (so a copy of an
 *  expression can be compared with the original regardless of formatting). */
const declOf = (decls: string, property: string): string | undefined =>
  new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`)
    .exec(decls)?.[1]?.replace(/\s+/g, ' ').trim()

const blurring = rules.filter((rule) => {
  const value = blurOf(rule.decls)
  return value !== undefined && value !== 'none'
})

describe('glass blur budget (issue #13)', () => {
  it('parses the stylesheet', () => {
    expect(rules.length).toBeGreaterThan(50)
    expect(blurring.length).toBeGreaterThan(5)
  })

  it('never blurs a surface that only has the flat page ground behind it', () => {
    const wasted = blurring.filter((rule) => GROUND_ONLY.test(rule.selector))
    expect(
      wasted.map((rule) => rule.selector),
      'issue #13: this surface floats over the solid page ground — the blur is invisible and costs a per-frame backdrop read',
    ).toEqual([])
  })

  it('keeps the blur on the surfaces that do cover moving content', () => {
    for (const needle of VISIBLE) {
      const hit = blurring.find((rule) => rule.selector.includes(needle))
      expect(hit?.selector, `${needle} lost its backdrop-filter`).toBeDefined()
    }
  })

  it('drops the TOP fade on the Windows desktop caption strip (and only there)', () => {
    // Official DSH Desktop marks <html> with `data-windows-titlebar` and reserves
    // 40px above every column; nothing scrolls under it, so the top band's blur
    // is an identity read (issue #13) and its veil seams against the native
    // caption, which the shell colours from the same sidebar-fill token.
    const top = rules.find(
      (rule) =>
        rule.selector.includes('[data-windows-titlebar]') &&
        rule.selector.includes("data-dsh-glass-fade='top']"),
    )
    expect(top?.selector, 'missing the Windows caption guard').toBeDefined()
    expect(top!.selector, 'the guard must not hit the bottom band').not.toContain("fade='bottom'")
    expect(/display\s*:\s*none/.test(top!.decls), 'the band must be removed, not just hidden').toBe(
      true,
    )
    // The generic bands (web, macOS) keep their veil: the shared rule still
    // blurs, and the top band still carries its mask.
    expect(
      blurring.some((rule) => rule.selector === '[data-dsh-glass] [data-dsh-glass-fade]'),
    ).toBe(true)
    expect(
      rules.some(
        (rule) =>
          rule.selector === "[data-dsh-glass] [data-dsh-glass-fade='top']" &&
          rule.decls.includes('mask-image'),
      ),
    ).toBe(true)
  })

  it('keeps composer hosts blur-free — the material rides the plane (no double read)', () => {
    const erasers = rules.filter((rule) => blurOf(rule.decls) === 'none')
    expect(erasers.length).toBeGreaterThanOrEqual(1)
    expect(
      erasers.some(
        (rule) =>
          rule.selector.includes('[data-composer-card]') && !rule.selector.includes('::before'),
      ),
    ).toBe(true)
  })

  it('gives compat surfaces a material, not just a blur over the flat ground (OO)', () => {
    // Compat's blur alone painted nothing (a blurred flat ground is a no-op), so
    // the surface still read as stock DSH. The material has to be the fill + rim
    // — carried by the composer card, the one compat surface family with both a
    // stable host hook and a floating job (issue #17 narrowed it there from the
    // `card` substring).
    const fill = rules.find(
      (rule) =>
        rule.selector.includes('[data-dsh-glass-compat]') &&
        rule.selector.includes('[data-composer-card]') &&
        /background\s*:\s*[^;]*--dsh-glass-card/.test(rule.decls),
    )
    expect(fill, 'compat surfaces lost their translucent fill').toBeDefined()

    const rim = rules.filter(
      (rule) =>
        rule.selector.includes('[data-dsh-glass-compat]') &&
        /outline\s*:\s*1px solid var\(--dsh-glass-rim\)/.test(rule.decls),
    )
    expect(rim.length, 'compat surfaces lost their hairline rim').toBeGreaterThan(0)
    // The rim must step aside for the shared focus ring (outline vs outline);
    // given the same specificity, only `:not(:focus-visible)` keeps a11y intact.
    expect(rim.every((rule) => rule.selector.includes(':not(:focus-visible)'))).toBe(true)

    // Panels keep their blur but must NOT be filled: they nest (`panel` >
    // transparent `panelBody`), so filling both stacks two layers and paints an
    // inner rectangle the host never asked for (probed on the live GUI).
    const filledPanels = rules.filter(
      (rule) =>
        rule.selector.includes('[data-dsh-glass-compat]') &&
        rule.selector.includes("[class*='panel']") &&
        /(?:^|;)\s*background\s*:/.test(rule.decls),
    )
    expect(filledPanels.map((rule) => rule.selector), 'compat must not double-fill nested panels').toEqual([])
  })

  it('never blurs the host right-sidebar wrapper once it is closed (issue #16)', () => {
    // `[class*='panel']` is a substring match, and DSH's CSS Modules emit
    // `P3OORG_panel` / `P3OORG_panelBody` for the RIGHT SIDEBAR's container
    // (`@deepseek-ai/dsh-client-ui-sidebar-right`, verified in 0.1.7-rc.1 and
    // -rc.2). That container is a transparent layout wrapper — `position:
    // absolute; pointer-events: none`, no `background` declaration at all —
    // and it STAYS in the DOM after the sidebar closes: only its child dock is
    // moved out and hidden. The blur therefore kept painting ~300×518px of
    // frost at the window's right edge (the reporter's live reading: computed
    // `backdrop-filter: blur(12px)`, `x=1156 y=0 w=300 h=518`).
    //
    // The fixture below is upstream's markup verbatim (`SidebarRight.tsx`):
    // `data-sidebar-right-panel` is ALWAYS present; `data-sidebar-right-open`
    // is `expanded || void 0` (gone on close) and `aria-hidden` is its
    // inverse. Assertions run through real `querySelectorAll` against the
    // sheet's own selectors, so they lock the MATCH, not a selector spelling.
    //
    // `#outside` used to be the control proving the `:not()` was not silently
    // ignored. Issue #17 removed the generic `[class*='panel']` selector
    // outright (see the #17 case below), so `#outside` is now the control for
    // the OPPOSITE claim: an element carrying the stock class but none of the
    // host hooks must NOT be frosted. Both directions are asserted, so a
    // re-added generic selector fails loudly instead of silently returning.
    const fixture = (open: boolean): HTMLElement => {
      document.body.innerHTML =
        '<div data-dsh-glass-compat>' +
        '<div class="abc123_panel" id="outside"></div>' +
        '<div class="P3OORG_panel" data-sidebar-right-panel="push" ' +
        (open ? 'data-sidebar-right-open=""' : 'aria-hidden="true"') +
        '>' +
        '<div class="P3OORG_panelBody"><div class="abc123_panel" id="inside"></div></div>' +
        '</div></div>'
      return document.querySelector('.P3OORG_panel') as HTMLElement
    }
    /** True when any blurring rule in the sheet matches this element. */
    const blurred = (el: Element): boolean =>
      blurring.some((rule) => {
        try {
          return [...document.querySelectorAll(rule.selector)].includes(el)
        } catch {
          return false // jsdom lacks some combinators (`:has`), which none of these need
        }
      })

    // Control first: the fixture must still be something the OLD bare
    // substring would have hit (outside panel + wrapper + panelBody + inner
    // panel), otherwise this test proves nothing.
    fixture(false)
    expect(document.querySelectorAll("[data-dsh-glass-compat] [class*='panel']").length).toBe(4)

    for (const open of [true, false]) {
      const panel = fixture(open)
      const body = panel.firstElementChild as HTMLElement
      const inside = document.getElementById('inside') as HTMLElement
      const outside = document.getElementById('outside') as HTMLElement
      expect(blurred(panel), `wrapper blur, open=${open}`).toBe(open)
      // Issue #46 took the `[class*='panel']` member off this rule (see the #17
      // case: inside this host it could never match). `panelBody` and the inner
      // rows are therefore dry in BOTH states, and the wrapper is the only thing
      // painting frost — which matches the one 300×518 band the reporter measured.
      expect(blurred(body), `panelBody blur, open=${open}`).toBe(false)
      expect(blurred(inside), `panel inside the wrapper, open=${open}`).toBe(false)
      expect(blurred(outside), `panel outside the wrapper, open=${open}`).toBe(false)
    }

    // Narrowing the panel family must not take the other compat surfaces with
    // it. Issue #17 moved the card family onto the composer card's own hook, so
    // that is the surface this checks (a bare `*_card` class is deliberately
    // NOT frosted any more — see the #17 case below). Issue #19 moved the blur
    // onto the card's `::before` plane, and jsdom's `querySelectorAll` cannot
    // address pseudo-elements — so this locks the RULE MATCH shape instead: the
    // compat material must still name the composer card, on a plane.
    expect(
      rules.some(
        (rule) =>
          rule.selector.includes('[data-dsh-glass-compat]') &&
          rule.selector.includes('[data-composer-card]::before') &&
          blurOf(rule.decls) === 'blur(12px)',
      ),
      'the compat composer lost its material plane',
    ).toBe(true)
    document.body.innerHTML = ''
  })

  it('keeps the row-level and token-owned families out of compat (issue #17)', () => {
    // Issue #17: a substring selector cannot tell a SURFACE from a row-level
    // container inside one, so three families left the compat rule sets. Each
    // removal is locked here by its own reason — all three are "the rule was
    // drawing something the host never drew", not taste.
    const compat = rules.filter((rule) => rule.selector.includes('[data-dsh-glass-compat]'))
    const withCompat = compat.map((rule) => rule.selector)

    // C — `panel` is GONE from compat entirely (issue #46). Its last member rode
    // the host right sidebar's open state, and inside this host that member was
    // provably DEAD: the wrapper itself is `<hash>_panel`, so every descendant is
    // "a `*panel*` descendant" and a root guard nulls the whole group. All it ever
    // did was stack two more blurs (`panelBody` + inner panels) on the same rect;
    // the wrapper's own rule is the frost the #16 reporter measured. Any
    // re-introduced `[class*='panel']` selector in compat must fail HERE.
    const panelRules = withCompat.filter((selector) => selector.includes("[class*='panel']"))
    expect(panelRules, 'the generic panel family came back').toEqual([])

    // B — the native tooltip paints `--dsw-alias-tooltip-bg` itself; filling it
    // replaced a token the design owns, at a large-surface grade.
    expect(
      withCompat.some((selector) => selector.includes("[role='tooltip']")),
      'compat frosts tooltips again',
    ).toBe(false)

    // A2 + A1/A3 — the `card` substring is gone: an offline sweep of every
    // `*_card` class in the shipped client packages (0.1.7-rc.2) found 18 of 20
    // declaring their OWN `background` (so the skin was replacing a design token,
    // and their own fill already covered the blur) and 2 declaring none (so the
    // rule was the only thing drawing them — the reported grey row stripes).
    // The composer card is the one that has a stable hook AND floats over moving
    // content, so it is the only card the compat material names.
    expect(
      withCompat.some((selector) => selector.includes("[class*='card']")),
      'the card substring came back',
    ).toBe(false)
    const composerRules = withCompat.filter((selector) => selector.includes('[data-composer-card]'))
    expect(composerRules.length, 'the composer card lost its compat material').toBe(3)
  })
  it('paints the compat overlay RECIPES on each family root only (issue #46)', () => {
    // The compat recipes reach third-party overlays through a class-name
    // SUBSTRING, and a substring cannot tell a surface from a box inside it.
    // The reporter's plugin (dsh-rewind-plugin) names every level of its panel
    // after the root — its class map carries the substring in TWELVE entries
    // (`dsh-rewind-popover` + `-below`, `-title`, `-target`, `-option`,
    // `-option-label`, `-option-hint`, `-impact`, `-note`, `-actions`, `-primary`,
    // `-ghost`) — so the bare selector painted this skin's fill + backdrop-filter
    // + rim on every one of them: each a compositing layer, and each nested blur
    // greys the text under it. The reporter's screenshot is the "debug outline"
    // look. Fixture below is the plugin's own render (`@0.26.0`: `openPopover`
    // builds the panel and `mountShell` does `document.body.append(root)`), so
    // 14 elements match the bare selector and exactly 1 may keep the material.
    //
    // The fix is a PER-FAMILY root guard: an element is a root when no ANCESTOR
    // carries the same substring. Per family, not cross-family, is deliberate —
    // the cross form the reporter proposed also drops a popover panel sitting
    // inside a `*dropdown*` shell, a different family with no evidence here.
    // Both halves are locked below.
    const fixture = (html: string): void => {
      document.body.innerHTML = '<div data-dsh-glass-compat>' + html + '</div>'
    }
    /** The compat rules that carry `needle` in their selector — the three members
     *  of the overlay recipe (fill / blur / rim). */
    const family = (needle: string) =>
      rules.filter(
        (rule) =>
          rule.selector.includes('[data-dsh-glass-compat]') && rule.selector.includes(needle),
      )
    /** True when any recipe member in the sheet matches this element. A selector
     *  jsdom cannot parse counts as a match: the NEGATIVE assertions below must
     *  never pass because the engine quietly gave up. */
    const material = (id: string, needle: string): boolean => {
      const el = document.getElementById(id)
      if (el === null) return true
      return family(needle).some((rule) => {
        try {
          return [...document.querySelectorAll(rule.selector)].includes(el)
        } catch {
          return true
        }
      })
    }

    // The guard itself, on the SHEET — so an edit that drops it from one recipe
    // member cannot slip through on the other two.
    for (const needle of ["[class*='popover']", "[class*='dropdown']"]) {
      const members = family(needle)
      expect(members.length, `${needle} lost a recipe member`).toBe(3)
      expect(
        members
          .filter((rule) => !rule.selector.includes(`:not(${needle} *)`))
          .map((rule) => rule.selector),
        `${needle} is matched as a descendant again — issue #46`,
      ).toEqual([])
    }

    // The reporter's shape: the root keeps the material, no box inside it does.
    fixture(
      '<div class="dsh-rewind-popover dsh-rewind-popover-below" id="root" role="dialog">' +
        '<div class="dsh-rewind-popover-title" id="title"></div>' +
        '<div class="dsh-rewind-popover-target" id="target"></div>' +
        '<button class="dsh-rewind-popover-option" id="option-a">' +
        '<span class="dsh-rewind-popover-option-label" id="label-a"></span>' +
        '<span class="dsh-rewind-popover-option-hint" id="hint-a"></span>' +
        '</button>' +
        '<button class="dsh-rewind-popover-option" id="option-b">' +
        '<span class="dsh-rewind-popover-option-label" id="label-b"></span>' +
        '<span class="dsh-rewind-popover-option-hint" id="hint-b"></span>' +
        '</button>' +
        '<div class="dsh-rewind-popover-impact" id="impact"></div>' +
        '<div class="dsh-rewind-popover-note" id="note"></div>' +
        '<div class="dsh-rewind-popover-actions" id="actions">' +
        '<button class="dsh-rewind-popover-primary" id="primary"></button>' +
        '<button class="dsh-rewind-popover-ghost" id="ghost"></button>' +
        '</div>' +
        '</div>' +
        '<div class="x-dropdown" id="dd"><span class="x-dropdown-item" id="dd-item"></span></div>',
    )
    // Control first (AGENTS.md: a control that cannot DIFFER proves nothing) —
    // the fixture must still be what the OLD bare substring would have painted.
    expect(document.querySelectorAll("[data-dsh-glass-compat] [class*='popover']").length).toBe(14)
    expect(document.querySelectorAll("[data-dsh-glass-compat] [class*='dropdown']").length).toBe(2)

    expect(material('root', "[class*='popover']"), 'the popover root lost its material').toBe(true)
    for (const id of [
      'title',
      'target',
      'option-a',
      'label-a',
      'hint-a',
      'option-b',
      'label-b',
      'hint-b',
      'impact',
      'note',
      'actions',
      'primary',
      'ghost',
    ]) {
      expect(material(id, "[class*='popover']"), `#${id} is framed again (issue #46)`).toBe(false)
    }
    expect(material('dd', "[class*='dropdown']"), 'the dropdown root lost its material').toBe(true)
    expect(material('dd-item', "[class*='dropdown']"), 'the dropdown row is framed again').toBe(false)

    // Per family, not cross-family: a popover panel inside a `*dropdown*` shell
    // keeps ITS material. This is where the reporter's formulation differs, and
    // a future "exclude both families at once" edit would silently flip it.
    fixture('<div class="x-dropdown"><div class="p-popover" id="inner-pop"></div></div>')
    expect(material('inner-pop', "[class*='popover']"), 'cross-family guard crept in').toBe(true)
    document.body.innerHTML = ''
  })

  it('paints the selected sidebar row with a fill that is not the page ground (PP)', () => {
    // The sheet recipe (`--dsh-glass-card*`) is the SAME colour as the ground
    // (both --dsw-alias-bg-base), so over the solid ground it composites to a
    // pixel-identical fill — measured on the live GUI: 0 visible delta. A
    // selected row declared with it reads as "no background", which is exactly
    // the weak-feedback bug PP is about.
    const selected = rules.find((rule) => rule.selector.includes("[role='treeitem'][aria-selected='true']"))
    expect(selected, 'the selected sidebar row lost its rule').toBeDefined()
    // Round 3 (①, 2026-10-13): it must ride the EXACT token the app's own
    // panel rows use for active (`hHd-Xa_panelRow.hHd-Xa_panelActive` in
    // dsh-client-ui-sidebar), so the session row and the 「插件」 row read as
    // one selected colour.
    expect(/background\s*:\s*var\(--dsw-alias-interactive-bg-hover\)/.test(selected?.decls ?? '')).toBe(true)
    expect(/background\s*:\s*var\(--dsh-glass-card/.test(selected?.decls ?? '')).toBe(false)
  })

  it('gates the entry animations on the layer, never on the mode (2026-10-01)', () => {
    // Reported: "switching mica/compat sometimes flashes". An animation whose
    // `animation-name` follows the MODE restarts whenever `data-dsh-glass-float`
    // goes back on — the computed name flips none → keyframes on every element
    // that is already on screen, so the page and the open settings dialog replay
    // their entry fade. Chromium, against the shipped sheet, 50ms after the
    // flip: dialog opacity 0.149, active phase 0.085. The gate must therefore be
    // `[data-dsh-glass]` (stable while the layer is on), and compat must keep
    // the stock look by zeroing the CLOCK (`animation-duration` via
    // `--dsh-glass-entry-scale`) — changing an animation property other than
    // `animation-name` does not restart it (measured: opacity stays 1.000).
    const entry = rules.filter((rule) =>
      /animation\s*:[^;]*(dsh-glass-in|dsh-glass-rise|dsh-glass-dialog-in)/.test(rule.decls),
    )
    expect(entry.length, 'the entry animations changed count — re-check the gate').toBe(3)
    for (const rule of entry) {
      expect(
        rule.selector,
        'a mode-gated entry animation restarts on every compat→mica flip',
      ).not.toContain('data-dsh-glass-float')
      expect(rule.selector).toContain('[data-dsh-glass]')
      expect(rule.decls, `${rule.selector} must scale its duration, not its name`).toContain(
        '--dsh-glass-entry-scale',
      )
    }

    // issue #24 (2026-10-15): the conversation roots must carry NO animation at
    // all. Upstream re-mounts the whole `[data-phase]` subtree (== the
    // `div.wSkVaW_root` conversation column, header card and composer card
    // included) on EVERY conversation switch — `main.conversation` is a
    // `session-maybe` slot keyed by the session-generation epoch
    // (`useMaybeIncarnation(binding)` in dsh-client-ui-renderer) — so a fresh
    // element is inserted per switch and any animation declared on it replays:
    // measured on the live GUI, `animationstart: dsh-glass-in` fired 39~63 ms
    // after the click and the column faded in from opacity 0 for 300 ms, i.e.
    // the reported glass "flicker". Stock declares no animation there, and the
    // phase roots are switch-driven, not entry-driven. Evidence:
    // docs/issue-24-switch-flicker.md.
    const phaseAnims = rules.filter(
      (rule) => /animation\s*:/.test(rule.decls) && rule.selector.includes('[data-phase'),
    )
    expect(
      phaseAnims.map((rule) => rule.selector),
      'the conversation roots must never animate — they are re-mounted per switch (issue #24)',
    ).toEqual([])

    // The clock itself: 1 in mica, 0 in compat (the compat rule wins on source
    // order at equal specificity, so it must come after).
    const scaleRule = (selector: string): string => {
      const rule = rules.find((candidate) => candidate.selector === selector)
      expect(rule, `missing ${selector}`).toBeDefined()
      return rule?.decls ?? ''
    }
    expect(scaleRule('[data-dsh-glass]')).toContain('--dsh-glass-entry-scale: 1')
    expect(scaleRule('[data-dsh-glass-compat]')).toContain('--dsh-glass-entry-scale: 0')
    expect(rules.findIndex((rule) => rule.selector === '[data-dsh-glass-compat]')).toBeGreaterThan(
      rules.findIndex((rule) => rule.selector === '[data-dsh-glass]'),
    )

    // Reduced motion keeps killing the same animations — on the NEW gate, or a
    // mode flip would silently re-arm them for reduced-motion users.
    const reduced = rules.filter((rule) => /(?:^|;)\s*animation\s*:\s*none/.test(rule.decls))
    expect(reduced.length).toBeGreaterThan(0)
    for (const rule of reduced) {
      expect(rule.selector, 'reduced motion still keys off the mode gate').not.toContain(
        'data-dsh-glass-float',
      )
    }
  })
})

describe('ground ambience (issue #25, revised by #26)', () => {
  // The ground used to be a single flat colour, so every glass pane read as
  // "the same colour as the page": the card fill is layer-1 @ α over bg-base —
  // ΔRGB ≤ 2/255 on the dark flavours at the default frost and EXACTLY 0 on
  // Latte (layer-1 === bg-base). Issue #25 added an ambient field the
  // translucent fills can TRANSMIT; reverting to a flat fill must fail loudly.
  // Evidence and the reasoning: docs/issue-25-ambient-ground.md.
  //
  // 2026-10-16 (issue #26): the two radial GLOWS became OPT-IN. They are pinned
  // to screen coordinates while the panes sit elsewhere, so every pane transmits
  // a DIFFERENT slice of them — measured on the live page, one sidebar card read
  // ΔRGB (12,15,21) between its own top and bottom with the glows on, and
  // ≤(4,4,5) across the window with the wash alone ("三块玻璃读出三种底色").
  // The WASH stays unconditional — it is the depth cue, horizontally uniform to
  // ≤2/255 — and the glows are gated on the 光斑 switch through
  // `--dsh-glass-glow`, whose shipped default is 0.
  const ground = rules.find(
    (rule) =>
      selectorList(rule.selector).includes('[data-dsh-glass] body') &&
      /(?:^|;)\s*background\s*:/.test(rule.decls),
  )

  it('keeps the wash unconditional and never a flat fill again', () => {
    expect(ground, 'the ground background rule disappeared').toBeDefined()
    expect(ground!.decls, 'the ground lost its same-family wash').toMatch(/linear-gradient/)
    // The wash's ambience weighting must live in the `background` rule itself,
    // USED directly — an intermediate custom property did NOT follow
    // `--dsh-glass-ambience` when the knob moved on the live GUI (probed
    // 2026-10-15). Keep it inline; and it must NOT read the glow switch: the
    // wash is what #26 keeps, the glows are what it gates.
    expect(ground!.decls, 'the wash must weight itself by the ambience scale').toMatch(
      /var\(--dsh-glass-wash-mix\)\s*\*\s*var\(--dsh-glass-ambience\)/,
    )
    const wash = /linear-gradient\(([^;]*)\)\s*;/.exec(ground!.decls)?.[1] ?? ''
    expect(
      wash,
      'the wash must stay independent of the glow switch — it IS the issue #26 default',
    ).not.toContain('--dsh-glass-glow')
  })

  it('gates both glows on the opt-in switch, keeping their hues on mapped tokens', () => {
    // The glows stay in the sheet (the switch must be able to restore the
    // 0.6.3-beta.0 look), but every glow alpha carries the glow knob AND the
    // ambience scale, inline in `background`.
    const radials = (ground!.decls.match(/radial-gradient\([^;]*?(?=,\s*(?:radial|linear)-gradient|$)/g) ?? [])
      .map((part) => part.trim())
    expect(radials.length, 'expected the two glow layers to remain in the sheet').toBe(2)
    expect(ground!.decls, 'glow 1 moved off the brand token').toContain(
      'var(--dsw-alias-brand-primary-new-colorprimary-new-color)',
    )
    expect(ground!.decls, 'glow 2 moved off the success token').toContain(
      'var(--dsw-alias-state-success-tertiary)',
    )
    for (const [index, radial] of radials.entries()) {
      expect(radial, `glow ${index + 1} ignores the glow switch`).toContain('var(--dsh-glass-glow')
      expect(radial, `glow ${index + 1} must fade with the ambience`).toContain('var(--dsh-glass-ambience)')
    }
  })

  it('scales both glows through the strength knob (issue #32)', () => {
    // Issue #32 turned the on/off switch into a knob pair: the SAME two
    // radials, multiplied by `--dsh-glass-glow-strength` (100% = the alphas
    // #25 shipped). Two things must hold, or "100% is the 0.6.3 look" stops
    // being true: the multiplier rides BOTH glows (a half-scaled pair reads as
    // a different composition), and it stays OUT of the wash (the wash is the
    // #26 default every pane transmits — scaling it would make the depth cue
    // depend on a glow setting).
    const radials = (ground!.decls.match(/radial-gradient\([^;]*?(?=,\s*(?:radial|linear)-gradient|$)/g) ?? [])
      .map((part) => part.trim())
    expect(radials.length, 'expected exactly the two glow layers').toBe(2)
    for (const [index, radial] of radials.entries()) {
      expect(radial, `glow ${index + 1} ignores the strength knob`).toContain(
        'var(--dsh-glass-glow-strength',
      )
    }
    const wash = /linear-gradient\(([^;]*)\)\s*;/.exec(ground!.decls)?.[1] ?? ''
    expect(
      wash,
      'the wash picked up the glow strength — it is the issue #26 default, not a glow',
    ).not.toContain('--dsh-glass-glow-strength')
  })

  it('spreads both glows through the size knob, never moving their seats (issue #32 follow-up)', () => {
    // The second half of issue #32: the reporter's complaint was that at high
    // strength the light PILES UP in one corner ("太集中"), so the fix is
    // geometry, not more alpha. Two invariants: the multiplier rides the RADIUS
    // of both ellipses (a scaled alpha would just re-create the complaint), and
    // the `at x y` seats stay LITERALS — "where the light is" is the axis issue
    // #26 got burned on and stays unexposed.
    const radials = (ground!.decls.match(/radial-gradient\([^;]*?(?=,\s*(?:radial|linear)-gradient|$)/g) ?? [])
      .map((part) => part.trim())
    expect(radials.length, 'expected exactly the two glow layers').toBe(2)
    const seats = ['at 18% 6%', 'at 86% 14%']
    for (const [index, radial] of radials.entries()) {
      const seat = seats[index]!
      expect(radial, `glow ${index + 1} lost its fixed seat`).toContain(seat)
      // Split on the seat (never on commas: `var(--x, 1)` carries its own).
      const [geometry, stops] = radial.split(seat)
      expect(geometry, `glow ${index + 1} ignores the size knob`).toContain('var(--dsh-glass-glow-size')
      // Size must not be smuggled into the colour stops either: alpha is the
      // strength knob's job, and mixing them makes "100% = the 0.6.3 look"
      // untrue.
      expect(stops, `glow ${index + 1} scales its alpha with the size knob`).not.toContain(
        '--dsh-glass-glow-size',
      )
    }
    const wash = /linear-gradient\(([^;]*)\)\s*;/.exec(ground!.decls)?.[1] ?? ''
    expect(wash, 'the wash picked up the glow size').not.toContain('--dsh-glass-glow-size')
  })

  it('ships the glow switch OFF — the reported look is wash-only', () => {
    // The default IS the fix: a user who changes nothing gets the wash-only
    // ground. Reading the same constant the layer writes into
    // `--dsh-glass-glow` keeps the two from drifting apart.
    expect(
      DEFAULT_GLASS.glow,
      'the glows came back on by default — that is exactly the issue #26 report',
    ).toBe(false)
  })

  it('keeps the brightness knob authoritative: ambience fades at the extremes', () => {
    // --dsh-glass-ground carries the brightness mix (the one stop the knob
    // moves) and --dsh-glass-ambience = 1 − white − black, purely in CSS:
    // exactly one fraction is non-zero (glass-layer.ts writes them), so a
    // maxed-out slider collapses back to the pure-white / pure-black ground.
    const groundVar = rules.find((rule) => /--dsh-glass-ground\s*:/.test(rule.decls))
    expect(groundVar, 'the ground base variable disappeared').toBeDefined()
    expect(groundVar!.decls).toContain('--dsh-glass-brightness-white')
    expect(groundVar!.decls).toContain('--dsh-glass-brightness-black')

    const ambience = rules.find((rule) => /--dsh-glass-ambience\s*:/.test(rule.decls))
    expect(ambience, 'the ambience scale variable disappeared').toBeDefined()
    expect(ambience!.decls, 'the ambience scale stopped deriving from the knob').toMatch(
      /calc\([^)]*--dsh-glass-brightness-white/,
    )
    expect(ambience!.decls).toContain('--dsh-glass-brightness-black')

    // The wash's ambience weighting must live in the `background` rule
    // itself, USED directly — an intermediate custom property did NOT follow
    // `--dsh-glass-ambience` when the knob moved on the live GUI (probed
    // 2026-10-15: the property kept its folded weight while the glows, used
    // directly in `background`, collapsed correctly). Keep it inline.
    expect(ground!.decls, 'the wash must weight itself by the ambience scale').toMatch(
      /var\(--dsh-glass-wash-mix\)\s*\*\s*var\(--dsh-glass-ambience\)/,
    )
  })

  it('defines the wash for both schemes (the Latte ladder collapses)', () => {
    // On Latte `layer-1 === bg-base`, so a wash tinted by a layer token is a
    // no-op there — the light end must tint white; the dark flavours tint
    // bg-layer-1 instead. Dropping either arm re-flattens one scheme.
    const light = rules.find(
      (rule) => rule.selector === '[data-dsh-glass] body' && /--dsh-glass-wash-tint\s*:/.test(rule.decls),
    )
    const dark = rules.find(
      (rule) =>
        rule.selector === '[data-dsh-glass] body[data-ds-dark-theme]' &&
        /--dsh-glass-wash-tint\s*:/.test(rule.decls),
    )
    expect(light, 'the light-scheme wash tint disappeared').toBeDefined()
    expect(dark, 'the dark-scheme wash tint disappeared').toBeDefined()
    expect(light!.decls, 'the light wash must tint white (layer tokens collapse)').toMatch(
      /--dsh-glass-wash-tint\s*:\s*#ffffff/,
    )
    expect(dark!.decls, 'the dark wash must tint bg-layer-1').toMatch(
      /--dsh-glass-wash-tint\s*:\s*var\(--dsw-alias-bg-layer-1\)/,
    )
    // Both arms must carry a mix weight (the background rule consumes it).
    expect(light!.decls).toMatch(/--dsh-glass-wash-mix\s*:\s*[\d.]+%/)
    expect(dark!.decls).toMatch(/--dsh-glass-wash-mix\s*:\s*[\d.]+%/)
  })
})

describe('menu seat + un-stroked highlights (issue #22)', () => {
  // Context (reporter's screenshots retained in `.debug/issue-22/`):
  //  - The model-parade picker flips the ARIA roles in 0.2.0
  //    (`dsh-client-ui-model-selection/lib/client.js`: `pane === "model" ?
  //    "group" : "menu"`), so the recipe written for `[role='menu']` landed on
  //    the INNER scrolling list — a second 1px frame inside the real card,
  //    with the last model's capsule flush against its bottom edge (the
  //    reporter's 「双层边框 + 贴底」).
  //  - The sidebar's right edge was the only edge with an accent override
  //    ("luminous right edge"); in Latte it read as a half-drawn box whose
  //    corners hooked around the rounded arcs.
  //  - The two 1px inset rings (selected conversation row, hovered menu cell)
  //    were the last strokes in the highlight vocabulary; the reporter asked
  //    for one un-stroked fill everywhere.
  const menuSeat = rules.filter((rule) =>
    rule.selector.includes("[data-menu-material='translucent']"),
  )

  it('seats the menu glass on MenuSurface\'s material plane, both modes', () => {
    const float = menuSeat.find(
      (rule) =>
        rule.selector.includes('data-dsh-glass-float') &&
        /--dsw-menu-surface-fill\s*:\s*var\(--dsh-glass-card-raised\)/.test(rule.decls) &&
        /--dsw-menu-backdrop-filter\s*:\s*blur\(var\(--dsh-glass-blur/.test(rule.decls),
    )
    expect(float?.selector, 'mica menus lost their plane seat (fill + blur)').toBeDefined()
    const compat = menuSeat.find(
      (rule) =>
        rule.selector.includes('data-dsh-glass-compat') &&
        /--dsw-menu-backdrop-filter\s*:\s*blur\(12px\)/.test(rule.decls),
    )
    expect(compat?.selector, 'compat menus lost their plane seat').toBeDefined()
    // The seat must paint nothing on the surface itself: a backdrop-filter
    // there would become the plane's backdrop root (the issue #19 shape) and
    // a fill there would sit UNDER the plane and become what the plane's
    // blur reads.
    for (const rule of menuSeat) {
      expect(blurOf(rule.decls), `${rule.selector} puts a filter on the surface`).toBeUndefined()
      expect(
        /(?:^|;)\s*background\s*:/.test(rule.decls),
        `${rule.selector} paints a fill on the surface`,
      ).toBe(false)
      // Round 3 ②a removed the stroke because it read as a solid frame in
      // LATTE; that verdict still holds for the light schemes. The 2026-10-19
      // frame-language audit ⑦ put the SOFT step back for DARK schemes only
      // (a popup over a dense transcript needs an edge to read), so the only
      // stroke this guard tolerates is that one, in the soft weight.
      if (/outline\s*:/.test(rule.decls)) {
        expect(
          rule.selector.includes('data-ds-dark-theme'),
          `${rule.selector} paints a stroke on the surface outside the dark branch`,
        ).toBe(true)
        expect(rule.decls, `${rule.selector} must use the soft rim step`).toMatch(
          /outline\s*:\s*1px solid var\(--dsh-glass-rim-soft\)/,
        )
      }
    }
  })

  it('never styles a bare [role=menu] — the model list wears that role since 0.2.0', () => {
    const menuRules = rules.filter((rule) => rule.selector.includes("[role='menu']"))
    expect(menuRules.length).toBeGreaterThan(0)
    for (const rule of menuRules) {
      for (const part of rule.selector.split(',').map((piece) => piece.trim())) {
        if (!part.includes("[role='menu']")) continue
        expect(part, 'must not style a MenuSurface surface through the ARIA role').toContain(
          ':not([data-menu-material])',
        )
        expect(part, "must not style anything inside a surface (the model picker's inner list)").toContain(
          ':not([data-menu-material] *)',
        )
      }
    }
  })

  it('keeps the sidebar border uniform — no accent right edge', () => {
    const sidebar = rules.filter((rule) => rule.selector.includes('sidebarCol'))
    expect(sidebar.length).toBeGreaterThan(0)
    expect(
      sidebar.filter((rule) => /border-right-color/.test(rule.decls)).map((rule) => rule.selector),
      'issue #22 c1: the accent right edge read as a half-drawn frame in Latte',
    ).toEqual([])
    // 2026-12-16: sidebar returned to the base rim, matching the top bar. The
    // dedicated border rule must stay uniform on all four sides (no accent
    // right edge) and outrank upstream's Windows-titlebar border-right: none.
    expect(
      sidebar.some((rule) => /border\s*:\s*1px solid var\(--dsh-glass-rim\)/.test(rule.decls)),
      'the sidebar lost its uniform base rim',
    ).toBe(true)
  })

  it('keeps highlights un-stroked: no 1px inset rings on rows or menu cells', () => {
    const selectedRow = rules.find((rule) =>
      rule.selector.includes("[role='treeitem'][aria-selected='true']"),
    )
    expect(selectedRow?.decls, 'the selected row grew a stroke back').not.toContain('inset')
    expect(selectedRow?.decls, 'the selected row grew its glow back (round 3 ①)').not.toContain('box-shadow')
    const hover = rules.find((rule) => rule.selector.includes("[role='menuitem']:hover"))
    expect(hover?.decls, 'the hover light grew a stroke back').not.toContain('inset')
  })

  it('styles the group heading, not the group sentinel (pill re-hook)', () => {
    // 0.2.0 prepends a 1×1 `span[data-menu-group-start]` (opacity: 0) to every
    // MenuGroup section, so the old `> :first-child` arm drew the pill on an
    // invisible span and the heading rendered as plain text.
    const pill = rules.find((rule) => rule.decls.includes('border-radius: 999px'))
    expect(pill?.selector, 'the provider-group pill lost its rule').toBeDefined()
    expect(pill!.selector, 'must target the heading hook').toContain('[data-menu-group-heading]')
    expect(pill!.selector, ':first-child hits the 0.2.0 sentinel span').not.toContain(':first-child')
    expect(pill!.decls, 'the provider pill grew a frame back (round 3 ③)').not.toMatch(/border\s*:\s*1px/)
    expect(pill!.decls, 'the pill lost its sticky-cover blur').toContain('backdrop-filter')
  })
})

describe('frame language: one rim ladder, one shadow language (2026-10-19 audit)', () => {
  // docs/frame-language-audit-2026-10-19.md. Four boxes were fixed in one
  // pass; each assertion below locks the DECISION, not the pixel, so a later
  // refactor that re-flattens the modal or re-inverts the rim hierarchy goes
  // red instead of shipping.
  const dialog = (mode: 'float' | 'compat') =>
    rules.find(
      (rule) =>
        rule.selector.includes(`data-dsh-glass-${mode}`) &&
        rule.selector.includes("[role='dialog'][aria-modal='true']") &&
        // issue #33 put the material on a `::before` plane; the surface rule is
        // the one WITHOUT the pseudo-element.
        !rule.selector.includes('::before'),
    )

  it('① gives the modal its drop shadow in BOTH modes — the top layer is not the flattest', () => {
    for (const mode of ['float', 'compat'] as const) {
      const rule = dialog(mode)
      expect(rule?.selector, `${mode} lost the modal surface rule`).toBeDefined()
      expect(rule!.decls, `${mode} modal has no drop shadow`).toMatch(
        /box-shadow\s*:[^;]*var\(--dsh-glass-drop\)/,
      )
      expect(rule!.decls, `${mode} modal lost the edge light`).toMatch(
        /box-shadow\s*:[^;]*var\(--dsh-glass-edge\)/,
      )
    }
  })

  it('③ puts the modal on the 20px step, leaving small dialogs at 14', () => {
    expect(dialog('float')!.decls, 'the modal is not on the 20px step').toMatch(
      /border-radius\s*:\s*20px/,
    )
    // The generic `[role='dialog']` step must survive for the small popups
    // (context meter) that share the role but are not full panels.
    const generic = rules.filter(
      (rule) =>
        rule.selector.includes("[role='dialog']") &&
        !rule.selector.includes('aria-modal') &&
        /border-radius\s*:\s*14px/.test(rule.decls),
    )
    expect(generic.length, 'small role=dialog popups lost their 14px step').toBeGreaterThan(0)
  })

  it('② never lets a control out-stroke the card it sits in', () => {
    // The seam is stamped on the new-session BUTTON inside the sidebar card.
    // Since 2026-12-16 the card carries the base rim (matching the top bar), so
    // the button staying on the soft step is strictly weaker than its container.
    // Raising the control back to base would recreate the inverted hierarchy
    // #26 measured (a bright button inside a softer card).
    const surface = rules.filter((rule) => rule.selector.includes('[data-dsh-glass-surface]'))
    expect(surface.length).toBeGreaterThan(0)
    const stroked = surface.filter((rule) => /border\s*:/.test(rule.decls))
    expect(stroked.length, 'the new-session seam paints no rim at all').toBeGreaterThan(0)
    for (const rule of stroked) {
      expect(rule.decls, `${rule.selector} out-strokes the sidebar card it sits in`).toMatch(
        /border\s*:\s*1px solid var\(--dsh-glass-rim-soft\)/,
      )
    }
  })

  it('⑦ strokes menus in the dark branch only, and with the soft step', () => {
    const darkRim = rules.find(
      (rule) =>
        rule.selector.includes("[data-menu-material='translucent']") &&
        rule.selector.includes('data-ds-dark-theme') &&
        /outline\s*:/.test(rule.decls),
    )
    expect(darkRim?.selector, 'dark menus lost their rim').toBeDefined()
    expect(darkRim!.decls).toMatch(/outline\s*:\s*1px solid var\(--dsh-glass-rim-soft\)/)
    // Negative offset = painted inside the box, so the fill's corners and the
    // host's geometry are untouched.
    expect(darkRim!.decls).toMatch(/outline-offset\s*:\s*-1px/)
  })

  it('⑤ sizes the top bar like the input card, not like the whole column', () => {
    // Upstream has TWO width rules (header = column − 32; card = reading column
    // + 32, where the reading column is a drag handle capped at column − 176).
    // The skin floats both, so the header now follows the card's cap.
    const header = rules.find(
      (rule) =>
        rule.selector.includes("[data-phase] header:not([class*='headerBlank'])") &&
        !rule.selector.includes('sidebar-collapsed'),
    )
    expect(header?.selector, 'the header card rule disappeared').toBeDefined()
    expect(header!.decls, 'the header stopped following the reading column').toMatch(
      /max-width\s*:\s*min\(/,
    )
    expect(header!.decls, 'the cap must track the drag handle').toContain('--dsh-chat-user-width')
    expect(header!.decls, 'the header must be centred, not left-aligned').toMatch(
      // The top inset rides the issue #31 gap knob; the horizontal centring is
      // still `auto`, and the gap's own fallback must stay 12px.
      /margin\s*:\s*var\(--dsh-glass-gap,\s*12px\) auto 0/,
    )
    // `margin-inline: auto` demotes a block box to fit-content, so `max-width`
    // alone never stretches it — the card shipped 266px wide against a 856px
    // composer card on the live shell (2026-10-21). The declaration below is
    // what turns the cap into an actual width.
    expect(header!.decls, 'the header lost its stretch (max-width is a cap, not a floor)').toMatch(
      /(?:^|[;{])\s*width\s*:\s*100%/,
    )
    // The collapsed rail needs a hard left inset and an indeterminate cap, so it
    // must keep the old full-width box.
    const rail = rules.find(
      (rule) => rule.selector.includes('sidebar-collapsed') && rule.selector.includes('header'),
    )
    expect(rail?.selector, 'the rail header rule disappeared').toBeDefined()
    expect(rail!.decls, 'the rail state lost its full-width fallback').toMatch(/max-width\s*:\s*none/)
    // …and it must UNDO the stretch: its margins are 28/16, so `width: 100%`
    // would overflow the column by exactly those 44px.
    expect(rail!.decls, 'the rail state would overflow by its own 44px of margins').toMatch(
      /(?:^|[;{])\s*width\s*:\s*auto/,
    )
  })

  it('⑤ keeps the trajectory panel on the same cap', () => {
    // Otherwise narrowing only the header trades one misalignment for another
    // as soon as the 轨迹 tab opens.
    const trajectory = rules.find((rule) => rule.selector.includes('[data-dsh-glass-trajectory]'))
    expect(trajectory?.selector, 'the trajectory panel lost its rule').toBeDefined()
    expect(trajectory!.decls).toContain('--dsh-chat-user-width')
    expect(trajectory!.decls).toMatch(/margin\s*:\s*8px auto var\(--dsh-glass-gap,\s*12px\)/)
  })

  it('⑤ keeps the header’s FOLLOW cap and the trajectory cap identical', () => {
    // The header and the trajectory panel cannot read one custom property (the
    // issue #25 invalidation note in glass.module.css), so the expression is
    // copied by hand. A copy that drifts is exactly the misalignment ⑤ set out
    // to remove — and it would only surface once the column is dragged or the
    // 轨迹 tab is opened, which no unit test renders. Pin the copy itself.
    //
    // 2026-12-13: the two caps are no longer textually equal, because the header
    // gained an OPTIONAL outer override (`--dsh-glass-header-width`, the
    // `custom` knob) that exists precisely to let the top bar be wider than the
    // transcript. The invariant is now: header = `min(var(override, FOLLOW),
    // clamp)` and trajectory = `min(FOLLOW, clamp)`, with the follow branch
    // byte-identical, and the override appearing on the header only (dragging
    // the trajectory panel along would rebuild the alignment the override is
    // meant to break).
    const header = rules.find(
      (rule) =>
        rule.selector.includes("[data-phase] header:not([class*='headerBlank'])") &&
        !rule.selector.includes('sidebar-collapsed'),
    )
    const trajectory = rules.find((rule) => rule.selector.includes('[data-dsh-glass-trajectory]'))
    const headerCap = declOf(header!.decls, 'max-width')
    expect(headerCap, 'the header lost its reading-column cap').toBeDefined()
    const trayCap = declOf(trajectory!.decls, 'max-width')
    expect(trayCap, 'the trajectory panel lost its reading-column cap').toBeDefined()

    /** Top-level argument list of a `fn(a, b)` value (nested commas ignored). */
    const fnArgs = (value: string): string[] => {
      const body = value.slice(value.indexOf('(') + 1, value.lastIndexOf(')'))
      const args: string[] = []
      let depth = 0
      let start = 0
      for (let index = 0; index < body.length; index += 1) {
        const char = body[index]
        if (char === '(') depth += 1
        else if (char === ')') depth -= 1
        else if (char === ',' && depth === 0) {
          args.push(normalize(body.slice(start, index)))
          start = index + 1
        }
      }
      args.push(normalize(body.slice(start)))
      return args
    }

    const [headerOverride, headerClamp] = fnArgs(headerCap!)
    const [follow, trayClamp] = fnArgs(trayCap!)
    expect(normalize(headerClamp!), 'the header lost its column clamp').toBe('calc(100% - 32px)')
    expect(normalize(trayClamp!), 'the trajectory lost its column clamp').toBe('calc(100% - 32px)')
    const overrideArgs = fnArgs(headerOverride!)
    expect(overrideArgs[0], 'the header override must be the outermost branch').toBe('--dsh-glass-header-width')
    expect(
      normalize(overrideArgs[1] ?? ''),
      'the header and the trajectory panel no longer share one follow cap',
    ).toBe(normalize(follow!))
    expect(follow, 'the follow branch must still track the host width').toContain('--dsh-glass-body-width')
    expect(trayCap, 'the trajectory panel must NOT follow the header override').not.toContain('--dsh-glass-header-width')
  })
})

describe('main input surface rim (issue #22 follow-up)', () => {
  // The composer card (hero and session views share the same rule — the fused
  // slab was removed 2026-10-13) sits FLAT on the solid page ground with a
  // fill all but identical to it, so the generic 18% rim measured as an
  // invisible boundary there (rim ≈ rgb(210,212,220) on the
  // rgb(239,241,245) Latte ground, ΔRGB ≤ 31 at 1x — reporter's config,
  // 2026-10-11 CDP evidence). It rides the dedicated `--dsh-glass-rim-strong`
  // step; every other rim consumer keeps the base token, whose 18% is right
  // wherever a drop shadow or a layer step does part of the separating.
  const lightVars = rules.find(
    (rule) => rule.selector === '[data-dsh-glass] body' && rule.decls.includes('--dsh-glass-rim:'),
  )
  const darkVars = rules.find((rule) => rule.selector === '[data-dsh-glass] body[data-ds-dark-theme]')

  const strongPct = (decls: string | undefined): number | undefined => {
    const value = decls === undefined ? undefined : /--dsh-glass-rim-strong\s*:\s*([^;]+)/.exec(decls)?.[1]
    return value === undefined ? undefined : Number(/(\d+)%/.exec(value)?.[1])
  }

  it('defines --dsh-glass-rim-strong in both scheme blocks, dark never below light', () => {
    const light = strongPct(lightVars?.decls)
    const dark = strongPct(darkVars?.decls)
    expect(light, 'the light block lost the strong rim').toBeDefined()
    expect(dark, 'the dark block lost the strong rim').toBeDefined()
    expect(dark!, 'the dark step must never sit below the light one (same alpha reads weaker on a dark ground)')
      .toBeGreaterThanOrEqual(light!)
  })

  it('confines the strong step to the composer card', () => {
    const consumers = rules.filter((rule) => rule.decls.includes('var(--dsh-glass-rim-strong)'))
    expect(
      consumers.map((rule) => rule.selector).sort(),
      'exactly the composer card rides the strong rim (hero and session share the rule)',
    ).toEqual(['[data-dsh-glass-float] [data-composer-card]'])
  })

  it('keeps every OTHER rim consumer on the base token (sidebar base, top bar base)', () => {
    // Spot checks the two surfaces the reporter's screenshot keys on: the
    // top-bar card and the sidebar column both carry the same bright rim.
    const topBar = rules.find(
      (rule) => rule.selector.includes('[data-phase] header') && /border\s*:\s*1px solid/.test(rule.decls),
    )
    expect(topBar?.decls, 'the top-bar card rim moved off the base token')
      .toContain('border: 1px solid var(--dsh-glass-rim)')
    // 2026-12-16（维护者反馈）: the sidebar returned from issue #26's soft step
    // to the top bar's base rim. The right edge had vanished on Windows because
    // upstream's [data-windows-titlebar] .sidebarCol { border-right: none }
    // outranks the ordinary two-attribute selector. The doubled class attribute
    // is load-bearing: dropping it lets that upstream rule erase only the right
    // edge again. (Changing rim-soft's value instead would also lift unrelated
    // controls and bubbles that deliberately stay softer.)
    const sidebar = rules.filter(
      (rule) => rule.selector.includes('sidebarCol') && /border\s*:\s*1px solid/.test(rule.decls),
    )
    expect(sidebar.length, 'the sidebar lost its rim').toBe(1)
    expect(sidebar[0]!.selector, 'the sidebar rim lost its specificity guard')
      .toContain("[data-dsh-glass-float] [class*='sidebarCol'][class*='sidebarCol']")
    expect(sidebar[0]!.decls, 'the sidebar rim is not the top bar base rim')
      .toContain('border: 1px solid var(--dsh-glass-rim)')
  })
})

describe('composer card on the LIGHT scheme (issue #45, 2026-12-01)', () => {
  // The report: "输入框上下方出现两条横向细线/浅带" on the live shell
  // (0.2.2-rc.5 + 0.7.6-beta.0, Latte, mica, default frost 20). Measured on a
  // throwaway DSH_HOME against the same host build, the card was:
  //   fill  rgb(235,236,240) vs ground rgb(233,235,239)  → ΔRGB ≤ 2 (invisible)
  //   rim   1px Δ≈47  (30% label-primary)
  //   under 10px below the card Δ≈17 darker (the 24px 80% halo)
  // Root cause: on Latte `--dsw-alias-bg-layer-1` === `--dsw-alias-bg-base`
  // (`palettes.ts` maps both to `--dsw-static-neutral-bluish-00`), so the fill
  // composites to the page ground at EVERY alpha — the frost knob cannot fix
  // it, because only the alpha moves while the colour stays the ground's.
  // What was left of the card was a rim and a shadow, i.e. two stray lines.
  //
  // The fix is light-scheme-only on purpose: the dark flavours carry a real
  // layer step (Mocha #181825 over #11111b, Δ+6 fill), so their sheet is a
  // plate and their 30% rim / 65-80% lift still frame it. Every guard below
  // exists because drifting either way is silent:
  //  - a tint back to the bare token → the light card returns to Δ+2;
  //  - a dark block that stops re-declaring the rim/lift → the dark card
  //    silently thins too.
  const body = (selector: string) => rules.find((rule) => rule.selector === selector)
  const lightBody = body('[data-dsh-glass] body')
  const darkBody = body('[data-dsh-glass] body[data-ds-dark-theme]')
  const pct = (decls: string | undefined, name: string): number | undefined => {
    const value = decls === undefined ? undefined : declOf(decls, name)
    return value === undefined ? undefined : Number(/(\d+)%/.exec(value)?.[1])
  }

  it('tints the light sheet toward the wash white before the frost alpha', () => {
    const tint = declOf(lightBody!.decls, '--dsh-glass-card-tint')
    expect(tint, 'the light scheme lost its sheet tint (issue #45 regression)').toBeDefined()
    // Mix target = the SAME #fff the light wash already uses (issue #25), so
    // this stays a material step, not a new palette colour.
    expect(tint!, 'the tint must mix toward the wash white').toContain('#ffffff')
    expect(tint!, 'the tint must start from the theme token, not a literal').toContain(
      'var(--dsw-alias-bg-layer-1)',
    )
    for (const token of ['--dsh-glass-card', '--dsh-glass-card-raised', '--dsh-glass-card-hover']) {
      expect(declOf(lightBody!.decls, token), `${token} stopped riding the tint`).toContain(
        'var(--dsh-glass-card-tint)',
      )
      // ... and the frost alpha still rides the token, not a baked number.
      expect(declOf(lightBody!.decls, token), `${token} lost the frost knob`).toContain(
        'var(--dsh-glass-frost',
      )
    }
  })

  it('never paints the tint itself — it carries no alpha', () => {
    // The tint is an opaque colour; as a `background` it would be a solid slab,
    // which is the opposite of the glass contract (#4 in AGENTS.md).
    const offenders = rules.filter(
      (rule) => /background[^;]*var\(--dsh-glass-card-tint\)/.test(rule.decls),
    )
    expect(offenders.map((rule) => rule.selector)).toEqual([])
  })

  it('pins the tint back on the dark flavours (their sheet is a real plate)', () => {
    expect(declOf(darkBody!.decls, '--dsh-glass-card-tint')).toBe('var(--dsw-alias-bg-layer-1)')
  })

  it('steps the light rim back to 20% while the dark step keeps 30%', () => {
    expect(pct(lightBody!.decls, '--dsh-glass-rim-strong'), 'the light rim is back on the heavy step').toBe(20)
    expect(pct(darkBody!.decls, '--dsh-glass-rim-strong'), 'the dark block stopped re-declaring its rim').toBe(30)
  })

  it('softens the light lift to 45/50 while the dark block keeps 65/80', () => {
    const alphas = (decls: string | undefined): string[] =>
      (declOf(decls ?? '', '--dsh-glass-input-shadow') ?? '').match(/\d+%/g) ?? []
    expect(alphas(lightBody!.decls), 'the light composer lift went back to the dark weights').toEqual([
      '45%',
      '50%',
    ])
    expect(alphas(darkBody!.decls), 'the dark block stopped re-declaring its lift').toEqual(['65%', '80%'])
  })
})

describe('backdrop-root hygiene: the trigger-palette host stays filter-free (issue #19)', () => {
  // Why this is a hard rule and not a taste call.
  //
  // DSH mounts the slash-command palette (`div[data-trigger-menu]`,
  // `dsh-client-ui-input-trigger`) into the `conversation.input.overlay` slot,
  // and `InputBar` renders that slot as the FIRST CHILD of `[data-composer-card]`
  // (`.overlayAnchor`, `height:0; position:absolute`) — verified in 0.1.7-alpha.2,
  // -rc.2 and 0.2.0-rc.2. The palette itself is `bottom: calc(100% + 4px)`, so it
  // hangs ENTIRELY ABOVE the card's box, over the transcript.
  //
  // A `backdrop-filter` on the card (mica) — or on `[data-dsh-glass-inputbar]`,
  // the wrapper around it (slab) — makes that element the palette's BACKDROP
  // ROOT. A backdrop root's descendants may only read their ancestor's own
  // paint; the page is not in it, and the palette's own region is outside the
  // card's box anyway, so the region reads EMPTY. The palette's
  // `backdrop-filter: var(--dsw-menu-backdrop-filter)` (`blur(40px)
  // saturate(150%)`, upstream ui-theme) then paints nothing while its 58%/45%
  // fill stays — the reporter's issue #19 (transcript legible straight through
  // the command menu).
  //
  // Measured in Chromium against this exact structure (`.debug/issue-19/`):
  //  - stripe stdev inside the palette, filtered ancestor vs not: 100.41 vs 7.04
  //    (the first value is byte-identical to the same crop with the palette's own
  //    blur removed — an identity read);
  //  - full-page A/B with the shipped sheet, reporter settings (mica, blur 2,
  //    frost 20, Latte): palette band 31.58 (before) → 0.00 (after), while the
  //    bare-transcript control stayed 76.32 and removing the palette's own blur
  //    put it back to 32.06.
  const HOSTS = ['[data-composer-card]', '[data-dsh-glass-inputbar]']

  it('never puts a backdrop-filter on a container that hosts a floating overlay', () => {
    const offenders = blurring.filter((rule) =>
      HOSTS.some((host) => rule.selector.includes(host) && !rule.selector.includes('::before')),
    )
    expect(
      offenders.map((rule) => rule.selector),
      'issue #19: this element hosts the trigger palette, so a blur on it is the palette\'s backdrop root — move the material to its ::before plane',
    ).toEqual([])
  })

  it('keeps the settings panel off the fixed-position containing block (issue #33)', () => {
    // DSH portals its settings shell as `[role=dialog][aria-modal=true]`
    // (800px, centred, overflow:hidden) and renders every `settings.section`
    // plugin inside it. Those plugins place their menus with `position:fixed` +
    // VIEWPORT coordinates, so a `backdrop-filter` on the panel re-anchors them
    // to the panel origin — measured in the live shell: a fixed probe at
    // left/top 0 landed at (240, 60) with the blur and at (0, 0) without it.
    const sel = "[role='dialog'][aria-modal='true']"
    const onSurface = blurring.filter(
      (rule) => rule.selector.includes(sel) && !rule.selector.includes('::before'),
    )
    expect(
      onSurface.map((rule) => rule.selector),
      'issue #33: a blur here makes the settings panel the containing block of every third-party fixed popover — move the material to its ::before plane',
    ).toEqual([])
    // …and the material must actually land on that plane, fill included (a
    // plane without a fill reads the panel's own background as its backdrop).
    const planes = rules.filter(
      (rule) =>
        rule.selector.includes(sel) &&
        rule.selector.includes('::before') &&
        blurOf(rule.decls) !== undefined,
    )
    expect(planes.map((rule) => rule.selector)).toHaveLength(2) // mica + compat
    for (const plane of planes) {
      expect(plane.decls, `${plane.selector} must own the fill`).toMatch(
        /(?:^|;)\s*background\s*:/,
      )
    }
    // The panel itself keeps its rim ladder: anchor it relative so the plane's
    // `inset: 0` resolves, and isolate so `z-index:-1` cannot escape behind the
    // mask (`isolation` is NOT a backdrop root — issue #19).
    const surface = rules.find(
      (rule) => rule.selector.includes("[data-dsh-glass-float]") &&
        rule.selector.includes(sel) && !rule.selector.includes('::before'),
    )
    expect(surface?.decls).toMatch(/(?:^|;)\s*isolation\s*:\s*isolate/)
    expect(surface?.decls).toMatch(/(?:^|;)\s*background\s*:\s*none/)
  })

  it('keeps the composer material on a ::before plane that owns the fill too', () => {
    // The plane must carry the FILL, not just the blur: anything the host paints
    // below the plane (a background, an inset shadow) becomes what the plane
    // reads. One active plane per mode (mica card, compat card) — the fused
    // slab was removed 2026-10-13, so the card's plane is the single composer
    // plane in both views (nothing left to erase).
    const planeRules = rules.filter(
      (rule) =>
        rule.selector.includes('::before') &&
        HOSTS.some((host) => rule.selector.includes(host)) &&
        // The dock strip (issue #29) is a SECOND plane under the same bar
        // root: it spans the dock row, not the card, and it is allowed to
        // blur there. Counted separately in the "composer dock backing" block.
        !rule.selector.includes("[class*='dock']") &&
        !rule.selector.includes('[data-composer-dock]'),
    )
    const active = planeRules.filter((rule) => {
      const blur = blurOf(rule.decls)
      return blur !== undefined && blur !== 'none'
    })
    const erased = planeRules.filter((rule) => /(?:^|;)\s*display\s*:\s*none/.test(rule.decls))
    expect(active.map((rule) => rule.selector)).toHaveLength(2)
    expect(erased.map((rule) => rule.selector)).toEqual([])
    for (const plane of active) {
      expect(
        /(?:^|;)\s*background\s*:/.test(plane.decls),
        `${plane.selector} must own the fill (a fill left on the host enters the plane's backdrop)`,
      ).toBe(true)
    }
    // …and the hosts themselves must not paint a fill either, for the same
    // reason. `none` / `transparent` are the required erasers of the host's own
    // `--dsw-specific-input-major`; anything opaque would hide the plane.
    for (const host of HOSTS) {
      const hostRules = rules.filter(
        (rule) => rule.selector.includes(host) && !rule.selector.includes('::before'),
      )
      for (const rule of hostRules) {
        const background = /(?:^|;)\s*background\s*:\s*([^;]+)/.exec(rule.decls)?.[1]?.trim()
        if (background === undefined) continue
        expect(
          background,
          `${rule.selector} paints a fill under its own material plane`,
        ).toMatch(/^(?:none|transparent)$/)
      }
    }
  })
})

describe('dialog seat guard: only the host modal panel is ours (issue #34)', () => {
  // DSH has exactly two [role=dialog][aria-modal=true] surfaces and they are not
  // shaped alike:
  //
  //  - the settings shell (dsh-client-ui-settings-general) and the primitives
  //    Modal portal <div role=presentation> <div class=mask> <div role=dialog
  //    aria-modal=true> — the panel is the SEAT's child: a ~800px card that wants
  //    our material;
  //  - the image lightbox (dsh-client-ui-attachment's composer thumbnail ->
  //    primitives' ImageLightbox) portals ONE div[role=dialog][aria-modal=true]
  //    straight into document.body, and that element's own position: fixed;
  //    inset: 0 IS the full-screen layer.
  //
  // A bare [role=dialog][aria-modal=true] matches both, and position: relative here
  // — (0,3,0), above the host's (0,1,0) ._backdrop_* — demoted the lightbox to an
  // in-flow block at the end of body. Every child inside it is absolutely
  // positioned, so it collapsed to 0 height: no image, no mask, and its
  // top: 20px; right: 20px close button floated outside the app frame (issue #34;
  // 0.6.6, both themes — 0.6.5 carried no position in this rule and was fine).
  const SEAT = "[role='presentation'] > [role='dialog'][aria-modal='true']"
  const ARIA_MODAL = "[role='dialog'][aria-modal='true']"

  it('scopes every aria-modal rule to the [role=presentation] seat', () => {
    const offenders = rules.filter(
      (rule) => rule.selector.includes(ARIA_MODAL) && !rule.selector.includes(SEAT),
    )
    expect(
      offenders.map((rule) => rule.selector),
      'issue #34: a body-level full-screen dialog matches this selector too — keep the seat guard so the host keeps its own position',
    ).toEqual([])
  })
})

describe('popup readability floor inside the settings seam (issue #33 follow-up)', () => {
  // The settings remap turns `--dsw-alias-bg-layer-3` into `30% + 30% * frost`
  // (42% at the default frost 20) — correct for a settings CARD, unreadable for
  // a POPUP, which covers dense unrelated rows. Measured on the live GUI with
  // dsh-plugin-tool-management's SourceSelect menu: `rgba(49,50,68,0.42)`, no
  // blur, the skills list running straight through it.
  const floor = rules.filter(
    (rule) =>
      rule.selector.includes('[data-dsh-glass-settings]') &&
      // popups only — the toolbar strip below also anchors on the ground, at a
      // lower (78%) floor because it is chrome, not a surface over text.
      (rule.selector.includes('dsm-select-menu') || rule.selector.includes("[role='menu']")) &&
      /var\(--dsh-glass-ground\)/.test(rule.decls),
  )

  it('anchors popup fills on the ground, not on the diluted alias', () => {
    expect(floor.map((rule) => rule.selector).join(' ')).toContain('dsm-select-menu')
    expect(floor.map((rule) => rule.selector).join(' ')).toContain("[role='menu']")
    for (const rule of floor) {
      const alpha = /var\(--dsh-glass-ground\)\s*(\d+)%/.exec(rule.decls)?.[1]
      expect(Number(alpha), `${rule.selector} must stay ≥85% opaque`).toBeGreaterThanOrEqual(85)
      // The popup covers moving content, so its blur IS paid for (unlike the
      // ground-only surfaces in the issue #13 block).
      expect(rule.decls, `${rule.selector} lost its blur`).toContain('backdrop-filter')
    }
  })

  it('does not reach popups outside the settings seam', () => {    // `.dsm-select-menu` is the plugin's own namespace; the settings scope is
    // what keeps this from repainting its page-mode menus too. A generic
    // `[role='listbox']` rule is NOT an option — upstream ClockPicker puts
    // that role on the dial's columns (`dsh-client-ui-schedule`).
    const offenders = rules.filter(
      (rule) => rule.selector.includes('dsm-select-menu') &&
        !rule.selector.includes('[data-dsh-glass-settings]'),
    )
    expect(offenders.map((rule) => rule.selector)).toEqual([])
  })
})

describe('settings toolbar strip (issue #33 follow-up)', () => {
  // dsh-plugin-tool-management's `.dsm-panel-head` is a STICKY bar
  // (`position: sticky; top: 0`) filled with `--dsw-alias-bg-layer-2`. In
  // stock that equals the panel's own opaque layer-2, so the bar is invisible
  // by design — hence its square corners. Under the glass remap the panel
  // dropped to ~25% while the bar kept 53%, so it read as a foreign slab with
  // 90° edges inside a 20px panel (reporter's screenshot).
  const bar = rules.filter((rule) => rule.selector.includes('.dsm-panel-head'))

  it('rides a ::before plane, never a filter on the bar itself', () => {
    // The bar hosts the plugin's scope dropdown, whose menu is
    // `position: fixed` — a filter here re-anchors it (the issue's main bug).
    const onSurface = blurring.filter(
      (rule) => rule.selector.includes('.dsm-panel-head') && !rule.selector.includes('::before'),
    )
    expect(onSurface.map((rule) => rule.selector)).toEqual([])
    const plane = bar.find((rule) => rule.selector.includes('::before'))
    expect(plane?.selector, 'the toolbar lost its material plane').toBeDefined()
    expect(plane!.decls).toContain('backdrop-filter')
    expect(plane!.decls, 'the plane must own the fill').toMatch(/background\s*:/)
  })

  it('keeps sticky: no position override, and it is rounded', () => {
    const surface = bar.find((rule) => !rule.selector.includes('::before'))
    expect(surface?.selector, 'the toolbar surface rule disappeared').toBeDefined()
    // `position: relative` (the usual plane anchor) would KILL the host's
    // sticky — sticky is already a positioned ancestor for the plane.
    expect(surface!.decls, 'a position declaration breaks the sticky bar').not.toMatch(
      /(?:^|;)\s*position\s*:/,
    )
    expect(surface!.decls, 'the toolbar is still square').toMatch(/border-radius\s*:\s*14px/)
    // Rim by outline: a border would move the host's box model (the plugin's
    // grid rows would shift by 2px).
    expect(surface!.decls).toMatch(/outline\s*:\s*1px solid var\(--dsh-glass-rim-soft\)/)
    expect(surface!.decls).toMatch(/outline-offset\s*:\s*-1px/)
    // The host's own layout is flush to its edges (invisible bar in stock), so
    // the card needs a gutter or the text hugs the rim.
    expect(surface!.decls, 'the toolbar content is flush to its rounded rim').toMatch(
      /padding\s*:\s*\d+px 12px \d+px/,
    )
  })
})

describe('dialog entry animation stays opacity-only (issue #33)', () => {
  // Same reason the page transitions are opacity-only: a running `transform`
  // makes the element the containing block of its `position: fixed`
  // descendants. The settings panel hosts every `settings.section` plugin, and
  // those place menus in VIEWPORT coordinates — a dropdown opened during the
  // 240ms entry window was measured 237px off (dx=237 against an expected 0).
  it('carries no transform in its keyframes', () => {
    // `rules` cannot see inside a nested `@keyframes` block, so read the raw
    // sheet for this one.
    const block = /@keyframes dsh-glass-dialog-in\s*\{([\s\S]*?)\n\}/.exec(
      CSS.replace(/\/\*[\s\S]*?\*\//g, ''),
    )
    expect(block, 'the dialog entry keyframes disappeared').not.toBeNull()
    expect(
      block![1],
      'a transform here re-anchors the settings panel\'s fixed popovers for 240ms',
    ).not.toMatch(/(?:^|[;\s])transform\s*:/)
  })
})

describe('the top-bar card selector stays off the page head (issue #21)', () => {
  // The app ships exactly two <header> elements, and only one of them is a card.
  //
  //  - `wSkVaW_header` — the conversation top bar, mounted inside `[data-phase]`
  //    (`hero` / `active` / `plain`). It is the surface the floating card recipe
  //    was written for: it floats over the scrolling transcript.
  //  - `X_2TxG_pageHead` — a PAGE head, e.g. the plugin page's 「添加插件」
  //    toolbar (dsh-client-ui-plugin-manager; dsh-client-ui-schedule ships the
  //    same shell under its own hash). Stock declares no border, no fill and
  //    `padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px))`, and its
  //    ancestors carry no `[data-phase]`.
  //
  // A bare `header` tag selector matched both. On the page head the 12px outer
  // margin + 10px padding + rim turned an invisible layout box into a card and
  // pulled the toolbar 11px from the card's top edge against 29px from its
  // bottom one (live GUI, mocha + mica, 1440x900@2x: card y 12..84, toolbar
  // y 23..55 — the reporter's issue #21). It also handed the page head the
  // collapsed-rail `margin-left: 28px` and discarded the Windows/macOS
  // `--dsh-frame-top-clearance`. `[data-phase]` is the seam: scoping to it
  // keeps the top bar's geometry byte-identical and gives the page head back
  // its stock box (measured: stripping `data-dsh-glass*` at runtime reproduces
  // the same numbers).
  const gated = rules.filter((rule) => rule.selector.includes('data-dsh-glass-float'))

  it('never selects a bare header tag under the float gate', () => {
    const offenders = gated.filter((rule) =>
      rule.selector
        .split(',')
        .map((part) => part.trim())
        .some((part) => /(?:^|\s)header(?![\w-])/.test(part) && !/\[data-phase/.test(part)),
    )
    expect(
      offenders.map((rule) => rule.selector),
      'issue #21: a bare `header` also matches the page head — scope it to [data-phase]',
    ).toEqual([])
  })

  it('still styles the conversation top bar as a card, collapse rule included', () => {
    const card = rules.find(
      (rule) =>
        /\[data-dsh-glass-float\][^,]*\[data-phase\][^,]*header/.test(rule.selector) &&
        /border\s*:\s*1px solid/.test(rule.decls),
    )
    expect(card, 'the conversation top bar lost its card recipe').toBeDefined()
    expect(blurOf(card!.decls), 'the top bar floats over the transcript — it keeps its blur')
      .toBe('blur(var(--dsh-glass-blur, 14px))')
    expect(
      rules.some(
        (rule) =>
          /\[data-dsh-glass-frame\]\[data-sidebar-collapsed\][^,]*\[data-phase\][^,]*header/.test(
            rule.selector,
          ) && /margin-left\s*:\s*calc\(var\(--dsh-glass-gap,\s*12px\) \+ 16px\)/.test(rule.decls),
      ),
      'the collapsed rail must still step the top bar right — and only the top bar',
    ).toBe(true)
  })

  // 2026-10-16: the reporter's new-session (hero) view showed an EMPTY glass
  // frame at the top of the conversation column. Upstream renders that top bar
  // as a blank layout box (`…_headerBlank` + `…_headerSessionless`: no border,
  // no min-height, no padding-top) and paints nothing — our card recipe turned
  // it into a 50px rimmed slab (live page, 0.2.0-rc.2 + mica: y 12, h 50,
  // `color(srgb .094 .094 .145 / .208)`, 1px rim, blur(5px)). Every rule in the
  // family must therefore read that same blank signal; the suffix is
  // CSS-module-stable and exists on both supported lines (0.1.7-rc.2 and
  // 0.2.0-rc.2 both emit `headerBlank`).
const BLANK_GUARD = ":not([class*='headerBlank'])"



  it('keeps the whole top-bar family off BLANK headers (issue: empty hero frame)', () => {
    const family = gated.filter((rule) =>
      rule.selector
        .split(',')
        .map((part) => part.trim())
        .some((part) => /\[data-phase\][^,]*\bheader(?![\w-])/.test(part)),
    )
    expect(
      family.length,
      'the top-bar family shrank below 3 rules — re-check this guard against the sheet',
    ).toBeGreaterThanOrEqual(3)
    const unguarded = family.filter((rule) => !rule.selector.includes(BLANK_GUARD))
    expect(
      unguarded.map((rule) => rule.selector),
      'a top-bar rule ignores the blank signal — the hero header would grow an empty card again',
    ).toEqual([])
  })

  it('guards the card recipe, its ::after decoration and the rail step (acceptance shape)', () => {
    for (const needle of [
      `${FLOAT_NOT_FLUSH} [data-phase] header:not([class*='headerBlank'])`,
      `${FLOAT_NOT_FLUSH} [data-phase] header:not([class*='headerBlank'])::after`,
      `${FLOAT_NOT_FLUSH} [data-dsh-glass-frame][data-sidebar-collapsed] [data-phase] header:not([class*='headerBlank'])`,
    ]) {
      expect(
        rules.find((rule) => rule.selector === needle),
        `missing guarded rule: ${needle}`,
      ).toBeDefined()
    }
    // And the blank header must come out of the sheet with the STOCK box: no
    // margin, no padding, no fill, no rim, no blur. Anything the family declares
    // for it would defeat the guard, so the guard has to be the last word.
    for (const rule of rules) {
      const parts = rule.selector.split(',').map((part) => part.trim())
      const unguardedPart = parts.find(
        (part) => /\[data-phase\][^,]*\bheader(?![\w-])/.test(part) && !part.includes('headerBlank'),
      )
      expect(unguardedPart, `unguarded top-bar selector part: ${rule.selector}`).toBeUndefined()
    }
  })

  it('compat never paints the top bar — the empty frame is a mica-only shape (D4)', () => {
    const offenders = rules.filter(
      (rule) =>
        rule.selector.includes('data-dsh-glass-compat') && /(?:^|[\s,])header(?![\w-])/.test(rule.selector),
    )
    expect(
      offenders.map((rule) => rule.selector),
      'compat keeps the stock layout — it must not grow a top-bar card either',
    ).toEqual([])
  })
})

describe("third-party surfaces: dsh-better-display's reasoning card (2026-10-16)", () => {
  // The 「思考」 panel belongs to the third-party `dsh-better-display` bundle
  // (`ReasoningCard`, hooks `data-reader-reasoning-card` / `-heading` /
  // `-scroll` / `-text`). Its stock material is the only OPAQUE plate in the
  // transcript — `background: var(--dsw-alias-bg-module-platform)` (Mocha
  // #313244, measured rgb(49,50,68) on the live page) + a white-12% hairline
  // (`--dsw-alias-border-l2`) + a 12px radius — while every surface our skin
  // owns is translucent glass with the themed rim. The seat therefore changes
  // ALPHA / RIM / RADIUS only and keeps the hue on the plugin's own token
  // (rule 4). These assertions are what a future edit must not undo:
  const seat = rules.filter((rule) => rule.selector.includes('data-reader-reasoning-card'))
  /** The plugin's own "short and collapsed → inline text, no plate" state. */
  const NO_CARD_STATE = ":not([data-overflow='false'][data-expanded='false'])"

  it('seats both modes on the plugin s own fill token — alpha only, never a hue swap', () => {
    const hits = seat.filter((rule) => /color-mix/.test(rule.decls))
    expect(hits.length, 'the reasoning card lost its glass seat').toBeGreaterThan(0)
    for (const rule of hits) {
      expect(rule.selector, 'mica must follow the layout switch').toContain('[data-dsh-glass-float]')
      expect(rule.selector, 'compat gets the same material (D4)').toContain('[data-dsh-glass-compat]')
      expect(
        rule.decls,
        'hue must come from the plugin own token (rule 4: the glass layer does not repaint colours)',
      ).toContain('var(--dsw-alias-bg-module-platform)')
      expect(rule.decls, 'alpha must follow the frost knob').toContain('var(--dsh-glass-frost')
      expect(rule.decls).toMatch(/border-color\s*:\s*var\(--dsh-glass-rim-soft\)/)
      expect(rule.decls, 'corner language: 14px surfaces').toMatch(/border-radius\s*:\s*14px/)
    }
  })

  it('never blurs it — its backdrop is the page ground (issue #13 budget)', () => {
    const blurred = seat.filter((rule) => blurOf(rule.decls) !== undefined)
    expect(
      blurred.map((rule) => rule.selector),
      'one card per reasoning step over the low-frequency ground: a blur is an identity read that still composites',
    ).toEqual([])
  })

  it('never repaints the plugin own no-card state', () => {
    // `data-overflow=false data-expanded=false` = the plugin degrades a short,
    // collapsed reasoning into inline text (its own sheet drops the fill, the
    // border and the radius there). Our seat has higher specificity, so without
    // the guard it would glue a plate back onto inline text.
    expect(seat.length).toBeGreaterThan(0)
    const unguarded = seat.filter((rule) => !rule.selector.includes(NO_CARD_STATE))
    expect(
      unguarded.map((rule) => rule.selector),
      'the seat must carry the no-card-state guard',
    ).toEqual([])
  })
})

describe('official artifact rows: the deliverables block (2026-10-16)', () => {
  // 「已编辑 N 个文件」+ the presented-file cards come from the OFFICIAL
  // `@deepseek-ai/dsh-client-ui-deliverables` bundle (0.2.0-rc.2). Its stock
  // material is an opaque three-step stack — card body
  // `--dsw-alias-bg-layer-1` (Mocha #181825), header / file-card fills
  // `--dsw-static-neutral-850` (Mocha #1e1e2e, Latte #e6e9ef), rows painting
  // nothing — while the mica sidebar is ONE 52% `--dsh-glass-card` sheet.
  // The seat re-anchors the plugin's OWN fill variables onto that exact sheet
  // (rule 4: alpha / rim / radius only, no invented hue) and flattens the inner
  // layers so header + body + rows read as one sheet. These assertions are what
  // a future edit must not undo.
  const cardFamily = (rule: { selector: string }): boolean => /data-changed-files|data-presented-file/.test(rule.selector)
  const seat = rules.filter(cardFamily)

  it('seats the changed-files and presented-file cards on the sidebar s own sheet', () => {
    expect(seat.length, 'the deliverables block lost its glass seat').toBeGreaterThan(0)
    // The seat itself (the rule that writes the fill variables) must name BOTH
    // card kinds: a tile-only rule carrying the attribute is not a seat.
    const anchors = seat.filter((rule) => /--(changes|deliverable)-fill/.test(rule.decls))
    expect(anchors.length, 'the fill variables must be re-anchored').toBeGreaterThan(0)
    const seated = anchors.map((rule) => rule.selector).join(' | ')
    for (const needle of ['data-changed-files', 'data-presented-file']) {
      expect(seated, `${needle} is no longer seated on the glass sheet`).toContain(needle)
    }
    for (const rule of anchors) {
      expect(rule.selector, 'mica only — compat keeps the stock sidebar').toContain('[data-dsh-glass-float]')
      expect(
        rule.selector,
        'compat would thin the transcript while leaving the sidebar stock — the opposite of the request',
      ).not.toContain('[data-dsh-glass-compat]')
      // The upstream dark-scheme override `body[data-ds-dark-theme] .…_card` is
      // (0,2,1); a bare `[attr] [attr]` seat is (0,2,0) and silently loses the
      // fill on the DARK flavours only. The `<html>` step is load-bearing — and
      // it MUST be `<html>`, never `<body>`: `GlassLayer.applySettings()` writes
      // the mode attributes with `document.documentElement.toggleAttribute(...)`,
      // so `body[data-dsh-glass-float]` can never match (0.6.3-beta.1 shipped
      // that anchor and the seat was dead on the real app; the fixture that
      // "verified" it parked the attribute on <body>).
      expect(
        rule.selector,
        'the seat must out-specify the plugin own dark-scheme override — anchored on <html>, where the mode attribute actually lives',
      ).toContain('html[data-dsh-glass-float]')
      expect(rule.decls, 'the fill must be the sidebar card token').toContain('var(--dsh-glass-card)')
      expect(
        rule.decls,
        'the stock neutral step must be gone (rule 4 keeps the hue on our own sheet)',
      ).not.toContain('--dsw-static-neutral-850')
    }
    for (const rule of anchors.filter((rule) => /border-color/.test(rule.decls))) {
      expect(rule.decls).toMatch(/border-color\s*:\s*var\(--dsh-glass-rim-soft\)/)
      expect(rule.decls, 'corner language: 14px surfaces').toMatch(/border-radius\s*:\s*14px/)
    }
  })

  it('flattens the inner opaque layers — header, rows and body are ONE sheet', () => {
    const faces = rules.filter(
      (rule) => /\[data-changed-files\]\s*$/.test(rule.selector) && /background\s*:\s*var\(--dsh-glass-card\)/.test(rule.decls),
    )
    expect(
      faces.length,
      'the card body must reach the sidebar token itself (otherwise the header sits on the darker stock layer)',
    ).toBe(1)
    const clears = rules.filter(
      (rule) => /data-changed-files/.test(rule.selector) && /background\s*:\s*transparent/.test(rule.decls),
    )
    expect(clears.length, 'the header / rows / list must stop painting their own layers').toBeGreaterThan(0)
    // Each layer needs its OWN entry in the selector list of a clearing rule —
    // a union check would pass while the header silently kept its opaque plate,
    // because the list and the row entries alone already name the needles. The
    // header entry must be the DIRECT-child form: the tile rule
    // (`> :first-child > :first-child`) also contains `:first-child` plus the
    // list selector, so it must not be able to stand in for it.
    const clearsBoth = clears.filter(
      (rule) =>
        /data-changed-files\]\s*>\s*:first-child(?!\s*>)/.test(rule.selector) &&
        /ul\s*>\s*li\s*>\s*:first-child/.test(rule.selector) &&
        /data-changed-files\]\s+ul/.test(rule.selector),
    )
    expect(
      clearsBoth.length,
      'the header, the file rows and the list must each be cleared to transparent in one rule',
    ).toBeGreaterThan(0)
    const dividers = rules.filter(
      (rule) => /data-changed-files\]\s+ul/.test(rule.selector) && /border-top/.test(rule.decls),
    )
    expect(dividers.length, 'the stock white-12% divider must become the themed hairline').toBeGreaterThan(0)
    for (const rule of dividers) {
      expect(rule.decls).toMatch(/border-top\s*:\s*0?\.5px\s+solid\s+var\(--dsh-glass-rim-soft\)/)
    }
    // The presented-file cards paint `background: var(--deliverable-fill)`
    // THEMSELVES, so re-anchoring the variable alone leaves the stock opaque
    // fill in place (an element's own declaration is not toppled by the
    // ancestor it reads the variable from). The fill must be written on the
    // element — caught on the live cascade, not by reading the CSS.
    const presentedFaces = rules.filter(
      (rule) =>
        /\[data-presented-file\]\s*$/.test(rule.selector) &&
        /background\s*:\s*var\(--dsh-glass-card\)/.test(rule.decls),
    )
    expect(
      presentedFaces.length,
      'the presented-file fill must be written on the element, not only on the variable',
    ).toBe(1)
  })

  it('keeps the tone tiles a step above the sheet (both card kinds)', () => {
    const tiles = seat.filter((rule) => /background\s*:\s*var\(--dsh-glass-card-raised\)/.test(rule.decls))
    expect(tiles.length, 'the 5% white tiles would read as holes on a translucent sheet').toBeGreaterThan(0)
    const sel = tiles.map((rule) => rule.selector).join(' | ')
    expect(sel).toMatch(/data-changed-files\]\s*>\s*:first-child\s*>\s*:first-child/)
    expect(sel).toMatch(/data-presented-file\]\s*>\s*:first-child/)
  })

  it('never blurs them — the transcript flow sits on the page ground (issue #13 budget)', () => {
    const blurred = seat.filter((rule) => blurOf(rule.decls) !== undefined)
    expect(
      blurred.map((rule) => rule.selector),
      'one card per changed-file set plus one per presented file: a blur is an identity read that still composites',
    ).toEqual([])
  })
})

describe('center column: the desktop shell s last opaque pane (2026-10-16)', () => {
  // The reporter's "还是有色差" screenshot, in the official Windows shell: the
  // sidebar side read rgb(19..21, 20..21, 31..33) while the transcript read a
  // flat rgb(17,17,27). Upstream `AppFrame.module.css` paints that column with
  // `--dsw-alias-bg-base` on the desktop shells only (`[data-windows-titlebar]
  // .…_centerCol` — plus the 16px content corner — and `[data-platform=darwin]
  // .…_centerCol`); the web shell's center column has no background, which is
  // why neither the local harness nor the CI boot check ever showed the pane.
  // With the frame, the sidebar column and the conversation root already
  // transparent, this column was the only surface left that could not transmit
  // the #26 wash. Releasing the fill is verified on the live layout in
  // `.debug/ui-adapt/pane-diff.mjs` (both panes rgb(21,21,32) at the top).
  const seat = rules.filter((rule) => rule.selector.includes("class*='centerCol'"))

  it('releases the fill on the frame s own center column, float only', () => {
    const hit = seat.find((rule) =>
      /background\s*:\s*transparent/.test(rule.decls),
    )
    expect(
      hit?.selector,
      'the desktop center column must not paint --dsw-alias-bg-base, or the transcript stays a flat crust plate',
    ).toBeDefined()
    expect(hit!.selector).toContain('[data-dsh-glass-float]')
    // Scoped to the frame's own child: a bare `[class*=centerCol]` could match
    // another package's column, and this rule must never reach the official
    // compat layout.
    expect(hit!.selector).toContain('[data-dsh-glass-frame]')
    expect(hit!.selector).toContain('>')
    expect(hit!.selector).not.toContain('[data-dsh-glass-compat]')
    expect(seat.filter((rule) => rule.selector.includes('compat'))).toEqual([])
  })

  it('never invents a fill colour or a blur there — the ground does the painting', () => {
    expect(
      seat.some((rule) => /background\s*:(?!\s*transparent)/.test(rule.decls)),
      'the point is to RELEASE the pane, not to re-tint it',
    ).toBe(false)
    expect(
      seat.some((rule) => blurOf(rule.decls) !== undefined),
      'the pane sits on the page ground (issue #13 budget)',
    ).toBe(false)
    // Geometry stays upstream's: the Windows content corner is declared there,
    // and re-stating a radius here would silently reshape the title bar area.
    expect(seat.some((rule) => /border-radius/.test(rule.decls))).toBe(false)
  })

  it('leaves the other three column releases in place (the fix is additive)', () => {
    const released = (needle: string): boolean =>
      rules.some(
        (rule) =>
          rule.selector.includes(needle) && /background\s*:\s*transparent/.test(rule.decls),
      )
    expect(released('[data-dsh-glass] [data-dsh-glass-frame]')).toBe(true)
    expect(released('[data-dsh-glass] [data-phase]')).toBe(true)
    expect(released('[data-dsh-glass-details]')).toBe(true)
  })
})

describe('compat keeps the host frame fill (issue #37, 2026-11-06)', () => {
  // The reporter saw a pale-blue wedge at the top-left of the content column in
  // compat mode. Two halves: upstream `[data-windows-titlebar] .frame` paints
  // `--dsw-specific-sidebar-fill` and `centerCol` cuts a 16px
  // `--dsh-windows-content-radius` corner into its own `--dsw-alias-bg-base`
  // plate; and the frame release above is not mode-gated, so in compat that
  // sliver showed the #25 wash + glow 1 instead of the sidebar colour. Mica is
  // blind to it (sidebar is a 12px-inset card, the corner sits inside).
  // The fix restores the host own token in exactly that state, so the corner
  // matches the sidebar column and the Windows caption — no new colour (rule
  // 4), no geometry change.
  const corner = rules.filter(
    (rule) =>
      rule.selector.includes('[data-dsh-glass-compat]') &&
      rule.selector.includes('[data-windows-titlebar]') &&
      rule.selector.includes('[data-dsh-glass-frame]'),
  )

  it('paints the frame with the host own sidebar token — not a colour of ours', () => {
    expect(corner.map((rule) => rule.selector), 'the compat content corner lost its fill').toHaveLength(1)
    expect(declOf(corner[0]!.decls, 'background')).toBe('var(--dsw-specific-sidebar-fill)')
  })

  it('never reaches mica, the web shell or macOS — both gates are load-bearing', () => {
    for (const rule of corner) {
      expect(
        rule.selector,
        'compat only: an opaque frame in mica would cover the whole page ground',
      ).not.toContain('[data-dsh-glass-float]')
      // Anchored on <html> with BOTH attributes, because upstream declares the
      // fill on `[data-windows-titlebar] .frame` (0,2,0) — the plugin tag must
      // not depend on landing last.
      expect(rule.selector).toContain('html[data-dsh-glass-compat][data-windows-titlebar]')
    }
    // The generic release survives: the web / macOS shells and mica still let
    // the ground through the frame.
    expect(
      rules
        .filter((rule) => rule.selector === '[data-dsh-glass] [data-dsh-glass-frame]')
        .some((rule) => /background\s*:\s*transparent/.test(rule.decls)),
    ).toBe(true)
  })

  it('fixes the colour, not the geometry (option A stays rejected)', () => {
    expect(
      rules.filter((rule) => rule.decls.includes('--dsh-windows-content-radius')).map((rule) => rule.selector),
      'zeroing the host content radius would make compat deviate from the stock layout it promises',
    ).toEqual([])
    expect(corner[0]!.decls, 'the corner is supposed to exist — it just has to read as the sidebar').not.toContain(
      'border-radius',
    )
  })
})

describe('native caption rides the mica sheet (option C, 2026-10-16)', () => {
  // The official desktop shell colours the Windows title bar from
  // `--dsw-specific-sidebar-fill`: `syncWindowsAppearance()` in the shell's
  // `lib/preload-app.cjs` appends a hidden span to <body> whose
  // `background-color` is that token and reads it through getComputedStyle plus
  // a 1x1 canvas into `rgba()` -> `setTitleBarOverlay`. In mica mode the
  // sidebar no longer IS that colour (the column's fill is released and the
  // 52%-frost sheet draws instead), so the caption kept reading mantle while
  // the card below read the sheet over the ground: a 3-4/255 band on the
  // top-left seam. The override re-points the token at the card's own colour —
  // no new hue, and only while float/mica is on.
  // Rules that WRITE the token (the mica override). A rule that merely READS it
  // through `var()` is not a caption override — the issue #37 compat frame fill
  // reads the same token on purpose, because compat keeps the official value.
  const caption = rules.filter(
    (rule) =>
      /(?:^|;)\s*--dsw-specific-sidebar-fill\s*:/.test(rule.decls) &&
      !rule.selector.includes('sidebarCol'),
  )

  it('is built from the card s own ingredients, over the wash s top stop', () => {
    const hit = caption.find((rule) => rule.selector.includes('[data-dsh-glass-float]'))
    expect(
      hit?.selector,
      'the desktop caption is back on the stock sidebar fill — the top-left seam returns',
    ).toBeDefined()
    expect(hit!.selector, 'the probe is a <body> child: the token must be overridden there').toContain('body')
    // The mode attribute lives on <html>, so only the ancestor form matches;
    // the `body[data-dsh-glass-…]` form was silently dead once (P0 entry).
    expect(hit!.selector).not.toMatch(/\bbody\[data-dsh-glass/)
    const decls = hit!.decls.replace(/\s+/g, ' ')
    expect(decls).toContain('--dsw-alias-bg-layer-1') // the sheet's own fill token
    expect(decls).toContain('var(--dsh-glass-frost') // ... at the frost knob's alpha
    expect(decls).toContain('--dsh-glass-wash-tint') // the wash's 0% stop = the
    expect(decls).toContain('--dsh-glass-wash-mix') //   ground right under the
    expect(decls).toContain('--dsh-glass-ambience') //   caption (brightness-aware)
    // The theme writes the whole palette INLINE on <body>, and only an
    // important author declaration outranks an inline one.
    expect(decls).toContain('!important')
    // NOT `var(--dsh-glass-card)`: that token carries alpha, and mixing a
    // translucent colour 50/50 is not compositing it over the ground.
    expect(decls, 'the caption must be an opaque composite, not a blend of a translucent fill').not.toContain(
      '--dsh-glass-card',
    )
  })

  it('never invents a colour and never leaves the alpha open', () => {
    for (const rule of caption) {
      expect(rule.decls, 'caption colour must stay token-derived (rules 1/4)').not.toMatch(/#[0-9a-f]{3,8}\b/i)
      expect(rule.decls, 'a translucent caption would reach setTitleBarOverlay as rgba(...,<1)').not.toContain(
        'transparent',
      )
    }
  })

  it('is float-only: compat keeps the official sidebar fill', () => {
    expect(caption.length).toBeGreaterThan(0)
    expect(caption.every((rule) => rule.selector.includes('[data-dsh-glass-float]'))).toBe(true)
    expect(caption.some((rule) => rule.selector.includes('compat'))).toBe(false)
  })
})

describe('official transcript surface: the turn-trigger notice (2026-10-16)', () => {
  // 「继续执行目标」 — upstream `TurnTriggerNodeView` in
  // `@deepseek-ai/dsh-client-ui-chat` (0.2.0-rc.2, the bundle inside the desktop
  // shell's app.asar). The section carries upstream's own `data-turn-trigger`
  // hook, and its stock material is a NEUTRAL plate: the official table defines
  // `--dsw-alias-turn-trigger-bg` as `--dsw-alias-interactive-bg-hover` on the
  // dark flavours, i.e. `rgba(255,255,255,.08)` / `.14` hovered, over a `.5px`
  // `border-l1` hairline at the 20px `--dsw-radius-xl`. Measured on the Mocha
  // ground (#11111b): #24242d at rest, #32323b hovered — the reporter's
  // screenshot reads exactly #32323b.
  const seat = rules.filter((rule) => rule.selector.includes('[data-turn-trigger]'))

  it('seats the notice on the sidebar sheet — mica only, at the card radius', () => {
    expect(seat.length, 'the turn-trigger notice lost its glass seat').toBeGreaterThan(0)
    const fill = seat.filter((rule) =>
      /background\s*:\s*var\(--dsh-glass-card\)/.test(rule.decls),
    )
    expect(
      fill.length,
      'the notice must take our own sheet token, not a hand-picked colour',
    ).toBeGreaterThan(0)
    for (const rule of fill) {
      expect(rule.selector, 'the fill rule must carry the mica gate').toContain(
        'html[data-dsh-glass-float]',
      )
      expect(
        rule.selector,
        'compat deliberately keeps the official transcript material',
      ).not.toContain('data-dsh-glass-compat')
    }
    expect(
      seat.some((rule) => /border-color\s*:\s*var\(--dsh-glass-rim-soft\)/.test(rule.decls)),
      'the stock 6% neutral hairline must become the themed rim',
    ).toBe(true)
    expect(
      seat.some((rule) => /border-radius\s*:\s*14px/.test(rule.decls)),
      'corner language: 14px surfaces',
    ).toBe(true)
  })

  it('never blurs it and never invents a hue', () => {
    for (const rule of seat) {
      expect(
        blurOf(rule.decls),
        'a block in the transcript flow sits over the page ground (issue #13 budget)',
      ).toBeUndefined()
      expect(
        rule.decls,
        'no literal colour: the frost knob must keep driving the card',
      ).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    }
  })

  it('keeps the hover step on our own raised token', () => {
    const hover = seat.filter((rule) => rule.selector.includes(':hover'))
    expect(
      hover.length,
      "our (0,2,1) seat out-specifies upstream's .oE-XyW_root:hover (0,2,0) — it must be re-stated or the hover step freezes",
    ).toBeGreaterThan(0)
    expect(hover.some((rule) => /var\(--dsh-glass-card-hover\)/.test(rule.decls))).toBe(true)
  })

  it('never anchors the mode attributes on <body> — they live on <html>', () => {
    // GlassLayer.applySettings() writes data-dsh-glass / -float / -compat with
    // `document.documentElement.toggleAttribute(...)` (and data-ds-dark-theme is
    // the only one that lives on <body>). A `body[data-dsh-glass-*]` step can
    // therefore NEVER match: 0.6.3-beta.1 shipped the deliverables seat that way
    // and it was dead on the real app, while the acceptance fixture (attribute
    // parked on <body>, `.debug/ui-adapt/artifacts-page.mjs`) stayed green.
    // Real-Chromium proof of both placements: `.debug/ui-adapt/notice-lab.mjs`,
    // variants 3 (html, seat applies) vs 4 (html, `body[…]` seat, no effect).
    // Comments are stripped first: the sheet's own prose cites the dead anchor.
    const withoutComments = CSS.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(withoutComments).not.toMatch(/body\[data-dsh-glass-(float|compat)\]/)
    expect(
      rules.filter((rule) => /body\[data-dsh-glass-(float|compat)\]/.test(rule.selector)),
      'the mode attributes live on <html>, so a body-anchored rule is dead CSS',
    ).toEqual([])
  })
})

describe('stylesheet integrity (2026-10-16)', () => {
  // The sheet ships as TEXT (`glass-css.gen.ts`) and is mounted as a <style>
  // tag, so the BROWSER is the first parser that sees it — and a syntax error
  // there is not local: the CSS parser recovers by dropping everything from the
  // error point on. That happened once, on 2026-10-16: a new rule's block
  // comment contained a nested `/* … */` marker, the comment ended early, and
  // the top-bar family silently disappeared at runtime — while the build, the
  // type checker and every existing glass test stayed green.
  it('parses cleanly with the same parser the build uses', async () => {
    const { transform } = await import('lightningcss')
    expect(() =>
      transform({ filename: 'glass.module.css', code: Buffer.from(CSS), minify: true }),
    ).not.toThrow()
  })

  it('never nests a comment marker inside a comment', () => {
    const offenders: number[] = []
    let i = 0
    while ((i = CSS.indexOf('/*', i)) !== -1) {
      const end = CSS.indexOf('*/', i + 2)
      if (end === -1) {
        offenders.push(CSS.slice(0, i).split('\n').length)
        break
      }
      if (CSS.slice(i + 2, end).includes('/*')) offenders.push(CSS.slice(0, i).split('\n').length)
      i = end + 2
    }
    expect(
      offenders,
      'a nested /* inside a block comment ends it early — every rule after it is dropped at runtime',
    ).toEqual([])
  })
})
describe('composer dock backing: the stats row gets a frosted strip (issue #28 → #29)', () => {
  // The seat rule above this block drops stock's whole backing on purpose
  // (`linear-gradient(0 → --dsw-alias-bg-base 36px)`): an opaque slab behind
  // the CARD would kill its frost, which is the reason the skin exists. But the
  // dock row (model / stats / context meter) renders BELOW the card inside the
  // same sticky-or-absolute seat at z-index 7, so with no paint at all the
  // scrolling transcript read straight through it — the reporter's issue #28.
  // #28 painted the strip at α1 and skipped the blur; #29 is the follow-up
  // ("a solid block welded under the composer"): same ground colour, α70~84%,
  // blur from the shared knob, and a mask ramp over the top edge.
  it('keeps the seat itself paint-free (no slab behind the card)', () => {
    const seat = rules.filter((rule) => rule.selector.includes("[class*='composerSeat']"))
    expect(seat.length, 'the composer seat rule vanished').toBeGreaterThan(0)
    for (const rule of seat) {
      expect(blurOf(rule.decls), 'issue #19: the seat hosts the trigger palette').toBeUndefined()
      const background = /(?:^|;)\s*background\s*:\s*([^;]+)/.exec(rule.decls)?.[1]?.trim()
      if (background !== undefined) {
        expect(background, rule.selector + ' must stay unpainted').toBe('none')
      }
    }
  })

  it('frosts the dock strip: ground colour, alpha floor, blur, mask ramp, full-bleed', () => {
    const band = rules.find(
      (rule) =>
        rule.selector.includes("[class*='dock']::before") ||
        rule.selector.includes('[data-composer-dock]::before'),
    )
    expect(band, 'issue #28: the dock lost its backing and nothing replaced it').toBeDefined()
    expect(band!.selector).toContain('[data-dsh-glass-inputbar]')
    expect(band!.selector, 'the band must not ride the card').not.toContain('[data-composer-card]')
    expect(band!.decls).toMatch(/position\s*:\s*absolute/)
    expect(band!.decls, "behind the row's own content").toMatch(/z-index\s*:\s*-1/)
    expect(band!.decls).toMatch(/pointer-events\s*:\s*none/)
    expect(
      band!.decls,
      'the fill stays the page ground: any lighter sheet would draw a rectangle across the gutters',
    ).toContain('var(--dsh-glass-ground)')
    expect(band!.decls, 'the fill must be TRANSLUCENT, or the blur shows nothing (#29)').toMatch(
      /color-mix\([\s\S]*transparent/,
    )
    expect(
      band!.decls,
      'issue #29: 70% is the floor — the shipped clear preset runs blur 0 and #28 comes back below it',
    ).toMatch(/calc\(70% \+ 10% \* var\(--dsh-glass-frost/)
    expect(band!.decls, 'issue #29: the strip follows the blur knob like every other pane').toMatch(
      /backdrop-filter\s*:\s*blur\(var\(--dsh-glass-blur/,
    )
    expect(
      band!.decls,
      'issue #29: a mask ramp, not a hard cut — it fades the blur output too',
    ).toMatch(/mask-image\s*:\s*linear-gradient/)
    expect(band!.decls, "bleeds past the bar root's side padding").toMatch(
      /left\s*:\s*calc\(-1 \* var\(--dsh-composer-side-clearance/,
    )
  })

  it('never puts the blur on the dock element itself (issue #19 hygiene)', () => {
    const host = rules.find(
      (rule) =>
        (rule.selector.includes("[class*='dock']") ||
          rule.selector.includes('[data-composer-dock]')) &&
        !rule.selector.includes('::before'),
    )
    expect(host, 'the dock host rule vanished').toBeDefined()
    expect(
      blurOf(host!.decls),
      'a menu mounted inside the dock would lose its backdrop to this root — the material stays on ::before',
    ).toBeUndefined()
  })
})

describe('settings ground sample (2026-10-19)', () => {
  // The glass row carries two knobs that move the PAGE ground: background
  // brightness and the glow switch. Neither had a visible target inside the
  // settings page — the panel's own fill is the bluish ladder under
  // `[data-dsh-glass-settings]`, so the ground only leaks around its edges and
  // both knobs could only be judged after closing the dialog.
  //
  // The fix is a sample strip that shares the body's ground rule through a
  // selector LIST (one declaration, two consumers). Copying the recipe instead
  // would duplicate the issue #25 trap (the ambience weights must stay inline in
  // `background`), and the two copies would drift apart silently. These
  // assertions pin the sharing, so a future "cleanup" that splits the rule into
  // two declarations fails here.
  const groundRule = rules.find(
    (rule) =>
      selectorList(rule.selector).includes('[data-dsh-glass] body') &&
      /(?:^|;)\s*background\s*:/.test(rule.decls),
  )

  it('paints the sample from the body ground rule itself, not a copy', () => {
    expect(groundRule, 'the ground background rule disappeared').toBeDefined()
    expect(
      selectorList(groundRule!.selector),
      'the strip must ride the SAME declaration as the page — splitting it lets the two drift',
    ).toContain('[data-dsh-glass] [data-dsh-glass-ground-sample]')
    expect(
      rules.filter(
        (rule) =>
          selectorList(rule.selector).includes('[data-dsh-glass] [data-dsh-glass-ground-sample]') &&
          /(?:^|;)\s*background\s*:/.test(rule.decls),
      ),
      'the strip must not get a second background declaration',
    ).toHaveLength(1)
  })

  it('keeps the strip blur-free: it IS the ground', () => {
    const sample = rules.filter((rule) => rule.selector.includes('ground-sample'))
    expect(sample.length, 'the strip lost its CSS hook').toBeGreaterThan(0)
    for (const rule of sample) {
      expect(blurOf(rule.decls), `${rule.selector} must not blur the ground it is made of`).toBeUndefined()
    }
  })
})

describe('floating-card gap (issue #31)', () => {
  // One knob, six consumers, zero literals left behind. The reporter asked for
  // "the whitespace between the floating cards and the window edge" — that is
  // six different declarations in the mica layout, and a knob wired into five
  // of them would look broken in exactly the place the user is staring at
  // while dragging. The default (12) IS the pre-#31 geometry, so the shipped
  // look must stay reachable without touching the sheet.
  const ruleFor = (selector: string) => rules.find((rule) => rule.selector === selector)

  const consumers: readonly { selector: string; property: string }[] = [
    { selector: "[data-dsh-glass-float] [class*='sidebarCol']", property: 'margin' },
    { selector: "[data-dsh-glass-float] [data-dsh-glass-frame][data-sidebar-collapsed] [class*='sidebarCol']", property: 'margin' },
    { selector: `${FLOAT_NOT_FLUSH} [data-phase] header:not([class*='headerBlank'])`, property: 'margin' },
    {
      selector: `${FLOAT_NOT_FLUSH} [data-dsh-glass-frame][data-sidebar-collapsed] [data-phase] header:not([class*='headerBlank'])`,
      property: 'margin-left',
    },
    { selector: '[data-dsh-glass-float] [data-dsh-glass-trajectory]', property: 'margin' },
    {
      selector: "[data-dsh-glass-float] [data-dsh-glass-inputbar]:not([class*='hero']):not(:has([data-dsh-glass-stats]))",
      property: 'padding-bottom',
    },
  ]

  it('drives every mica card inset from --dsh-glass-gap', () => {
    for (const consumer of consumers) {
      const rule = ruleFor(consumer.selector)
      expect(rule, `${consumer.selector} disappeared`).toBeDefined()
      expect(
        declOf(rule!.decls, consumer.property),
        `${consumer.selector} still hardcodes its inset — the gap slider would move only part of the chrome`,
      ).toContain('var(--dsh-glass-gap')
    }
  })

  it('ships 12px, i.e. the 0.6.x geometry', () => {
    expect(DEFAULT_GLASS.gap, 'the shipped default moved — that silently restyles every untouched profile').toBe(12)
  })

  it('caps the collapsed rail\u2019s intrusion so it cannot land on the transcript', () => {
    // The rail's right edge lands exactly `gap` px past the sidebar column and
    // the transcript card's own gutter is 16px, so an uncapped negative margin
    // overlaps scrolling text from 17px up. `min(..., 16px)` is the fix; a bare
    // `calc(-1 * var(--dsh-glass-gap))` is the regression.
    const rail = ruleFor("[data-dsh-glass-float] [data-dsh-glass-frame][data-sidebar-collapsed] [class*='sidebarCol']")
    expect(declOf(rail!.decls, 'margin')).toContain('min(var(--dsh-glass-gap, 12px), 16px)')
  })

  it('keeps the trajectory height in step with the knob (or the card overflows)', () => {
    const trajectory = ruleFor('[data-dsh-glass-float] [data-dsh-glass-trajectory]')
    expect(declOf(trajectory!.decls, 'height')).toContain('var(--dsh-glass-gap')
  })

  it('leaves the reading-column gutter and the header/body offset as literals', () => {
    // Two numbers that must NOT ride the knob: `calc(100% - 32px)` is the
    // reading column's padding (content width, which the reporter asked to keep)
    // and `padding-top: 107px` is the transcript's clearance under the floating
    // header (95px of card + 12px of air), not a card inset.
    const header = ruleFor(`${FLOAT_NOT_FLUSH} [data-phase] header:not([class*='headerBlank'])`)
    expect(declOf(header!.decls, 'max-width')).toContain('calc(100% - 32px)')
    const scroll = ruleFor(`${FLOAT_NOT_FLUSH} [data-phase='active'] [data-conversation-scroll]`)
    expect(declOf(scroll!.decls, 'padding-top')).toBe('107px')
  })

  it('never reads the knob from a compat rule (compat keeps the stock layout)', () => {
    const offenders = rules
      .filter((rule) => rule.selector.includes('[data-dsh-glass-compat]') && rule.decls.includes('--dsh-glass-gap'))
      .map((rule) => rule.selector)
    expect(offenders, 'compat mode must stay byte-identical to stock layout').toEqual([])
  })
})

describe('native seats are never glass-filled (issue #39)', () => {
  // Issue #39: `[class*='bubble']` inside the transcript also matched the
  // host's TOOLTIP (`_bubble_44yfq_1`), because a tooltip attached to a
  // transcript button renders inline instead of portalling to <body>. The rule
  // replaced `--dsw-alias-tooltip-bg` with a light glass tint while the label
  // stayed `--dsw-static-neutral-bluish-00` → 1.0:1 on Latte (white on white).
  // The #17 block above could not catch it: its assertion greps for the
  // LITERAL `[role='tooltip']`, so a substring selector walks straight past.
  //
  // This block matches rules against synthetic seats built from the hashes /
  // hooks measured on the live GUI (0.2.2-rc.1) instead of grepping text, so a
  // future substring rule has to face the same gate.
  const seats = () => {
    document.documentElement.setAttribute('data-dsh-glass', '')
    document.documentElement.setAttribute('data-dsh-glass-float', '')
    document.body.innerHTML = `
      <div data-conversation-scroll>
        <span class="_bubble_44yfq_1" role="tooltip">复制</span>
        <div class="_bubble_1sgyj_1" data-message-bubble data-text-interaction-source><span>user bubble</span></div>
        <div class="BfLV8a_bubbleWidth"><div class="_bubble_1sgyj_1 BfLV8a_bubble">reply</div></div>
      </div>`
    return {
      tooltip: document.querySelector("[role='tooltip']")!,
      wrapper: document.querySelector('.BfLV8a_bubbleWidth')!,
      bubble: document.querySelector('[data-message-bubble]')!,
      reply: document.querySelector('.BfLV8a_bubble') as HTMLElement,
    }
  }
  const matches = (el: Element, selector: string): boolean => {
    // Pseudo-elements / pseudo-classes jsdom cannot evaluate simply never match.
    try {
      return el.matches(selector)
    } catch {
      return false
    }
  }
  const filling = rules.filter((rule) => declOf(rule.decls, 'background') !== undefined)

  it('no rule that paints a fill targets the tooltip or the width wrapper', () => {
    const s = seats()
    const offenders = filling.filter((rule) =>
      selectorList(rule.selector).some((sel) => matches(s.tooltip, sel) || matches(s.wrapper, sel)),
    )
    expect(
      offenders.map((rule) => rule.selector),
      'a glass rule paints a native seat (issue #39)',
    ).toEqual([])
  })

  it('leaves the tooltip seat entirely alone (no fill, no radius)', () => {
    // Issue #39 follow-up: the seat is not ours at all, so the guard is about
    // the whole rule set, not just `background`. `:not([role='tooltip'])` is
    // stripped first — that guard EXISTS to exclude the seat, it is not a hit.
    const bare = (sel: string) => sel.replace(/:not\([^)]*\)/g, '')
    const offenders = rules.filter((rule) =>
      selectorList(rule.selector).some((sel) => bare(sel).includes("[role='tooltip']")),
    )
    expect(
      offenders.map((rule) => rule.selector),
      'a glass rule restyles the native tooltip',
    ).toEqual([])
  })

  it('still frosts both real bubbles, and the fill is the theme-token mix', () => {
    const s = seats()
    const rule = filling.find((candidate) => matches(s.bubble, candidate.selector))
    expect(rule, 'the user message bubble lost its glass fill').toBeDefined()
    expect(selectorList(rule!.selector).some((sel) => matches(s.reply, sel)), 'the question-reply bubble lost its fill').toBe(
      true,
    )
    expect(rule!.decls).toContain('--dsw-alias-bg-layer-1')
    expect(rule!.decls).toContain('--dsh-glass-frost')
  })
})

describe('focus ring rides the visible field, not the bare input (2026-11-08)', () => {
  // Measured on 0.2.2-rc.1: the host's search fields are a rounded, bordered
  // WRAPPER with a bare transparent <input> inside (model pane: 249x26 r=8
  // wrapper, 235x16 r=0 input; sidebar: 207x32 r=12 wrapper, 151x20 r=0 input).
  // Ringing the input drew a square blue box inside the rounded field and it
  // appeared on mouse clicks too (text inputs always match :focus-visible).
  // The ring must survive — the host gives those inputs none — so it moves one
  // level up, to that wrapper.
  const ring = (decls: string) => /outline\s*:\s*2px solid color-mix\(in srgb, var\(--dsw-alias-brand-primary-new-colorprimary-new-color\) 85%/.test(decls)

  it('keeps the ring off the bare text field and puts it on the field wrapper', () => {
    const suppress = rules.find((rule) => /:is\(input, textarea\):focus-visible/.test(rule.selector) && !rule.selector.includes(':has('))
    expect(suppress, 'a ring still lands on the <input> itself').toBeDefined()
    expect(declOf(suppress!.decls, 'outline'), 'the bare field must clear the ring').toBe('none')

    const wrapper = rules.find((rule) => rule.selector.includes(':has(> :is(input, textarea):focus-visible)'))
    expect(wrapper, 'the field wrapper lost its ring').toBeDefined()
    expect(wrapper!.selector, 'the wrapper ring must stay on the DIRECT parent — a deep container must not inherit it').toContain(
      '*:has(>',
    )
    expect(ring(wrapper!.decls), 'the wrapper ring lost the shared brand recipe').toBe(true)
  })

  it('still rings the controls the host leaves unstyled (buttons, rows)', () => {
    const general = rules.filter((rule) => rule.selector.startsWith('[data-dsh-glass] :focus-visible'))
    expect(general.length, 'the general focus ring disappeared').toBe(1)
    expect(general[0].selector, 'inputs/textareas must be excluded explicitly').toContain(':not(input):not(textarea)')
    expect(ring(general[0].decls)).toBe(true)
  })

  it('leaves contenteditable on the general path (the composer shell is not a field box)', () => {
    // The composer editor's parent is the bare 846x52 scroll shell with radius
    // 0 — a ring there would be a square box inside the 24px card, and it is
    // clipped by overflow anyway. So the wrapper rule must key on
    // input/textarea ONLY, never on [contenteditable].
    const wrapper = rules.find((rule) => rule.selector.includes(':has(>'))
    expect(wrapper!.selector).not.toContain('contenteditable')
  })
})

describe('plugin page sticky band (issue #40, 2026-11-14)', () => {
  // Upstream 0.2.2 gave the plugin manager a scroll-linked page head: the bar
  // goes `position: sticky` (`data-natural`) and paints a full-bleed
  // `--dsw-alias-bg-base` band under itself, height
  // `--plugin-header-paint-height` (rewritten on every scroll frame). In stock
  // that band IS the page; over the #25 ground it is the only pure bg-base
  // rectangle on the screen — the reporter's hard edge.
  //
  // The seat is the host's own data hook (data-plugin-bar, new in 0.2.2 and
  // unused by its own CSS), NOT the hashed pageBar substring that issues
  // #17 / #21 retired.
  //
  // RECIPE HISTORY — the guards below lock v2, not v1:
  //   v1 (0.7.4) approximated the ground with ONE flat colour (ground ⊕
  //   wash-tint at alpha 70-79%) plus blur and a 12px bottom ramp. It shipped,
  //   the reporter still saw the band, and the pixels say why: that colour only
  //   matches where the ground has no glows. With 光斑 on, BOTH radial glows
  //   peak inside this band's own box (centres 18%/6% and 86%/14% — the top
  //   14% of the page; the band is ~13%), and the flat fill omits them
  //   entirely. Measured on the reporter's machine: Δ +9/255 at the right
  //   edge, +20/255 on the left. The mask softened the EDGE, never the COLOUR
  //   ERROR, and the blur was an identity over a low-frequency field (issue
  //   #13), so it could not help either. Turning 光斑 off made the band vanish
  //   — which is the proof that the omitted layer was the whole bug.
  //   v2 reproduces the FIELD: the identical three-layer declaration, anchored
  //   to the viewport so the band's own height stops mattering, opaque.
  //   Headless-Chrome A/B (1600x700, glow 150%/size 250%, real ground): v1
  //   maxΔ 79 / meanΔ 63 over the band rect; v2 maxΔ 0.
  const band = rules.find((rule) => rule.selector === '[data-dsh-glass-float] [data-plugin-bar][data-natural]::before')

  it('seats the band on the host data hook, float-only, without the old substring', () => {
    expect(band, 'the plugin page lost its band override').toBeDefined()
    expect(band!.selector, 'the mode gate must stay: compat keeps the host opaque plate').toContain(
      '[data-dsh-glass-float]',
    )
    expect(band!.selector, 'issue #17 / #21: never match a hashed module class').not.toContain('class*=')
    expect(band!.selector, 'the seat is the data hook 0.2.2 ships').toContain('[data-plugin-bar]')
    // 0.2.2 sets `data-natural` only once the head has been measured; the
    // pre-measure bar has no band, so gating on it is what keeps first paint
    // byte-identical to stock.
    expect(band!.selector).toContain('[data-natural]')
  })

  it('reproduces the body ground FIELD instead of sampling it', () => {
    expect(band!.decls, 'the host bg-base band came back').not.toContain('--dsw-alias-bg-base')
    expect(
      declOf(band!.decls, 'background'),
      'issue #40: card is layer-1 @ alpha — a step ABOVE the ground on the dark flavours',
    ).not.toContain('--dsh-glass-card')

    const groundRule = rules.find(
      (rule) =>
        selectorList(rule.selector).includes('[data-dsh-glass] body') &&
        /(?:^|;)\s*background\s*:/.test(rule.decls),
    )
    expect(groundRule, 'the body ground rule disappeared').toBeDefined()
    const ground = declOf(groundRule!.decls, 'background') ?? ''
    const bandBg = declOf(band!.decls, 'background') ?? ''
    expect(bandBg, 'the band repaints nothing?').not.toBe('')

    // THE DRIFT GUARD. v2 works by carrying the ground declaration verbatim;
    // the moment the two copies diverge the band is back to guessing, and the
    // failure mode is silent (a colour step no test names). Same class of
    // incident as issue #38's hand-copied field list.
    expect(
      normalize(bandBg),
      'copy the body ground expression verbatim — any divergence is a new colour step',
    ).toBe(normalize(ground))

    // Both opt-in glows AND the unconditional wash, in the ground's order.
    // v1 shipped without the two radial layers — that omission was the bug.
    expect(bandBg.match(/radial-gradient\(/g) ?? [], 'both glows must be present').toHaveLength(2)
    expect(bandBg, 'the unconditional wash layer').toContain('linear-gradient(165deg')
  })

  it('anchors that field to the viewport — the only way a ~129px box matches a 100vh one', () => {
    // background-attachment: fixed makes the gradient's positioning area the
    // VIEWPORT, so the band paints the pixels the body ground occupies at its
    // own screen position. Without it the identical declaration would squeeze
    // the whole wash into the band's height — exactly why the schedule page
    // could reuse the declaration verbatim and this element could not.
    // It does NOT create a containing block for fixed descendants (unlike
    // filter / transform / backdrop-filter), so the #19 / #33 / #41 hygiene is
    // untouched: this property only changes where the gradient is sampled.
    expect(
      declOf(band!.decls, 'background-attachment'),
      'without fixed the wash is squeezed into the band and the colour step returns',
    ).toBe('fixed')
  })

  it('drops the veil: no blur (identity over the ground) and no mask (nothing left to fade)', () => {
    // The blur was inert — the backdrop is the ground, a low-frequency field,
    // and blurring it is an identity (issue #13's own measurement) — while
    // costing a per-frame full-width backdrop read.
    expect(blurOf(band!.decls), 'blur is identity here and the read is not free').toBe(undefined)
    // The 12px ramp softened the fill's bottom edge; with the fill equal to the
    // ground there is no edge, and a ramp would instead let the scrolled list
    // pop through in the last 12px.
    expect(declOf(band!.decls, 'mask-image'), 'nothing to fade: the fill IS the ground').toBeUndefined()
    expect(declOf(band!.decls, '-webkit-mask-image')).toBeUndefined()
    // The #29 70% alpha floor is deliberately NOT restated: it governed a
    // translucent veil. This fill is the opaque ground, which occludes more
    // than 70% ever did, so the list-reads-through risk is removed, not traded.
    expect(declOf(band!.decls, 'background') ?? '').not.toContain('calc(70%')
  })

  it('leaves the host geometry and the host ::after hairline alone', () => {
    for (const property of ['height', 'inset', 'position', 'content', 'pointer-events']) {
      expect(declOf(band!.decls, property), `the band must not restate the host's ${property}`).toBeUndefined()
    }
    expect(
      rules.some((rule) => rule.selector.includes('[data-plugin-bar]') && /::after/.test(rule.selector)),
      '::after is the host compact hairline (0.5px border-l3) — it stays theirs',
    ).toBe(false)
  })
})

describe('plugin page header tabs (2026-12-17)', () => {
  // The plugin manager's segmented control (已安装 / 插件市场 / 发现 / 连接器) is
  // the primitives `SegmentedTabs`: track fill `--dsw-alias-bg-module-platform`,
  // sliding indicator fill `--dsw-alias-bg-layer-3`. Upstream 0.3.0-rc.3 mounts
  // it in the page bar — `[data-plugin-bar] > header >
  // [data-plugin-header-part='tabs'] > [role=tablist]` — which is NOT inside the
  // `[data-dsh-glass-settings]` dialog subtree, so the settings token remap
  // never reached it. Measured on 0.3.0-rc.3 at 1440x900: track AND indicator
  // both computed to rgb(49, 50, 68), the sole opaque plate left in the
  // header; only the indicator's 1px rgba(255,255,255,.16) border differed.
  //
  // The fix is a remap, not a painted pill: the same two aliases, the same
  // frost ladder the settings dialog uses. That is what keeps the plugin-page
  // strip and a SegmentedTabs inside the dialog the same material. The seat is
  // the host's stable `data-plugin-header-part='tabs'` hook — never a hashed
  // module class and never a bare `[role=tablist]` (the dockkit strip is also
  // a tablist).
  const tabs = rules.filter((rule) => rule.selector.includes("[data-plugin-header-part='tabs']"))
  const remap = tabs.filter((rule) => !rule.decls.includes('!important'))
  const reduced = tabs.filter((rule) => rule.decls.includes('!important'))
  const dark = remap.find(
    (rule) => rule.selector.includes('[data-dsh-glass-float]') && !rule.selector.includes('body:not'),
  )
  const light = remap.find((rule) => rule.selector.includes('body:not([data-ds-dark-theme])'))
  const settingsDark = rules.find((rule) => rule.selector === '[data-dsh-glass] [data-dsh-glass-settings]')
  const settingsLight = rules.find(
    (rule) => rule.selector === '[data-dsh-glass] body:not([data-ds-dark-theme]) [data-dsh-glass-settings]',
  )
  const aliases = ['--dsw-alias-bg-module-platform', '--dsw-alias-bg-layer-3']

  it('seats on the host tab-part hook, float-only, without the retired class substring', () => {
    expect(dark, 'the dark plugin-tabs rule is missing').toBeDefined()
    expect(light, 'the Latte plugin-tabs rule is missing').toBeDefined()
    expect(remap, 'exactly the dark + light pair — no extra scope').toHaveLength(2)
    expect(reduced, 'the reduced-transparency pair must exist too').toHaveLength(2)
    expect(tabs, 'nothing else may target this hook').toHaveLength(4)
    for (const rule of tabs) {
      expect(rule.selector, 'mica only — compat keeps the stock opaque page (#40)').toContain(
        '[data-dsh-glass-float]',
      )
      expect(rule.selector, 'the host already ships this hook on the four header parts').toContain(
        "[data-plugin-header-part='tabs']",
      )
      expect(rule.selector, 'issue #17 / #21: never match a hashed module class').not.toContain('class*=')
      expect(rule.selector, 'a bare tablist also hits the dockkit strip').not.toMatch(/role=/)
      expect(rule.selector, 'the settings dialog scope never reached this page').not.toContain(
        'data-dsh-glass-settings',
      )
    }
    expect(light!.selector, 'the light override must out-specify the dark rule').toContain(
      'body:not([data-ds-dark-theme])',
    )
  })

  it('re-points only the two surface aliases and restates no geometry or blur', () => {
    for (const rule of remap) {
      // Split on `;` and read every property name — not just the custom ones —
      // so an added box-shadow / outline / opacity cannot sneak in under the
      // "only two aliases" claim. (The color-mix values contain no `;`.)
      const props = rule.decls
        .split(';')
        .map((decl) => decl.trim())
        .filter(Boolean)
        .map((decl) => decl.slice(0, decl.indexOf(':')).trim())
      expect(props.sort(), 'only the two alias declarations belong here').toEqual([...aliases].sort())
      expect(rule.decls, 'the strip sits over the static ground — blur is an identity read (issue #13)').not.toContain(
        'backdrop-filter',
      )
      for (const property of ['background', 'border-radius', 'border', 'padding', 'margin', 'position', 'height']) {
        expect(declOf(rule.decls, property), `the host owns the strip's ${property}`).toBeUndefined()
      }
    }
  })

  it('mirrors the settings dialog ladder exactly (drift guard)', () => {
    // The settings block keeps its alphas in two helper custom properties; the
    // tabs block inlines them because it is not inside that scope. Substitute
    // the helpers before comparing, so changing one ladder without the other
    // goes red instead of silently leaving two different materials.
    expect(settingsDark, 'the settings remap block disappeared').toBeDefined()
    expect(settingsLight, 'the Latte settings remap block disappeared').toBeDefined()
    const raised = declOf(settingsDark!.decls, '--dsh-glass-settings-raised')
    const soft = declOf(settingsDark!.decls, '--dsh-glass-settings-soft')
    expect(raised).toBe('calc(38% + 38% * var(--dsh-glass-frost, 1))')
    expect(soft).toBe('calc(30% + 30% * var(--dsh-glass-frost, 1))')
    const expected = (rule: { decls: string }, alias: string): string => {
      const value = declOf(rule.decls, alias) ?? ''
      return normalize(
        value
          .replace('var(--dsh-glass-settings-raised)', raised ?? '')
          .replace('var(--dsh-glass-settings-soft)', soft ?? ''),
      )
    }
    for (const alias of aliases) {
      expect(expected(settingsDark!, alias), `settings dark has no ${alias}`).not.toBe('')
      expect(expected(settingsLight!, alias), `settings light has no ${alias}`).not.toBe('')
      expect(normalize(declOf(dark!.decls, alias) ?? ''), `dark ${alias} drifted from the settings ladder`).toBe(
        expected(settingsDark!, alias),
      )
      expect(normalize(declOf(light!.decls, alias) ?? ''), `Latte ${alias} drifted from the settings ladder`).toBe(
        expected(settingsLight!, alias),
      )
      expect(normalize(declOf(dark!.decls, alias) ?? ''), 'the alpha must keep riding the frost knob').toContain(
        '--dsh-glass-frost',
      )
    }
    // The ladder's SOURCE step must stay the one each alias names in
    // palettes.ts; comparing only against the settings block would let both
    // copies drift to the same wrong token.
    expect(declOf(dark!.decls, aliases[0]), 'dark track must read bluish-800').toContain(
      '--dsw-static-neutral-bluish-800',
    )
    expect(declOf(dark!.decls, aliases[1]), 'dark indicator must read bluish-800').toContain(
      '--dsw-static-neutral-bluish-800',
    )
    expect(declOf(light!.decls, aliases[0]), 'Latte track must read bluish-60').toContain(
      '--dsw-static-neutral-bluish-60',
    )
    expect(declOf(light!.decls, aliases[1]), 'Latte indicator must read bluish-00').toContain(
      '--dsw-static-neutral-bluish-00',
    )
  })

  it('collapses to the opaque host values under prefers-reduced-transparency', () => {
    const reduceDark = reduced.find((rule) => !rule.selector.includes('body:not'))
    const reduceLight = reduced.find((rule) => rule.selector.includes('body:not([data-ds-dark-theme])'))
    expect(reduceDark, 'dark reduced-transparency override missing').toBeDefined()
    expect(reduceLight, 'Latte reduced-transparency override missing').toBeDefined()
    for (const rule of [reduceDark!, reduceLight!]) {
      expect(rule.selector, 'the override must keep the float + host-hook seat').toContain(
        '[data-dsh-glass-float]',
      )
      expect(rule.decls, 'still mixing toward transparent under reduce-transparency').not.toContain('transparent')
      expect(rule.decls, 'still color-mixing under reduce-transparency').not.toContain('color-mix')
      for (const alias of aliases) {
        expect(declOf(rule.decls, alias), `${alias} must be pinned !important`).toMatch(/!important$/)
      }
    }
    // Dark returns to the exact ladder steps the host aliases named before the
    // glass remap; Latte uses its own two steps.
    expect(declOf(reduceDark!.decls, aliases[0])).toBe('var(--dsw-static-neutral-bluish-800) !important')
    expect(declOf(reduceDark!.decls, aliases[1])).toBe('var(--dsw-static-neutral-bluish-800) !important')
    expect(declOf(reduceLight!.decls, aliases[0])).toBe('var(--dsw-static-neutral-bluish-60) !important')
    expect(declOf(reduceLight!.decls, aliases[1])).toBe('var(--dsw-static-neutral-bluish-00) !important')
  })
})

describe('schedule panel rides the ground (issue #40 follow-up, 2026-11-14)', () => {
  // `dsh-client-ui-schedule`'s page root paints `--dsw-alias-bg-base` across the
  // whole content column, so that screen is a flat #EFF1F5 plate next to a
  // washed session view (the reporter's "一屏两种白"). The reporter preferred
  // "keep it opaque but match the ground", so the root joins the ground
  // declaration's selector LIST — same wash, same opt-in glows, no hand-tuned
  // "average colour" on top of the existing gradient.
  const groundRule = rules.find(
    (rule) =>
      selectorList(rule.selector).includes('[data-dsh-glass] body') &&
      /(?:^|;)\s*background\s*:/.test(rule.decls),
  )

  it('paints the plate from the body ground rule itself, not a copy', () => {
    expect(groundRule, 'the ground background rule disappeared').toBeDefined()
    expect(
      selectorList(groundRule!.selector),
      'a second hand-tuned gradient over the first one is a new seam, not a fix',
    ).toContain("[data-dsh-glass-float] [data-testid='task-manager-page']")
    expect(
      rules.filter(
        (rule) =>
          rule.selector.includes('task-manager-page') && /(?:^|;)\s*background\s*:/.test(rule.decls),
      ),
      'the plate must not get a second background declaration',
    ).toHaveLength(1)
  })

  it('re-anchors the plate to the viewport so its own box stops offsetting the field', () => {
    // Reusing the declaration verbatim fixes the COLOUR, but gradients resolve
    // against whatever box paints them. This plate is not body-sized, so its
    // field is shifted AND squeezed against the real ground and its boundary
    // reads as a hard edge (reporter's screenshot at glow 150%/250%). The
    // viewport anchor puts it back on the body's pixels.
    const reanchor = rules.find(
      (rule) =>
        selectorList(rule.selector).includes("[data-dsh-glass-float] [data-testid='task-manager-page']") &&
        /(?:^|;)\s*background-attachment\s*:/.test(rule.decls),
    )
    expect(reanchor, 'the plate lost its viewport anchor').toBeDefined()
    expect(declOf(reanchor!.decls, 'background-attachment')).toBe('fixed')
    // ...and it must NOT ship a second copy of the gradient: one ground
    // declaration, one anchor.
    expect(declOf(reanchor!.decls, 'background')).toBeUndefined()
  })

  it('stays float-only — compat keeps the host opaque surfaces (issue #37 policy)', () => {
    const seat = selectorList(groundRule!.selector).find((part) => part.includes('task-manager-page'))
    expect(seat).toContain('[data-dsh-glass-float]')
    expect(seat).not.toContain('[data-dsh-glass-compat]')
  })
})

describe('composer stacking trap: the card is a ceiling, not a bug (issue #41)', () => {
  // `dsh-compact-suite@2.9.2` renders its 420px compress panel as
  // `position: fixed; z-index: 60` INSIDE the composer card. Two independent
  // ceilings stop it, and neither is a defect to be "fixed" here:
  //
  //  1. `[data-composer-card]` is a stacking context (`z-index: 8` in mica,
  //     `isolation: isolate` in compat) because the card has to outrank the
  //     transcript, the host's dock row (7) and the edge fades (7). Every
  //     descendant's z-index therefore stops at the card's layer — measured in
  //     a reduced repro (`.debug/probe-41/`): a fixed panel at 60 was painted
  //     UNDER a page-level element at 9, identically with and without
  //     `isolation` (and the spec agrees: `isolation` is not a backdrop root).
  //  2. The host's `[data-phase=active] ._composerSeat { will-change: transform }`
  //     (0.2.2+) makes that seat the containing block of any fixed descendant.
  //
  // Removing the stacking context is NOT an option: `z-index: -1` on the
  // material plane then sinks below the positioned transcript and the glass
  // vanishes (same repro, variant c). The answer is a contract — third-party
  // popovers portal to <body> — and these four assertions keep the traps from
  // growing (no new containing block / backdrop root, no clip, same layer).
  const CARD = '[data-composer-card]'
  const cardRules = rules.filter(
    (rule) => rule.selector.includes(CARD) && !rule.selector.includes('::before'),
  )
  const MICA_CARD = '[data-dsh-glass-float] [data-composer-card]'
  const COMPAT_CARD = '[data-dsh-glass-compat] [data-composer-card]'

  it('parses the composer rules of both modes', () => {
    expect(cardRules.length).toBeGreaterThan(3)
  })

  it('never adds a containing-block / backdrop-root trap to the card', () => {
    // `filter` / `transform` / `contain` would make the card the containing
    // block of third-party fixed popovers (issue #33's failure mode, worse than
    // the z-index ceiling); `will-change` promotes exactly those properties; a
    // `backdrop-filter` here is issue #19's backdrop root all over again.
    const TRAPS = ['filter', 'transform', 'contain', 'will-change']
    const offenders = cardRules.filter((rule) =>
      TRAPS.some((property) => declOf(rule.decls, property) !== undefined),
    )
    expect(
      offenders.map((rule) => rule.selector),
      'issue #41: this declaration traps third-party popovers inside the card (or starves their backdrop)',
    ).toEqual([])
    for (const rule of cardRules) {
      const blur = blurOf(rule.decls)
      if (blur !== undefined) {
        expect(blur, 'issue #19: the card hosts the trigger palette — no blur on the element').toBe(
          'none',
        )
      }
    }
  })

  it('rebuilds the borrowed menu FILL from the knob in both modes (material half, 2026-11-17)', () => {
    // With the blur collapsed, what is left to trade is how much the panel
    // HIDES what is behind it: at `blur: none` the surviving structure inside
    // a 420×320 panel measured 56% at alpha .45, 35% at .60, 10% at .75, 4% at
    // .90 — a real continuum, unlike the radius (40px 0.12% vs 14px 0.32%).
    // So the fill is rebuilt from a multiplier instead of the stock token.
    for (const [mode, selector] of [
      ['mica', MICA_CARD],
      ['compat', COMPAT_CARD],
    ] as const) {
      const rule = cardRules.find((candidate) => candidate.selector === selector)
      expect(rule?.decls, `${mode}: composer card rule is gone`).toBeDefined()
      const fill = declOf(rule!.decls, '--dsw-menu-surface-fill') ?? ''
      expect(fill, `${mode}: the inner panels must take their fill from the knob`).toContain(
        '--dsh-glass-card-overlay',
      )
      expect(fill, `${mode}: and from the per-scheme stock alpha`).toContain(
        '--dsh-glass-menu-fill-base',
      )
      expect(fill, `${mode}: rebuilt from the same token the host uses`).toContain(
        'var(--dsw-alias-bg-layer-3)',
      )
    }
  })

  it('keeps the stock-alpha constants in sync with the palette (issue #41)', () => {
    // A custom property cannot reference the very token it overrides, so the
    // pair is written twice: `palettes.ts` (the host's own `--dsw-menu-surface-
    // fill`) and the stylesheet (the multiplier's base). Pin them together so a
    // palette regeneration cannot silently double the panel's opacity.
    const palettes = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'client', 'palettes.ts'),
      'utf8',
    )
    expect(palettes).toContain(
      '"--dsw-menu-surface-fill": "color-mix(in srgb, var(--dsw-alias-bg-layer-3) 58%, transparent)"',
    )
    expect(palettes).toContain(
      '"--dsw-menu-surface-fill": "color-mix(in srgb, var(--dsw-alias-bg-layer-3) 45%, transparent)"',
    )
    expect(CSS).toContain('--dsh-glass-menu-fill-base: 58%;')
    expect(CSS).toContain('--dsh-glass-menu-fill-base: 45%;')
  })

  it('keeps one stacking context per mode — it is what holds the material plane down', () => {
    const mica = cardRules.find((rule) => rule.selector === MICA_CARD)
    const compat = cardRules.find((rule) => rule.selector === COMPAT_CARD)
    expect(mica?.decls, 'mica composer card rule is gone').toBeDefined()
    expect(compat?.decls, 'compat composer card rule is gone').toBeDefined()
    expect(
      declOf(mica!.decls, 'z-index'),
      "mica: z-index is the card's stacking context — without it the ::before plane sinks under the transcript",
    ).toBe('8')
    expect(
      declOf(compat!.decls, 'isolation'),
      "compat: isolation is the card's only stacking context (that rule declares no z-index)",
    ).toBe('isolate')
  })

  it('keeps the card layer pinned at 8 — the band is a contract', () => {
    // 8 is a FLOOR: the host's dock row and the edge fades sit at 7 and the
    // card must stay legible over them (#28). It is also a CEILING: the sidebar
    // is 9, and a card above it paints over a neighbouring column.
    for (const rule of cardRules) {
      const value = declOf(rule.decls, 'z-index')
      if (value === undefined) continue
      expect(value, 'issue #41: 8 = above dock/fades (7), below the sidebar (9)').toBe('8')
    }
  })

  it('never clips the card — a clip would cut third-party popups in half', () => {
    const clippers = cardRules.filter((rule) =>
      /(?:^|;)\s*overflow(?:-[xy])?\s*:\s*(?:hidden|clip|auto|scroll)/.test(rule.decls),
    )
    expect(
      clippers.map((rule) => rule.selector),
      'issue #41: the card must stay unpainted AND unclipped — its popups paint outside its box',
    ).toEqual([])
  })

  it('collapses the borrowed menu blur inside the card (material half, 2026-11-16)', () => {
    // A panel that borrows `--dsw-menu-backdrop-filter` paints its blur over
    // THIS card's translucent plane, i.e. over moving transcript text — the
    // reporter's 「灰糊」. Measured on a replica of the real stack
    // (`.debug/issue-41/panel-ab.html`: 420×320 panel inside the card over 13px
    // body text, 124k sampled px, surviving high-pass structure vs the
    // unpaneled page): stock 40px leaves 0.2%, our own 14px knob 0.8% — both
    // read as flat grey — while `none` restores 30–37%. Retuning the radius is
    // therefore a no-op; the token has to collapse on the card.
    for (const [mode, selector] of [
      ['mica', MICA_CARD],
      ['compat', COMPAT_CARD],
    ] as const) {
      const rule = cardRules.find((candidate) => candidate.selector === selector)
      expect(rule?.decls, `${mode}: composer card rule is gone`).toBeDefined()
      expect(
        declOf(rule!.decls, '--dsw-menu-backdrop-filter'),
        `${mode}: a borrowed menu blur inside the card reads as 灰糊 (issue #41)`,
      ).toBe('none')
    }
    // …and that is only safe because real menu SURFACES keep declaring their
    // own value: they are descendants of the card, so their declaration is
    // nearer and wins over this ancestor.
    for (const selector of [
      "[data-dsh-glass-float] [data-menu-material='translucent']:not(:focus-visible)",
      "[data-dsh-glass-compat] [data-menu-material='translucent']:not(:focus-visible)",
    ]) {
      const surface = rules.find((rule) => rule.selector === selector)
      expect(surface?.decls, `menu surface rule is gone: ${selector}`).toBeDefined()
      expect(
        declOf(surface!.decls, '--dsw-menu-backdrop-filter'),
        `issue #41: ${selector} must re-declare the token, or collapsing it on the card strips real menus too`,
      ).toBeDefined()
    }
  })
})

describe('third-party market sticky rows (issue #40 follow-up, 2026-11-18)', () => {
  // `dshmarket`'s plugin tab pins two rows over its list and each paints
  // `var(--dsw-alias-bg-base)`; over the #25 ground they became flat plates
  // (the reporter's 白板). We cannot seat them ourselves — the rows are a third
  // party's, their class names are hashed (`nUhMVa_head`), and the hooks it
  // ships are container-level only. Upstream then solved it for every theme
  // (dsh-market#1237, PR #1246, shipped in 1.73.21): the sticky rules read
  // `var(--dshm-sticky-bg, …)` and the pinnable rows carry
  // `data-dshm-stuck="true"` while they sit on their line, which swaps the read
  // to `var(--dshm-stuck-bg, …)`. Both variables are deliberately NOT declared
  // in their sheet, so the value can only arrive from a theme above them.
  const seat =
    "[data-dsh-glass-float] [data-dsh-market-root][data-dsh-market-plugins-tab='true']"
  const anchored = `${seat} [data-dshm-stuck='true']`
  const restRule = rules.find((rule) => rule.selector === seat)
  const stuckRule = rules.find((rule) => rule.selector === anchored)

  it('paints through upstream variables, float-only, with no hashed class', () => {
    expect(restRule, 'the market rows lost their rest override').toBeDefined()
    expect(
      restRule!.selector,
      'compat keeps the host bg-base plate, which those rows already match (#37)',
    ).toContain('[data-dsh-glass-float]')
    expect(
      restRule!.selector,
      'issue #17 / #21: the row classes rotate on every build',
    ).not.toContain('class*=')
    expect(restRule!.selector, 'gated on the plugin tab only — the other surface is unmeasured').toContain(
      "[data-dsh-market-plugins-tab='true']",
    )
  })

  it('hands the ground back at rest — any fill here is the 白板 again', () => {
    expect(declOf(restRule!.decls, '--dshm-sticky-bg')).toBe('transparent')
    // The host token is what upstream falls back to; restating it would paint
    // the flat plate the issue is about.
    expect(restRule!.decls).not.toContain('--dsw-alias-bg-base')
    expect(restRule!.decls, 'issue #40: card is a step ABOVE the ground on dark flavours').not.toContain(
      '--dsh-glass-card',
    )
  })

  it('paints the pinned row from the SAME field the page ground uses', () => {
    const stuck = declOf(restRule!.decls, '--dshm-stuck-bg') ?? ''
    expect(stuck, 'the pinned row repaints nothing?').not.toBe('')

    const groundRule = rules.find(
      (rule) =>
        selectorList(rule.selector).includes('[data-dsh-glass] body') &&
        /(?:^|;)\s*background\s*:/.test(rule.decls),
    )
    expect(groundRule, 'the body ground rule disappeared').toBeDefined()
    const ground = declOf(groundRule!.decls, 'background') ?? ''

    // THE DRIFT GUARD (same class as the #40 band's): the copy has to stay
    // verbatim, or the pinned row is guessing at a colour again — and the
    // failure is silent.
    expect(
      normalize(stuck),
      'copy the body ground expression verbatim — any divergence is a new colour step',
    ).toBe(normalize(ground))
    expect(stuck.match(/radial-gradient\(/g) ?? [], 'both opt-in glows').toHaveLength(2)
    expect(stuck, 'the unconditional wash layer').toContain('linear-gradient(165deg')
  })

  it('anchors that field to the viewport and leaves the fill to the variable', () => {
    expect(stuckRule, 'the pinned row lost its viewport anchor').toBeDefined()
    expect(
      declOf(stuckRule!.decls, 'background-attachment'),
      'without fixed a 46px row squeezes the 100vh wash into a step (the #40 v1 failure)',
    ).toBe('fixed')
    // The fill must travel through upstream's variable, never a second
    // `background:` declaration that would fight their rule.
    expect(declOf(stuckRule!.decls, 'background'), 'the fill is the variable, not a redeclaration').toBeUndefined()
  })

  it('adds no blur and no second material', () => {
    // The backdrop under these rows is the ground — blurring it is an identity
    // (issue #13) at a full-width per-frame read.
    expect(blurOf(restRule!.decls)).toBeUndefined()
    expect(blurOf(stuckRule!.decls)).toBeUndefined()
    expect(stuckRule!.decls, 'the anchor must not smuggle a filter in').not.toContain('backdrop-filter')
  })
})

describe('market discover sticky head (dsh-market 1.86.1, 2026-12-09)', () => {
  // The discover tab is the market's landing screen, and it never matches the
  // plugin-tab seat above: its root carries neither `data-dsh-market-plugins-tab`
  // nor `data-dsh-market-fullscreen`. There the sticky element is
  // `.nUhMVa_stickyHead` — `position: sticky`, background
  // `var(--dshm-sticky-bg, var(--dsw-alias-bg-base))`, and **no**
  // `data-dshm-stuck` (upstream marks only the plugin tab's rows), so the
  // two-state answer does not apply. Measured: flat bg-base, mean Δ 34.25 /
  // max 54 over the 94,080 px row once the ground carries 光斑 200%. The fix is
  // the #40 v2 one — paint the field, and carry the viewport anchor inside the
  // variable (the `background` shorthand accepts `fixed` per layer).
  const seat =
    "[data-dsh-glass-float] [data-dsh-market-root]:not([data-dsh-market-plugins-tab='true'])"
  const rule = rules.find((candidate) => candidate.selector === seat)
  const groundRule = rules.find(
    (candidate) =>
      selectorList(candidate.selector).includes('[data-dsh-glass] body') &&
      /(?:^|;)\s*background\s*:/.test(candidate.decls),
  )
  // The body rule deliberately leaves the attachment at `scroll`; the market
  // value appends `fixed` to every layer. Compare the FILL, not the anchor.
  const detach = (value: string): string => value.replace(/\s*fixed(?=\s*(,|$))/g, '')

  it('seats the discover surface on the root — float only, no hashed class', () => {
    expect(rule, 'the discover sticky head lost its field').toBeDefined()
    expect(
      rule!.selector,
      'compat keeps the host bg-base plate, which this row already matches (#37)',
    ).toContain('[data-dsh-glass-float]')
    expect(
      rule!.selector,
      'issue #17 / #21: the head class rotates on every build',
    ).not.toContain('class*=')
    expect(rule!.selector, 'must not overlap the plugin-tab seat').toContain(
      ":not([data-dsh-market-plugins-tab='true'])",
    )
  })

  it('copies the body ground verbatim and carries the anchor inside the value', () => {
    const value = declOf(rule!.decls, '--dshm-sticky-bg') ?? ''
    expect(value, 'the discover head repaints nothing?').not.toBe('')
    expect(groundRule, 'the body ground rule disappeared').toBeDefined()
    const ground = declOf(groundRule!.decls, 'background') ?? ''

    // THE DRIFT GUARD (same class as the band's and the pinned row's): the
    // copy has to stay verbatim or the fill is a guessed colour again.
    expect(
      detach(normalize(value)),
      'copy the body ground expression verbatim — any divergence is a colour step',
    ).toBe(normalize(ground))

    // One `fixed` per layer. Measured in the real page: injecting this value
    // makes the row report `background-attachment: fixed, fixed, fixed` and a
    // computed image byte-identical to the body's — i.e. the shorthand does
    // carry the anchor through the variable.
    expect(value.match(/fixed/g) ?? [], 'three layers, three anchors').toHaveLength(3)
    expect(value.match(/radial-gradient\(/g) ?? [], 'both opt-in glows').toHaveLength(2)
    expect(value, 'the unconditional wash layer').toContain('linear-gradient(165deg')
  })

  it('leaves the plugin tab on its own two-state answer', () => {
    const plugins = rules.find(
      (candidate) =>
        candidate.selector ===
        "[data-dsh-glass-float] [data-dsh-market-root][data-dsh-market-plugins-tab='true']",
    )
    expect(plugins, 'the plugin-tab rule disappeared').toBeDefined()
    expect(declOf(plugins!.decls, '--dshm-sticky-bg')).toBe('transparent')
  })

  it('adds no blur and no second material', () => {
    expect(blurOf(rule!.decls)).toBeUndefined()
    expect(rule!.decls).not.toContain('backdrop-filter')
    expect(rule!.decls, 'issue #40: card is a step ABOVE the ground on dark flavours').not.toContain(
      '--dsh-glass-card',
    )
  })
})
describe('OS preferences: reduced transparency and more contrast (2026-12-10)', () => {
  /** Body of one @media (...) block, found by brace counting: the flattened
   *  `rules` view above cannot tell which at-rule a declaration came from. */
  const mediaBlock = (query: string): string => {
    const start = CSS.indexOf(`@media (${query})`)
    if (start < 0) return ''
    const open = CSS.indexOf('{', start)
    let depth = 0
    for (let i = open; i < CSS.length; i += 1) {
      if (CSS[i] === '{') depth += 1
      else if (CSS[i] === '}') {
        depth -= 1
        if (depth === 0) return CSS.slice(open + 1, i)
      }
    }
    return ''
  }

  /** The trimmed declaration line for one custom property inside a block. */
  const lineOf = (block: string, name: string): string =>
    block.split('\n').map((line) => line.trim()).find((line) => line.startsWith(`${name}:`)) ?? ''

  it('answers prefers-reduced-transparency with an opaque, blur-free material', () => {
    const block = mediaBlock('prefers-reduced-transparency: reduce')
    expect(block, 'the reduced-transparency block disappeared').not.toBe('')
    // The knobs are INLINE on <html>/<body> (applySettings), so only an important
    // declaration can win — otherwise the user's own blur quietly outranks the OS.
    expect(lineOf(block, '--dsh-glass-blur'), 'blur must collapse').toBe('--dsh-glass-blur: 0px !important;')
    // Opaque means the SAME tokens at full alpha (hard rule 4): any mix toward
    // transparent keeps the see-through the user just asked the OS to stop.
    for (const name of ['--dsh-glass-card', '--dsh-glass-card-raised', '--dsh-glass-card-hover']) {
      const line = lineOf(block, name)
      expect(line, `${name} vanished from the block`).not.toBe('')
      expect(line, `${name} still mixes toward transparent`).not.toContain('transparent')
      expect(line, `${name} must stay on the token ladder`).toContain('var(--dsw-alias-bg-layer-')
    }
    // Menus ride the host's own material plane (#22): collapsing the fill without
    // collapsing that plane's blur would leave a blurred opaque slab.
    expect(block).toContain('--dsw-menu-backdrop-filter: none !important')
    expect(block).toContain('--dsw-menu-surface-fill: var(--dsw-alias-bg-layer-2) !important')
    expect(block, 'the edge fades keep dimming a now-opaque page').toContain('[data-dsh-glass-fade]')
  })

  it('answers prefers-contrast with every rim step lifted, not a second language', () => {
    const block = mediaBlock('prefers-contrast: more')
    expect(block, 'the more-contrast block disappeared').not.toBe('')
    const pct = (name: string): number => {
      const match = new RegExp(`${name}: color-mix\\(in srgb, var\\(--dsw-alias-label-primary\\) (\\d+)%`).exec(lineOf(block, name))
      return match === null ? 0 : Number(match[1])
    }
    // Shipped ladder is 12 / 18 / 20: every step rises, and !important is what
    // beats the dark-scheme block's higher specificity.
    expect(pct('--dsh-glass-rim-soft'), 'soft rim did not rise').toBeGreaterThanOrEqual(30)
    expect(pct('--dsh-glass-rim'), 'the middle rim did not rise').toBeGreaterThanOrEqual(40)
    expect(pct('--dsh-glass-rim-strong'), 'the strong rim did not rise').toBeGreaterThanOrEqual(55)
    expect(lineOf(block, '--dsh-glass-rim-strong')).toContain('!important')
  })

  it('leaves the shipped material untouched when neither preference is set', () => {
    const base = rules.find((rule) => rule.selector === '[data-dsh-glass] body')
    expect(base, 'the material block disappeared').toBeDefined()
    expect(declOf(base!.decls, '--dsh-glass-rim-soft'), 'the 12% default drifted').toContain('12%')
  })
})

describe('session-header shape (glass.headerShape, 2026-12-13)', () => {
  // The option is a pure SUBTRACTION: `data-dsh-glass-header-flush` on <html>
  // removes the detached-card family and the -95px scroll-under shift, and adds
  // nothing of its own, so the flush state is upstream's bar with our palette
  // and ground showing through (the conversation root's plate is already
  // erased). Two ways to break that, both locked here:
  //   1. a card rule that forgets the gate → the card comes back on top of the
  //      option, which is the exact thing it was added to turn off;
  //   2. a rule that PAINTS in the flush state (fill / rim / blur) → a band
  //      upstream does not have, i.e. the #40 colour-step bug again.
  const headerPart = (selector: string): string[] =>
    selector
      .split(',')
      .map((part) => part.trim())
      .filter((part) => /\[data-phase\][^,]*header(?![\w-])/.test(part))

  it('gates every top-bar card rule', () => {
    const ungated = rules
      .filter((rule) => headerPart(rule.selector).length > 0)
      .filter((rule) => headerPart(rule.selector).some((part) => !part.includes('data-dsh-glass-header-flush')))
      .map((rule) => rule.selector)
    expect(ungated, 'a top-bar rule escapes the header-shape gate').toEqual([])
  })

  it('adds no paint of its own in the flush state', () => {
    const positive = rules.filter((rule) => /(^|[^:(])\[data-dsh-glass-header-flush\]/.test(rule.selector))
    expect(
      positive.map((rule) => rule.selector),
      'the flush state must be upstream\'s box — a rule of our own would paint a band upstream lacks',
    ).toEqual([])
  })

  it('also gates the scroll-under shift (otherwise the transcript hides under a bar it no longer passes)', () => {
    const scroll = rules.find((rule) => rule.selector.includes('[data-conversation-scroll]') && /margin-top\s*:\s*-95px/.test(rule.decls))
    expect(scroll, 'the -95px shift disappeared').toBeDefined()
    expect(scroll!.selector).toContain('data-dsh-glass-header-flush')
  })
})
