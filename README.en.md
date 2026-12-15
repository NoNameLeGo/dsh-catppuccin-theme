<h3 align="center">
	<img src="https://raw.githubusercontent.com/catppuccin/catppuccin/main/assets/logos/exports/1544x1544_circle.png" width="100" alt="Logo"/><br/>
	<img src="https://raw.githubusercontent.com/catppuccin/catppuccin/main/assets/misc/transparent.png" height="30" width="0px"/>
	Catppuccin for <a href="https://github.com/deepseek-ai/deepseek-harness">DeepSeek Harness</a>
	<img src="https://raw.githubusercontent.com/catppuccin/catppuccin/main/assets/misc/transparent.png" height="30" width="0px"/>
</h3>

<p align="center">
	<a href="https://github.com/NoNameLeGo/dsh-catppuccin-theme/stargazers"><img src="https://img.shields.io/github/stars/NoNameLeGo/dsh-catppuccin-theme?colorA=363a4f&colorB=b7bdf8&style=for-the-badge"></a>
	<a href="https://github.com/NoNameLeGo/dsh-catppuccin-theme/issues"><img src="https://img.shields.io/github/issues/NoNameLeGo/dsh-catppuccin-theme?colorA=363a4f&colorB=f5a97f&style=for-the-badge"></a>
	<a href="https://github.com/NoNameLeGo/dsh-catppuccin-theme/contributors"><img src="https://img.shields.io/github/contributors/NoNameLeGo/dsh-catppuccin-theme?colorA=363a4f&colorB=a6da95&style=for-the-badge"></a>
	<a href="https://www.npmjs.com/package/@nonamelego/dsh-catppuccin"><img src="https://img.shields.io/npm/v/@nonamelego/dsh-catppuccin?colorA=363a4f&colorB=a6da95&style=for-the-badge"></a>
	<a href="https://www.npmjs.com/package/@nonamelego/dsh-catppuccin"><img src="https://img.shields.io/npm/dt/@nonamelego/dsh-catppuccin?colorA=363a4f&colorB=f5a97f&style=for-the-badge"></a>
</p>

**English** | [中文](README.md)

