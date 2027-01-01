<div align="center">
  <img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/icon.png" width="96" alt="Catppuccin for DeepSeek Harness" />
  <h1>Catppuccin for DeepSeek Harness</h1>
  <p>Catppuccin colour themes &amp; toggleable glassmorphism skin for <a href="https://github.com/deepseek-ai/deepseek-harness">DeepSeek Harness</a></p>

  <p>
    <a href="https://www.npmjs.com/package/@nonamelego/dsh-catppuccin"><img src="https://img.shields.io/npm/v/@nonamelego/dsh-catppuccin?style=for-the-badge&logo=npm&logoColor=cad3f5&labelColor=363a4f&color=a6da95" alt="npm version" /></a>
    <a href="https://www.npmjs.com/package/@nonamelego/dsh-catppuccin"><img src="https://img.shields.io/npm/dt/@nonamelego/dsh-catppuccin?style=for-the-badge&logo=npm&logoColor=cad3f5&labelColor=363a4f&color=f5a97f" alt="npm downloads" /></a>
    <a href="https://github.com/NoNameLeGo/dsh-catppuccin-theme/stargazers"><img src="https://img.shields.io/github/stars/NoNameLeGo/dsh-catppuccin-theme?style=for-the-badge&logo=github&logoColor=cad3f5&labelColor=363a4f&color=b7bdf8" alt="GitHub stars" /></a>
    <a href="https://github.com/NoNameLeGo/dsh-catppuccin-theme/blob/main/LICENSE"><img src="https://img.shields.io/github/license/NoNameLeGo/dsh-catppuccin-theme?style=for-the-badge&labelColor=363a4f&color=8aadf4" alt="MIT License" /></a>
  </p>

  <p>
    <a href="README.md">简体中文</a> · <strong>English</strong>
  </p>

  <p>
    <a href="#features">Features</a> ·
    <a href="#installation">Installation</a> ·
    <a href="#usage">Usage</a> ·
    <a href="#previews">Previews</a> ·
    <a href="#faq">FAQ</a>
  </p>
</div>

<p align="center">
  <img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/combined.png" width="100%" alt="DeepSeek Harness under the four Catppuccin flavours" />
</p>

<details>
<summary>🪟 Preview glassmorphism skin (Mica mode) · Latte &amp; Mocha</summary>

<p align="center">
  <img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-combined.png" width="100%" alt="Glassmorphism preview · Latte & Mocha" />
</p>

</details>

## Features

- 🎨 **Four Catppuccin flavours**: **Latte** (light) and **Frappé / Macchiato / Mocha** (dark), with optional **follow system light/dark** switching.
- 🪟 **Toggleable Glassmorphism**: Choose between **Mica** (floating frosted cards) and **Compatibility** (stock layout + local frosted layers), with three presets and fine-grained sliders — turn it off to restore the stock UI cleanly.
- 🖥️ **All clients in one package**: Works across the **Web GUI**, **Desktop apps** (official and community shells), and **[dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI)**.
- 🛠️ **Customizable**: Switch code highlight styles (default / italic comments) and override individual `--dsw-*` CSS tokens; all settings persist across restarts.
- 🌐 **7 languages & local-only**: Chinese, English, Japanese, Korean, Spanish, French, and German. Zero network requests or telemetry.

## Installation

> Requirements: DeepSeek Harness `>= 0.1.7-rc.1` (Node.js `>= 20`)

### Official Desktop App (DeepSeek Harness)

Open the **Plugins** page → **Add plugin** → enter `@nonamelego/dsh-catppuccin`, then restart the app when prompted.

### Web GUI (`dsh web`)

```sh
dsh plugin --profile web add @nonamelego/dsh-catppuccin
```

Restart `dsh web` after installation (replace `web` with your profile name if using another profile).

### Community Desktop App ([DSH Desktop](https://github.com/anywhere-labs/dsh-desktop))

Run the following command inside the app's built-in **terminal**, then restart the app:

```sh
dsh plugin --profile desktop add @nonamelego/dsh-catppuccin
```

> Note: The `desktop` profile is managed exclusively by the Electron app — do not manage it with the global `dsh` CLI in a system terminal.

### [dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI) (Terminal)

```sh
dsh plugin --profile dsh-tui add @nonamelego/dsh-catppuccin
```

Launch dsh-TUI and run `/theme` to pick a Catppuccin flavour. If this plugin is already installed in your Web GUI and `~/.dsh-tui` exists, themes sync automatically without a second install.

### Updating

**In the app (desktop / Web GUI)**: open this plugin's card on the **Plugins** page and use the built-in **Versions** section to check for and install updates (requires DSH `>= 0.2.2-alpha.2`), then restart.

**Web GUI from the command line**:

```sh
dsh plugin --profile web update @nonamelego/dsh-catppuccin
```

`update` only moves within the range saved in package.json: it works for installs made with `dsh plugin … add` (a `^` range). Installs from the plugin page / market are pinned to an exact version (e.g. `0.7.4`), and crossing a minor (`0.7 → 0.8`) needs `dsh plugin --profile web update --latest @nonamelego/dsh-catppuccin` (or `dsh plugin --profile web add @nonamelego/dsh-catppuccin@latest`). Restart `dsh web` afterwards; a release published less than 24 hours ago may be skipped by pnpm's `minimumReleaseAge` — see [FAQ](#faq).

