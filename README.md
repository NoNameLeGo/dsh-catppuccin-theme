<div align="center">
  <img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/icon.png" width="96" alt="Catppuccin for DeepSeek Harness" />
  <h1>Catppuccin for DeepSeek Harness</h1>
  <p>为 <a href="https://github.com/deepseek-ai/deepseek-harness">DeepSeek Harness</a> 打造的 Catppuccin 四色主题与一键玻璃质感（Glassmorphism）插件</p>

  <p>
    <a href="https://www.npmjs.com/package/@nonamelego/dsh-catppuccin"><img src="https://img.shields.io/npm/v/@nonamelego/dsh-catppuccin?style=for-the-badge&logo=npm&logoColor=cad3f5&labelColor=363a4f&color=a6da95" alt="npm version" /></a>
    <a href="https://www.npmjs.com/package/@nonamelego/dsh-catppuccin"><img src="https://img.shields.io/npm/dt/@nonamelego/dsh-catppuccin?style=for-the-badge&logo=npm&logoColor=cad3f5&labelColor=363a4f&color=f5a97f" alt="npm downloads" /></a>
    <a href="https://github.com/NoNameLeGo/dsh-catppuccin-theme/stargazers"><img src="https://img.shields.io/github/stars/NoNameLeGo/dsh-catppuccin-theme?style=for-the-badge&logo=github&logoColor=cad3f5&labelColor=363a4f&color=b7bdf8" alt="GitHub stars" /></a>
    <a href="https://github.com/NoNameLeGo/dsh-catppuccin-theme/blob/main/LICENSE"><img src="https://img.shields.io/github/license/NoNameLeGo/dsh-catppuccin-theme?style=for-the-badge&labelColor=363a4f&color=8aadf4" alt="MIT License" /></a>
  </p>

  <p>
    <strong>简体中文</strong> · <a href="README.en.md">English</a>
  </p>

  <p>
    <a href="#特性">特性</a> ·
    <a href="#快速安装">快速安装</a> ·
    <a href="#使用指南">使用指南</a> ·
    <a href="#效果预览">效果预览</a> ·
    <a href="#常见问题">常见问题</a>
  </p>
</div>

<p align="center">
  <img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/combined.png" width="100%" alt="Catppuccin 四套主题在 DeepSeek Harness 中的效果对比" />
</p>

<details>
<summary>🪟 展开查看玻璃质感（云母模式）对比预览 · Latte &amp; Mocha</summary>

<p align="center">
  <img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-combined.png" width="100%" alt="玻璃质感效果对比 · Latte & Mocha" />
</p>

</details>

## 特性

- 🎨 **4 款官方 Catppuccin 配色**：内置 **Latte**（浅色）与 **Frappé / Macchiato / Mocha**（深色），支持**跟随系统深浅色**自动切换。
- 🪟 **一键玻璃质感（Glassmorphism）**：提供**云母模式**（悬浮磨砂卡片）与**兼容模式**（保留原生布局 + 局部磨砂），内置三档预设与精细微调；关闭即可无痕还原原生界面。
- 🖥️ **全端适配**：一套插件同时支持 **Web GUI**、**桌面客户端**（官方版 / 社区版）和 **[dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI)** 终端。
- 🛠️ **个性定制**：支持代码高亮注释斜体切换与 `--dsw-*` 自定义颜色变量覆盖，所有偏好自动保存、重启不丢。
- 🌐 **多语言 & 纯本地运行**：支持中 / 英 / 日 / 韩 / 西 / 法 / 德 7 种界面语言，无任何网络请求或数据上报。

## 快速安装

> 环境要求：DeepSeek Harness `>= 0.1.7-rc.1`（Node.js `>= 20`）

### 官方桌面版（DeepSeek Harness 客户端）

打开应用内的 **插件** 页面 → **添加插件** → 输入包名 `@nonamelego/dsh-catppuccin` 安装，完成后按提示重启应用即可。

### Web 版（`dsh web`）

```sh
dsh plugin --profile web add @nonamelego/dsh-catppuccin
```