> A theme & glassmorphism plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) — Catppuccin flavours for the **Web GUI**, **DSH Desktop** and **dsh-TUI**, plus a switchable frosted-glass skin. Listed on [Awesome DSH Plugin](https://awesome-dsh-plugin.com/p/NoNameLeGo__dsh-catppuccin-theme/).

## Contents

<p align="center">
	<a href="#introduction">Introduction</a> ·
	<a href="#features">Features</a> ·
	<a href="#previews">Previews</a> ·
	<a href="#installation">Installation</a> ·
	<a href="#usage">Usage</a> ·
	<a href="#glassmorphism">Glassmorphism</a> ·
	<a href="#compatibility-permissions-and-failure-bounds">Compatibility</a> ·
	<a href="#development">Development</a> ·
	<a href="#-faq">🙋 FAQ</a> ·
	<a href="#-credits">💝 Credits</a>
</p>

<p align="center">
	<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/combined.png" width="100%" alt="DeepSeek Harness under the four Catppuccin flavours"/>
</p>

<details>
<summary>🪟 Glass skin (Mica mode) · Latte &amp; Mocha</summary>

<p align="center">
	<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-combined.png" width="100%" alt="Glass skin · Latte & Mocha"/>
</p>

</details>

## Introduction

A [Catppuccin](https://github.com/catppuccin/catppuccin) theme plugin for
[DeepSeekRuntime](https://github.com/deepseek-ai/deepseek-harness) — one package that fits the **Web GUI**
(`dsh web`), the **desktop apps** (the official Electron `apps/desktop` and the community DSH Desktop,
both on the `desktop` profile) and **[dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI)**.

It ships **Latte / Frappé / Macchiato / Mocha** and an optional **glassmorphism** skin that can be toggled
in Settings; themes, glass and custom preferences persist across restarts.

## Features

- 🎨 **Four themes**: Latte (light) and Frappé / Macchiato / Mocha (dark), registered in the official theme system and covering the whole `--dsw-*` palette.
- ⚙️ **Own Settings section** (**Settings → Catppuccin**): switch themes and glass preferences here; persisted and restored across restarts.
- 🔧 **Custom token overrides**: override individual tokens as `--dsw-*: value`, persisted with the selected flavour.
- 🖍️ **Code highlight style**: default / italic comments (`italic-comments`) shiki styles.
- 🪟 **Glass skin**: Mica (floating frosted cards) and Compatibility (stock layout + local glass) modes; three presets, blur / frost / brightness, card gap, header shape & width, inner-panel solidity, optional ground glows and live previews.
- 💬 **Feedback & support**: GitHub Issue / Star links in the settings section and the plugin detail page.
- 🌐 **Seven languages**: Chinese / English / Japanese / Korean / Spanish / French / German, following the system language.
- 💻 **[dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI) terminal themes**: the same package syncs all four themes to `~/.dsh-tui/themes/`.

## Previews

Actual screenshots from a local GUI (the header image is a diagonal blend of the four):

<details>
<summary>🌻 Latte (light)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/latte.png"/>
</details>
<details>
<summary>🪴 Frappé (dark)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/frappe.png"/>
</details>
<details>
<summary>🌺 Macchiato (dark)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/macchiato.png"/>
</details>
<details>
<summary>🌿 Mocha (dark)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/mocha.png"/>
</details>

### Glass skin (Mica mode)

The frosted-glass effect in light (Latte) and dark (Mocha): the top bar, sidebar,
chat bubbles and composer are all glass cards; messages soften as they scroll
past the page edges (screenshots from the local GUI):

<details>
<summary>🌻 Latte (light glass)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-latte.png"/>
</details>
<details>
<summary>🌿 Mocha (dark glass)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-mocha.png"/>
</details>

## Installation

### Option 1: from npm (recommended)

```sh
dsh plugin --profile web add @nonamelego/dsh-catppuccin
```

Restart `dsh web` after installing — `dsh plugin` adds it to the profile's bundles.
Use the profile name of your choice in place of `web` (e.g. `headless`).

**Desktop**: the official desktop shell and the community desktop shell both read the **same profile**
`$DSH_HOME/profiles/desktop`, but **they install plugins in different, non-interchangeable ways**.
Since DSH `0.2.2-alpha.2` both can upgrade from the built-in **Versions** section on the plugin detail page;
older builds need a manual install (see the note below) — pick the install column that matches your shell:

| | Official desktop shell ([DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) app) | Community shell ([DSH Desktop](https://github.com/anywhere-labs/dsh-desktop)) |
|---|---|---|
| **Install** | Its **plugin UI** → add plugin → enter the package name `@nonamelego/dsh-catppuccin` (Git URLs / tarballs / local paths are accepted too) | In the app's own **DSH terminal**:<br>`dsh plugin --profile desktop add @nonamelego/dsh-catppuccin` |
| **Upgrade** | Open this plugin's detail page from the **Plugins** page and use the built-in **Versions** section to check for and install updates (DSH ≥ `0.2.2-alpha.2`); restart the app if prompted | Same flow: open this plugin's detail page from the **Plugins** page and use the built-in **Versions** section; older versions need a manual install (see the note below) |
| Runs pnpm | The app's bundled pnpm | The app's bundled pnpm |

After installing or updating, **restart the desktop app** when prompted to load the new version.

> ⚠️ **Do not mix the columns when installing or manually updating**: the official shell's plugin UI does not run commands, and the community shell's manual install command does not apply to the official shell. Also, **the plain `dsh` on your system PATH
> cannot manage `desktop` in either shell** — upstream reserves that profile name and rejects it with
> `error: profile "desktop" is managed exclusively by the Electron application`. To use the CLI, use another
> profile name (`web`, `headless`, `dsh-tui`).

> 📌 **Older desktop builds need a manual update**: the built-in plugin update check was added in DSH `0.2.2-alpha.2`. Desktop builds with embedded DSH **before `0.2.2-alpha.2`** (which have no official built-in plugin update check; the last DSH release without it is `0.2.1-rc.5`) must install new versions manually — in the official shell remove the plugin in its plugin UI, then reinstall it by the package name `@nonamelego/dsh-catppuccin`; in the community shell run `dsh plugin --profile desktop add @nonamelego/dsh-catppuccin@latest` in its terminal, then restart the app.

> Desktop support targets the **official Web + official desktop** builds; the community shell stays compatible.

### Option 2: from the repository

```sh
dsh plugin --profile web add https://github.com/NoNameLeGo/dsh-catppuccin-theme
```

When installing from git, pnpm may ask you to allow build scripts — follow pnpm's prompt
and add the package to the profile's `pnpm-workspace.yaml` `allowBuilds`, then run it again.

On desktop, follow the table above instead: the **official shell** takes the Git URL directly in its
plugin UI, while the **community shell** runs the same command with
`dsh plugin --profile desktop add …`.

### dsh-TUI (terminal) themes

Install the third-party terminal front-end [dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI) into the
`dsh-tui` profile first, then install this package:

```sh
dsh plugin --profile dsh-tui add @nonamelego/dsh-catppuccin
```

The bundled `dsh-catppuccin-tui-themes` row syncs the four JSON themes into `~/.dsh-tui/themes/` on
startup; launch dsh-TUI and pick a Catppuccin flavour with `/theme`. A Web GUI install of this plugin also
syncs automatically whenever that directory exists, so no second install is needed. You can copy
`themes/*.json` manually, but those copies will not follow package updates.
⚠️ `catppuccin-*.json` belongs to this plugin and syncs overwrite it; rename your custom themes.

## Usage

1. Open the Web GUI at the address printed by `dsh web`, or open the desktop app directly.
2. Open **Settings → Catppuccin** (its own section).
3. Under **Theme**, pick Latte / Frappé / Macchiato / Mocha.
4. Optionally turn on **Follow system light/dark**: Latte on light, the selected flavour on dark (Mocha by default), switching with the OS light/dark setting — native title bar and window buttons follow too.
5. **Turn off (official theme)** restores the official preference you had before enabling Catppuccin (light / dark / system), rather than forcing a reset.

> **Second entrance**: open this plugin's card on the **Plugins** page and the middle of its detail page shows the same settings (requires DSH ≥ `0.2.0-rc.2`'s plugin detail page); both read and write one set of preferences.

### Code highlighting and custom overrides

- **Code highlight style**: default / **italic comments** — affects only the shiki colours used
  in code blocks and diffs.
- **Custom overrides** (collapsible; the button shows the entry count): override individual tokens
  with `--dsw-* var: value` pairs, e.g. `--dsw-static-blue-500` → `#89b4fa`. The **key** commits on
  blur and must start with `--` (otherwise the entry is dropped); the **value** also commits on blur,
  and an **empty value deletes the entry**; ✕ removes the row. Overrides persist with the flavour.

### Glass skin

Control it in **Settings → Catppuccin → Glass**:

- **Master switch & mode**: when on, the top bar, sidebar, composer, trajectory view, chat bubbles and new-session button use frosted material; off restores the stock UI completely. **Mica** uses floating frosted cards; **Compatibility** keeps the stock layout and only frosts the composer card and floating layers (smaller hit area — prefer it when performance matters).
- **Presets**: Clear / Standard / Frosted; fine-tune with **blur** (0–40 px), **frost** (0–100%) and **backdrop brightness** (darken in dark mode / lighten in light mode, 50 = unchanged).
- **Mica-only geometry**: **card gap** (4–24 px), **header shape** (floating card / flush), and under the floating card **header width** (follow content / custom 480–2400 px).
- **Inner-panel solidity** (30–180%): adjusts the fill of third-party panels inside the composer card that borrow host menu tokens; it is not blur radius.
- **Ground glows**: off by default; when enabled, adjust **strength** (0–200%) and **spread** (100–250%).
- **Live previews**: the ground swatch, code sample and "Show the UI" preview changes and layout immediately.

Measurements and trade-offs (performance, contrast, spacing) live under `docs/` (issues #25 / #31 / #32 / #41).

### Plugin updates

DSH's built-in **Versions** section on the plugin detail page handles updates (DSH `0.2.2-alpha.2` and later): open this plugin's card on the **Plugins** page to check and update. Install locations and manual updates for older builds are covered under **Installation** above.

## Glassmorphism

The plugin adds frosted material to the top bar, sidebar, composer, trajectory view, chat bubbles and
new-session button, with a theme-matched ambient ground and optional soft glows; glass colours always
follow the active Catppuccin flavour. Turning it off restores the official UI exactly, and uninstalling
leaves no residue. Controls are described under **Usage → Glass skin** above.

**Known limits:**

- **Compatibility mode matches material hooks and class-name substrings**, so it cannot tell a surface from a row-level container inside it; new third-party class names can still be hit. Diagnosis, temporary stopgaps and a probe script are in [docs/glass-mis-hits.md](docs/glass-mis-hits.md).
- **Glass needs a see-through base from the host.** The official Web GUI and official desktop shell work; some third-party DSH Desktop builds (as measured on `dsh-plugin-desktop` `2.0.17`; newer builds may differ) force window material or sidebar backgrounds opaque, leaving only a translucent tint. This plugin will not add `!important` overrides over host container structure.
- **Third-party panels inside the composer card have a stacking ceiling**: the card establishes a `z-index: 8` stacking context, so `position: fixed` / `absolute` panels inside it cannot paint above the card. Prefer `createPortal(panel, document.body)` with viewport coordinates; see [docs/issue-41-composer-stacking-trap.md](docs/issue-41-composer-stacking-trap.md). Only with glass on; glass off is exactly upstream.

## Compatibility, permissions and failure bounds

### Compatibility

| Item | Declaration |
|---|---|
| DSH | `>=0.1.7-rc.1` (the settings page uses `dsh-client-ui-primitives`'s `SegmentedControl`, available since `0.1.7-alpha.1`; the legacy `settingsScope` path is kept, but 0.1.5 / 0.1.6 hosts are no longer declared supported) |
| Node.js | `>=20` |
| Profile | `web` (the Web GUI and both desktop shells share this plugin); the desktop profile is `desktop` (declared) |
| Verified versions | Per-release validation and open items live in CHANGELOG and the audit docs under `docs/` |

`dsh.compatibility` (`dsh` / `dshReleases` / `dshOperations`) in `package.json` is the declaration source of truth: it currently lists `0.1.7-rc.1` / `0.2.0-rc.2` / `0.2.1-rc.2` / `0.2.1-rc.3` / `0.2.1-rc.5` (floor `>=0.1.7-rc.1`). Latest adaptation and validation records live in CHANGELOG and `docs/`; store compatibility windows are not a current maintenance target.

Colour coverage is based on `dsh-v0.3.0-rc.1` (`bb6cdc38…`): all 231 `--dsw-*` tokens per scheme are covered; older `0.2.x` records remain in CHANGELOG.

### Permissions and external access

| Category | Purpose | Bound |
|---|---|---|
| File reads | One-off read of the legacy state file `~/.dsh/catppuccin-state.json` for migration | Read-only. `DSH_HOME` comes from `process.env.DSH_HOME`, defaulting to `~/.dsh`; profile directories are no longer probed |
| File writes | Sync the four TUI theme JSONs into `~/.dsh-tui/themes/` (dsh-TUI reads themes only from there; no registration API) | That one directory only; a strict no-op when `~/.dsh-tui` does not exist. Settings themselves are written by DSH's settings service, through its official services |
| Network | None | The plugin makes no network requests and has no telemetry; DSH's built-in plugin version check is host-driven |
| Commands | None | No subprocesses, no shell |
| Credentials | None | No tokens, keys or passwords; only `DSH_HOME` is read |

### Failure bounds

- The plugin itself makes no update-check network requests; a failed built-in host version check only affects the host's Plugins page, never themes or glass.
- If theme registration fails, DSH's own themes keep working; a glass-layer error does not affect the official UI's usability.
- The only install-time script is `prepare` (used locally to build `lib/`). The repository's `scripts/` (screenshots, E2E, changelog generation) are **not published** to npm (`files` excludes them) and never run on install.

## Development

```sh
pnpm install
pnpm build && pnpm test
```

The palette table is generated by `scripts/generate-palettes.mjs` — **never hand-edit** `src/client/palettes.ts`;
CHANGELOG drafts come from `pnpm changelog:gen`. Full commands (lint, typecheck, test:coverage, typedoc,
generators and local link debugging) are in [CONTRIBUTING.md](CONTRIBUTING.md); state-contract migration rules
are in [docs/state-migrations.md](docs/state-migrations.md).

## 🙋 FAQ

- **Q: "Why don't I see the Catppuccin themes in the Appearance row?"**\
  A: The stock Appearance row only lists the built-in light / dark / follow-system preferences. This plugin has its own settings section: open **Settings → Catppuccin** to pick one of the four flavours.
- **Q: "How is my theme choice remembered?"**
  A: It is stored in DSH's official settings; since 0.1.7 it lives in the active profile's `cordis.patch.yml` under this plugin's `config:` section, with `localStorage` as an instant cache and cross-tab sync. Switching browsers, clearing site data, changing ports or opening another desktop instance never loses it, and it restores after restarts; glass switches and knobs persist the same way. Since 0.5.0 the legacy `catppuccin-state.json` is migrated once on first launch and kept as a rollback copy.
- **Q: "In a narrow window the sidebar won't auto-collapse and the main area is squeezed — is that the plugin?"**
  A: No. That is DSH upstream behaviour: below 1024px the sidebar is collapsed by default; a manual toggle expands it to 280px and squeezes the main area. Details: [docs/issue-18-narrow-sidebar.md](docs/issue-18-narrow-sidebar.md).
- **Q: "How do I know if this plugin has a new version?"**
  A: Open this plugin's card on the **Plugins** page and check the built-in **Versions** section (DSH `0.2.2-alpha.2` and later); older desktop builds and manual updates are covered under **Installation** above.
- **Q: "I ran the upgrade but the version did not change (the desktop app still shows the old one)?"**
  A: Most likely pnpm 11's `minimumReleaseAge` (default 24 hours) silently filtered the fresh release out. Name the exact version `@<version>` (pnpm records it in `minimumReleaseAgeExclude` automatically), or add a whole-package exemption in the profile's `pnpm-workspace.yaml` (`minimumReleaseAgeExclude: ['@nonamelego/dsh-catppuccin']`), or wait 24 hours. Confirm with `version` in `node_modules/@nonamelego/dsh-catppuccin/package.json` and the lockfile's `specifier:`.

## 💝 Credits

- [Catppuccin](https://github.com/catppuccin/catppuccin) for the palettes and port templates
- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) for the plugin system
- [DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin)
  for the glass-skin interaction and implementation reference (mica / compatibility modes,
  blur / frost / brightness knobs)

&nbsp;

<p align="center">
	<img src="https://raw.githubusercontent.com/catppuccin/catppuccin/main/assets/footers/gray0_ctp_on_line.svg?sanitize=true" />
</p>

<p align="center">
	Copyright &copy; 2021-present <a href="https://github.com/catppuccin/catppuccin" target="_blank">Catppuccin Org</a>
</p>

<p align="center">
	<a href="https://github.com/catppuccin/catppuccin/blob/main/LICENSE"><img src="https://img.shields.io/static/v1.svg?style=for-the-badge&label=License&message=MIT&logoColor=d9e0ee&colorA=363a4f&colorB=b7bdf8"/></a>
</p>