<details>
<summary>More options: Install from GitHub / Manual update for older desktop builds</summary>

- **Install from GitHub**:
  - Web GUI: `dsh plugin --profile web add https://github.com/NoNameLeGo/dsh-catppuccin-theme` (if pnpm asks to allow build scripts, add this package to `allowBuilds` in the profile's `pnpm-workspace.yaml` and re-run).
  - Official Desktop: paste `https://github.com/NoNameLeGo/dsh-catppuccin-theme` directly in the plugin UI.
  - Community Desktop: run the command above with `--profile desktop` in the app's built-in terminal.
- **Manual update for older desktop builds (embedded DSH `< 0.2.2-alpha.2`)**:
  - Official Desktop: remove the plugin in the plugin UI, reinstall `@nonamelego/dsh-catppuccin`, and restart.
  - Community Desktop: run `dsh plugin --profile desktop add @nonamelego/dsh-catppuccin@latest` in the app terminal and restart.
- **dsh-TUI custom themes**: `~/.dsh-tui/themes/catppuccin-*.json` files are overwritten on sync; rename a copy if you want to customize it.

</details>

## Usage

### Switching Themes

1. Open **Settings → Catppuccin** (on DSH `>= 0.2.0-rc.2`, the same settings also appear on this plugin's detail card under **Plugins**).
2. Pick **Latte / Frappé / Macchiato / Mocha**.
3. Optionally enable **Follow system light/dark** (uses Latte on light mode and your chosen dark flavour on dark mode, Mocha by default).
4. Pick **Turn off (official theme)** at any time to restore your previous official theme setting.

### Glassmorphism

Go to **Settings → Catppuccin → Glass** and toggle the master switch (turning it off restores the stock UI completely):

- **Mica mode**: Turns the top bar, sidebar, chat bubbles, and composer into floating frosted cards, with adjustable card gap, header shape (floating card / flush), and header width.
- **Compatibility mode**: Keeps the stock layout and applies frosted glass only to the composer card and floating layers — lighter on performance and safer with third-party plugins.
- **Presets & tuning**: Pick from **Clear / Standard / Frosted**, fine-tune blur, frost, backdrop brightness, and optional ground glows, with live in-place previews.

### Advanced Customization

- **Code highlight style**: Switch between default and italic comments.
- **Custom token overrides**: Expand the overrides section to customize individual `--dsw-*` variables (clear a value to remove the override); saved automatically with your flavour.

<details>
<summary>Known glassmorphism limits (troubleshooting & third-party plugins)</summary>

- **Compatibility mode mis-hits**: Compatibility mode matches class-name substrings; see [docs/glass-mis-hits.md](docs/glass-mis-hits.md) if a third-party component gets styled unexpectedly.
- **Opaque third-party desktop shells**: Frosted glass requires a see-through host background; some community desktop builds paint opaque window/sidebar fills, which reduces the effect to a translucent tint.
- **Floating panels inside the composer card**: When glass is enabled, the composer card creates a `z-index: 8` stacking context; third-party overlays should render via `createPortal` to `document.body`. See [docs/issue-41-composer-stacking-trap.md](docs/issue-41-composer-stacking-trap.md).

</details>

## Previews

<details>
<summary>🌻 Latte (light)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/latte.png" alt="Latte preview" />
</details>

<details>
<summary>🪴 Frappé (dark)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/frappe.png" alt="Frappé preview" />
</details>

<details>
<summary>🌺 Macchiato (dark)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/macchiato.png" alt="Macchiato preview" />
</details>

<details>
<summary>🌿 Mocha (dark)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/mocha.png" alt="Mocha preview" />
</details>

<details>
<summary>🪟 Glassmorphism · Latte (light)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-latte.png" alt="Latte glass preview" />
</details>

<details>
<summary>🪟 Glassmorphism · Mocha (dark)</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-mocha.png" alt="Mocha glass preview" />
</details>

## FAQ

**Why don't I see Catppuccin themes in the official Appearance row?**

The stock Appearance row only lists built-in light/dark options. Use the dedicated **Settings → Catppuccin** section instead.

**I ran an update, but the plugin stayed on the old version?**

pnpm 11's default 24-hour cooldown (`minimumReleaseAge`) may filter out newly published releases. Install with an exact version (e.g. `@nonamelego/dsh-catppuccin@0.7.6`) or retry after 24 hours.

**Glassmorphism feels laggy or breaks a third-party popup?**

Switch to **Compatibility mode**, or toggle Glass off to restore the stock UI cleanly.

**Will my preferences be lost, or leave styles behind after uninstalling?**

No — preferences are persisted via DSH's official settings service and survive restarts; turning off or uninstalling restores the official UI with no residue.

## Development & Credits

```sh
pnpm install && pnpm build && pnpm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for full development commands, palette generation, and local debugging, and [CHANGELOG.md](CHANGELOG.md) for release notes.

Thanks to:

- [Catppuccin](https://github.com/catppuccin/catppuccin) — official palettes and port template
- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) — plugin system and host app
- [DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin) — glassmorphism interaction and implementation reference

<p align="center">
  <img src="https://raw.githubusercontent.com/catppuccin/catppuccin/main/assets/footers/gray0_ctp_on_line.svg?sanitize=true" alt="" />
</p>

<p align="center">
  Released under the <a href="LICENSE">MIT License</a>.
</p>