安装完成后重启 `dsh web` 即可生效（其他 profile 将命令中的 `web` 改为对应名称）。

### 社区桌面版（[DSH Desktop](https://github.com/anywhere-labs/dsh-desktop)）

在应用内置的 **终端** 中执行以下命令，安装完成后重启应用：

```sh
dsh plugin --profile desktop add @nonamelego/dsh-catppuccin
```

> 提示：`desktop` profile 由桌面端独占管理，请勿在系统终端中使用全局 `dsh` 命令操作。

### [dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI)（终端版）

```sh
dsh plugin --profile dsh-tui add @nonamelego/dsh-catppuccin
```

安装后启动 dsh-TUI，输入 `/theme` 即可选择 Catppuccin 主题。若已在 Web GUI 中安装本插件且存在 `~/.dsh-tui` 目录，主题会自动同步，无需重复安装。

### 更新插件

**应用内（桌面版 / Web GUI）**：在 **插件** 页面打开本插件卡片，用内置的 **「版本」** 区检查并一键更新（需 DSH `>= 0.2.2-alpha.2`），更新后重启生效。

**Web 版命令行**：

```sh
dsh plugin --profile web update @nonamelego/dsh-catppuccin
```

该命令只在 package.json 的版本范围内升级：用 `dsh plugin … add` 装的（`^` 范围）够用；从插件页 / 市场装的是精确版本（如 `0.7.4`），或要跨 minor（`0.7 → 0.8`）时，改用 `dsh plugin --profile web update --latest @nonamelego/dsh-catppuccin`（或 `dsh plugin --profile web add @nonamelego/dsh-catppuccin@latest`）。更新后重启 `dsh web`；刚发布未满 24 小时的版本可能被 pnpm 的 `minimumReleaseAge` 跳过，见 [常见问题](#常见问题)。

<details>
<summary>更多方式：从 GitHub 安装 / 旧版桌面端手动更新</summary>

- **从 GitHub 源码安装**：
  - Web 版：`dsh plugin --profile web add https://github.com/NoNameLeGo/dsh-catppuccin-theme`（若 pnpm 提示允许构建脚本，按提示将本包加入 profile 的 `pnpm-workspace.yaml` 的 `allowBuilds` 后重跑一次即可）。
  - 官方桌面版：在插件界面直接填写 Git 地址 `https://github.com/NoNameLeGo/dsh-catppuccin-theme`。
  - 社区桌面版：在应用内置终端将上面命令中的 `--profile web` 改为 `--profile desktop`。
- **旧版桌面端手动更新（内置 DSH 低于 `0.2.2-alpha.2`）**：
  - 官方桌面版：在插件界面卸载本插件后，重新按包名 `@nonamelego/dsh-catppuccin` 安装并重启。
  - 社区桌面版：在应用内置终端运行 `dsh plugin --profile desktop add @nonamelego/dsh-catppuccin@latest` 并重启。
- **dsh-TUI 自定义提醒**：`~/.dsh-tui/themes/catppuccin-*.json` 会随插件更新自动覆盖；如需自行修改配色，请重命名另存。

</details>

## 使用指南

### 切换主题

1. 打开 **设置 → Catppuccin**（DSH `>= 0.2.0-rc.2` 也可在 **插件** 页点击本插件卡片直接配置）。
2. 在 **主题** 中选择 **Latte / Frappé / Macchiato / Mocha**。
3. 如需自动切换日夜模式，可开启 **跟随系统深色/浅色**（浅色用 Latte，深色用你选择的风味，默认 Mocha）。
4. 选择 **关闭（官方主题）** 即可随时恢复启用前的官方主题偏好。

### 开启玻璃质感

前往 **设置 → Catppuccin → 玻璃质感**，打开总开关即可体验磨砂玻璃效果（关闭后完全恢复原生界面）：

- **云母模式（Mica）**：顶栏、侧边栏、聊天气泡与输入框呈悬浮磨砂卡片，可微调卡片间距、顶栏形态（悬浮卡 / 贴边）与顶栏宽度。
- **兼容模式**：保留原生界面排版，仅对输入框与浮层添加磨砂效果，开销更低，适合性能敏感或第三方插件较多的场景。
- **预设与细调**：内置 **清透 / 标准 / 磨砂** 三档预设，支持微调模糊度、磨砂度、背景亮度及可选的地面光斑，并可就地实时预览。

### 进阶定制

- **代码高亮风格**：可在「默认」与「注释斜体」两套代码高亮样式间切换。
- **自定义覆盖**：展开折叠区后可按 `--dsw-* 变量: 值` 覆写单个配色变量（清空值即删除），随风味自动持久保存。

<details>
<summary>玻璃质感已知边界（进阶排查 / 第三方插件适配）</summary>

- **兼容模式样式误命中**：兼容模式依赖类名子串匹配，偶发命中新第三方插件容器时可参考 [docs/glass-mis-hits.md](docs/glass-mis-hits.md)。
- **部分第三方桌面壳底色不透明**：磨砂效果依赖宿主透明背景，部分社区桌面版本若将窗口或侧栏刷成不透明底色，玻璃会退化为半透明叠色。
- **输入卡内第三方浮层层叠**：开启玻璃时输入卡会创建 `z-index: 8` 层叠上下文，第三方浮层建议使用 `createPortal` 挂载至 `document.body`，详见 [docs/issue-41-composer-stacking-trap.md](docs/issue-41-composer-stacking-trap.md)。

</details>

## 效果预览

<details>
<summary>🌻 Latte（浅色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/latte.png" alt="Latte 主题预览" />
</details>

<details>
<summary>🪴 Frappé（深色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/frappe.png" alt="Frappé 主题预览" />
</details>

<details>
<summary>🌺 Macchiato（深色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/macchiato.png" alt="Macchiato 主题预览" />
</details>

<details>
<summary>🌿 Mocha（深色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/mocha.png" alt="Mocha 主题预览" />
</details>

<details>
<summary>🪟 玻璃质感 · Latte（浅色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-latte.png" alt="Latte 玻璃质感预览" />
</details>

<details>
<summary>🪟 玻璃质感 · Mocha（深色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-mocha.png" alt="Mocha 玻璃质感预览" />
</details>

## 常见问题

**为什么在官方「外观」设置里看不到 Catppuccin 主题？**

官方「外观」行仅列出内置的浅色 / 深色选项。请打开独立分区 **设置 → Catppuccin** 进行切换。

**运行更新后版本号没有变化（重启后仍是旧版）？**

多半是 pnpm 11 默认的 24 小时新版本冷却机制（`minimumReleaseAge`）过滤了刚发布的新版。安装时指定精确版本号（如 `@nonamelego/dsh-catppuccin@0.7.6`），或等待 24 小时后重试即可。

**开启玻璃质感后画面变卡，或第三方插件弹窗显示异常？**

建议切到 **兼容模式**，或直接关闭玻璃开关即可无痕恢复原生界面。

**配置会丢失吗？卸载会有残留吗？**

主题与玻璃设置均由 DSH 官方设置服务自动保存，换浏览器或重启均不会丢失；关闭或卸载后不会留下样式残留。

## 参与开发与致谢

```sh
pnpm install && pnpm build && pnpm test
```

完整开发命令、配色生成与本地调试方式见 [CONTRIBUTING.md](CONTRIBUTING.md)，更新日志见 [CHANGELOG.md](CHANGELOG.md)。

感谢以下项目与社区：

- [Catppuccin](https://github.com/catppuccin/catppuccin) — 官方色板与主题模板
- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) — 插件体系与宿主框架
- [DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin) — 玻璃质感交互与实现参考

<p align="center">
  <img src="https://raw.githubusercontent.com/catppuccin/catppuccin/main/assets/footers/gray0_ctp_on_line.svg?sanitize=true" alt="" />
</p>

<p align="center">
  Released under the <a href="LICENSE">MIT License</a>.
</p>
