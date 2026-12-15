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

**中文** | [English](README.en.md)

## 目录

<p align="center">
	<a href="#简介">简介</a> ·
	<a href="#特性">特性</a> ·
	<a href="#预览">预览</a> ·
	<a href="#安装">安装</a> ·
	<a href="#使用">使用</a> ·
	<a href="#玻璃拟态glassmorphism">玻璃拟态</a> ·
	<a href="#兼容性权限与失败边界">兼容性</a> ·
	<a href="#开发">开发</a> ·
	<a href="#-常见问题">🙋 常见问题</a> ·
	<a href="#-致谢">💝 致谢</a>
</p>

<p align="center">
	<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/combined.png" width="100%" alt="Catppuccin 四主题下的 DeepSeek Harness"/>
</p>

<details>
<summary> 关键字高亮 · Latte &amp; Mocha</summary>

<p align="center">
	<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-combined.png" width="100%" alt="玻璃质感 · Latte & Mocha"/>
</p>

</details>

## 简介

[DeepSeekRuntime](https://github.com/deepseek-ai/deepseek-harness) 的
[Catppuccin](https://github.com/catppuccin/catppuccin) 主题插件——一个包同时适配 **Web GUI**
（`dsh web`）、**桌面版**（官方 Electron 壳 `apps/desktop` 与社区 DSH Desktop，共用
`desktop` profile）与 **[dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI)** 终端。

内置 **Latte / Frappé / Macchiato / Mocha** 四个主题，并有一套可在设置里一键开关的
**玻璃质感（Glassmorphism）**皮肤；主题、玻璃与自定义偏好自动持久化，重启后恢复。

## 特性

- 🎨 **四个主题**：Latte（浅色）与 Frappé / Macchiato / Mocha（深色），接入官方主题系统，覆盖整套 `--dsw-*` 配色。
- ⚙️ **独立设置分区**（**设置 → Catppuccin**）：主题与玻璃偏好在这里切换，自动保存、重启恢复。
- 🔧 **自定义 token 覆盖**：以 `--dsw-*: 值` 逐条覆盖单个 token，与所选风味一起持久保存。
- 🖍️ **代码高亮风格**：默认 / 注释斜体（`italic-comments`）两套 shiki 风格。
- 🪟 **玻璃质感**：云母（悬浮磨砂卡）与兼容（原版排版 + 局部玻璃）双模式；提供三档预设、模糊 / 磨砂 / 亮度滑条、卡片间距、顶栏形态与宽度、卡内浮层实度、可选地面光斑与就地预览。
- 💬 **反馈与支持**：设置分区与插件详情页附 GitHub Issue / Star 链接。
- 🌐 **七语文案**：中 / 英 / 日 / 韩 / 西 / 法 / 德，跟随系统语言。
- 💻 **[dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI) 终端主题**：同一安装包把四套主题同步到 `~/.dsh-tui/themes/`。

## 预览

四个主题在 DeepSeek Harness 中的实际效果（截图来自本地 GUI，文首大图为四主题斜切合成）：

<details>
<summary>🌻 Latte（浅色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/latte.png"/>
</details>
<details>
<summary>🪴 Frappé（深色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/frappe.png"/>
</details>
<details>
<summary>🌺 Macchiato（深色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/macchiato.png"/>
</details>
<details>
<summary>🌿 Mocha（深色）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/mocha.png"/>
</details>

### 玻璃质感（Mica 云母模式）

同一会话在浅色（Latte）与深色（Mocha）下的磨砂玻璃效果：顶栏、侧边栏、
聊天气泡与输入框都是玻璃卡片，消息滚过页面边缘时被柔化
（截图来自本地 GUI）：

<details>
<summary>🌻 Latte（浅色玻璃）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-latte.png"/>
</details>
<details>
<summary>🌿 Mocha（深色玻璃）</summary>
<img src="https://raw.githubusercontent.com/NoNameLeGo/dsh-catppuccin-theme/main/assets/previews/glass-mocha.png"/>
</details>

## 安装

### 方式一：从 npm 安装（推荐）

```sh
dsh plugin --profile web add @nonamelego/dsh-catppuccin
```

装完重启 `dsh web` 即可，`dsh plugin` 会自动把它加进 profile 的 bundles。
其他 profile 把命令里的 `web` 换成对应名字即可（如 `headless`）。

**桌面版**：官方桌面壳与社区桌面壳都读**同一个 profile** `$DSH_HOME/profiles/desktop`，但
**两者的安装方式不同、也不通用**；升级自 DSH `0.2.2-alpha.2` 起都可在插件详情页内置的「版本」区完成，
更早的版本需要手动安装（见下方注释）——安装时按你用的壳选一列：

| | 官方桌面壳（[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 客户端） | 社区桌面壳（[DSH Desktop](https://github.com/anywhere-labs/dsh-desktop)） |
|---|---|---|
| **安装** | 应用内的**插件界面** → 添加插件 → 填包名 `@nonamelego/dsh-catppuccin`（也接受 Git 地址 / 压缩包 / 本地路径） | 在打开的 **终端**里执行命令：<br>`dsh plugin --profile desktop add @nonamelego/dsh-catppuccin` |
| **升级** | 在**插件**页进入本插件详情页，用内置的「版本」区检查并更新（DSH ≥ `0.2.2-alpha.2`）；按提示重启应用 | 同上：在**插件**页进入本插件详情页，用内置的「版本」区检查并更新；旧版本见下方注释手动更新 |
| 谁执行 pnpm | 应用自带的 pnpm | 应用自带的 pnpm |

安装或更新改完，按提示**重启桌面应用**加载新版本。

> ⚠️ **手动安装/更新时两列别混用**：官方壳的插件界面不执行命令；社区壳的手动安装命令对官方壳也不适用。
> 另外，**系统 PATH 上那个普通 `dsh` 两个壳都管不了 `desktop`**——上游把 `desktop` 当自己保留的
> profile，会直接报 `error: profile "desktop" is managed exclusively by the Electron application`。
> 想用 CLI 管就用别的 profile 名（`web`、`headless`、`dsh-tui`）。

> 📌 **旧版桌面端需手动更新**：内置的插件更新检查是 DSH `0.2.2-alpha.2` 才加入的。**内置 DSH 低于 `0.2.2-alpha.2` 的版本**（没有官方内置插件更新检查的版本；最后一个无此检查的 DSH 版本是 `0.2.1-rc.5`）要手动安装新版本——官方壳在插件界面里先删除本插件、再按包名 `@nonamelego/dsh-catppuccin` 重新安装；社区壳在应用终端执行 `dsh plugin --profile desktop add @nonamelego/dsh-catppuccin@latest`；装完重启应用。

> 桌面支持以 **官方 Web + 官方 desktop** 为维护核心，社区壳保持兼容。

### 方式二：从仓库安装

```sh
dsh plugin --profile web add https://github.com/NoNameLeGo/dsh-catppuccin-theme
```

从 git 安装时 pnpm 可能要求允许构建脚本——按 pnpm 的提示把对应包加进 profile
`pnpm-workspace.yaml` 的 `allowBuilds` 后重跑一次即可。

桌面版同理，但按上面的表走：**官方壳**在插件界面里直接填 Git 地址；**社区壳**把这条命令的
`dsh plugin --profile web add …` 换成 `dsh plugin --profile desktop add …`。

### **[dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI)**（终端版）主题

先把第三方终端前端 [dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI) 装进 `dsh-tui` profile，再装本包：

```sh
dsh plugin --profile dsh-tui add @nonamelego/dsh-catppuccin
```

包内的 `dsh-catppuccin-tui-themes` 会在启动时把四套主题 JSON 同步到 `~/.dsh-tui/themes/`；
之后启动 dsh-TUI，用 `/theme` 选择 Catppuccin 风味即可。Web GUI 也装有本插件时，只要该目录存在
就会自动同步，无需重复安装。也可以手动复制 `themes/*.json`，但不会随版本更新。
⚠️ `catppuccin-*.json` 归本插件所有、同步会覆盖；想自定义请改名另存。

## 使用

1. 打开 `dsh web` 输出的地址，或直接打开桌面应用。
2. 打开 **设置 → Catppuccin**（独立分区）。
3. 在 **主题** 里选择 Latte / Frappé / Macchiato / Mocha。
4. 可打开 **跟随系统深色/浅色**：浅色用 Latte，深色用所选风味（默认 Mocha），随系统深浅色切换，原生标题栏与窗口按钮也一起变。
5. 选择 **关闭（官方主题）** 回到启用前的官方偏好（浅色 / 深色 / 跟随系统），不是强制重置。

> **另一处入口**：在 **插件** 页点开本插件卡片，也会显示同一组设置（需 DSH ≥ `0.2.0-rc.2` 的插件详情页）；两处读写同一份偏好。

### 代码高亮与自定义覆盖

- **代码高亮风格**：默认 / **注释斜体**（italic-comments）——只影响代码块与 diff 的 shiki 高亮配色。
- **自定义覆盖**（折叠区，按钮上显示已有条数）：按「`--dsw-* 变量: 值`」逐条覆盖单个 token，
  例如 `--dsw-static-blue-500` → `#89b4fa`。**键名**失焦生效（必须以 `--` 开头，否则该条会被丢弃）；
  **值**同样失焦生效、**清空值即删除该条**；✕ 删除整行。覆盖持久保存，与所选风味一起生效。

### 玻璃质感

在 **设置 → Catppuccin → 玻璃质感** 中控制：

- **总开关与模式**：开启后顶栏、侧边栏、输入框、轨迹视图、聊天气泡与新会话按钮换成磨砂材质；关闭即完全还原原生界面。**云母**是悬浮磨砂卡片，**兼容模式**保留原版排版、只给输入卡与浮层上玻璃（命中面更小，性能敏感时优先）。
- **预设**：清透 / 标准 / 磨砂三档；可再用**模糊度**（0–40 px）、**磨砂度**（0–100%）和**背景亮度**（深色压暗 / 浅色提亮，50 为原样）微调。
- **仅云母的几何项**：**卡片间距**（4–24 px）、**顶栏形态**（悬浮卡 / 贴边）、悬浮卡下的**顶栏宽度**（跟随正文 / 自定义 480–2400 px）。
- **卡内浮层实度**（30–180%）：调整输入卡内借用宿主菜单 token 的第三方面板填充，不是模糊半径。
- **地面光斑**：默认关；开启后可调**强度**（0–200%）与**范围**（100–250%）。
- **就地预览**：地面样本条、代码样本与「看一眼主界面」会即时展示效果。

各项实测与取舍（性能、对比度、间距等）见 `docs/` 下的 issue #25 / #31 / #32 / #41 等文档。

### 插件更新

由 DSH 的**插件详情页内置「版本」区**负责（`0.2.2-alpha.2` 起）：在 **插件** 页打开本插件卡片即可检查并更新。安装位置与旧版手动更新方式见上面「安装」部分。

## 玻璃拟态（Glassmorphism）

本插件给顶栏、侧边栏、输入框、轨迹视图、聊天气泡与新会话按钮加磨砂材质，地面随主题生成同色系渐变与可选柔光斑；玻璃颜色始终跟随当前 Catppuccin 风味。关闭开关即完全还原官方界面，卸载不留残留。控件的使用见上面「使用 → 玻璃质感」。

**已知边界：**

- **兼容模式靠材质钩子与类名子串匹配**，无法区分「面」和「面里的行级容器」；新第三方类名仍可能被误命中。排查、临时止血与探针脚本见 [docs/glass-mis-hits.md](docs/glass-mis-hits.md)。
- **玻璃需要宿主提供可透出的底色**。官方 Web 与官方桌面正常；部分第三方 DSH Desktop 版本（截至 `dsh-plugin-desktop` `2.0.17` 的实测，之后可能变化）会把窗口材质或侧栏底刷成不透明，此时玻璃只表现为半透明叠色。本插件不为此加 `!important` 覆写宿主容器结构。
- **输入卡内的第三方浮层有层叠上限**：输入卡建立 `z-index: 8` 的层叠上下文，卡内 `position: fixed` / `absolute` 面板最高只能到卡层。首选 `createPortal(panel, document.body)` + 视口定位；详见 [docs/issue-41-composer-stacking-trap.md](docs/issue-41-composer-stacking-trap.md)。仅玻璃开启时存在，关玻璃 = 上游原样。

## 兼容性、权限与失败边界

### 兼容范围

| 项 | 声明 |
|---|---|
| DSH | `>=0.1.7-rc.1`（设置页使用 `dsh-client-ui-primitives` 的 `SegmentedControl`，自 `0.1.7-alpha.1` 起提供；旧 `settingsScope` 通道代码保留，但 0.1.5 / 0.1.6 宿主不再声明支持） |
| Node.js | `>=20` |
| Profile | `web`（Web GUI 与两个桌面壳共用本插件）；桌面端默认 profile 名为 `desktop`（已声明） |
| 已验证版本 | 逐版验证与遗留项见 CHANGELOG 与 `docs/` 下的审计文档 |

`package.json` 的 `dsh.compatibility`（`dsh` / `dshReleases` / `dshOperations`）是兼容声明的真源：
当前声明 `0.1.7-rc.1` / `0.2.0-rc.2` / `0.2.1-rc.2` / `0.2.1-rc.3` / `0.2.1-rc.5`（兼容下限 `>=0.1.7-rc.1`）。
最新适配与验证记录见 CHANGELOG 与 `docs/` 审计；商城兼容窗口不作为当前维护目标。

色彩覆盖以 `dsh-v0.3.0-rc.1`（`bb6cdc38…`）的 `design-platform.css` 为基线：每方案 231 个 `--dsw-*` token 全覆盖；旧版 `0.2.x` 的覆盖记录保留在 CHANGELOG 中。

### 权限与外部访问

| 类别 | 用途 | 边界 |
|---|---|---|
| 文件读 | 一次性读取旧状态文件 `~/.dsh/catppuccin-state.json` 做迁移 | 只读；`DSH_HOME` 取自 `process.env.DSH_HOME`，缺省 `~/.dsh`；不再探测 profile 目录 |
| 文件写 | 把四套 TUI 主题 JSON 同步到 `~/.dsh-tui/themes/`（dsh-TUI 只从该目录读主题，无注册 API） | 只写这一个目录；`~/.dsh-tui` 不存在时是严格 no-op。设置本身由 DSH 的 settings 服务写入，插件只经官方服务读写 |
| 网络 | 无 | 插件自身不发网络请求、无遥测；DSH 内置的插件版本检查由宿主发起 |
| 命令 | 无 | 不执行任何子进程 / shell |
| 凭据 | 无 | 不读取任何 token、key、密码；仅读 `DSH_HOME` |

### 失败边界

- 插件自身无更新检查网络请求；DSH 内置的版本检查失败只影响宿主的插件页，不影响主题与玻璃。
- 主题注册失败时 DSH 自身主题照常可用；玻璃层异常不影响官方界面可用。
- 安装期只执行 `prepare`（本地用它构建 `lib/`）。仓库里的 `scripts/`（截图、E2E、changelog 生成）**不随 npm 包发布**（`files` 不含 `scripts`），也不会在安装时执行。

## 开发

```sh
pnpm install
pnpm build && pnpm test
```

配色表由 `scripts/generate-palettes.mjs` 生成，**不要手改** `src/client/palettes.ts`；
CHANGELOG 草稿由 `pnpm changelog:gen` 产出。完整命令（lint、typecheck、test:coverage、typedoc、
生成器与本地 link 调试）见 [CONTRIBUTING.md](CONTRIBUTING.md)；状态契约迁移约定见
[docs/state-migrations.md](docs/state-migrations.md)。

## 🙋 常见问题

- Q: **_"为什么外观行里看不到 Catppuccin 主题？"_**\
  A: 官方外观行只列出内置的浅色/深色/跟随系统偏好。本插件有自己的独立设置分区：打开 **设置 → Catppuccin** 即可选择四个风味。
- Q: **_"我的主题选择是怎么记住的？"_**
  A: 保存在 DSH 官方设置中；0.1.7 起落在当前 profile 的 `cordis.patch.yml` 里本插件的 `config:` 段，`localStorage` 只做即时缓存与多标签同步。因此换浏览器、清站点数据、换端口或再开一个桌面实例都不会丢，重启自动恢复；玻璃开关与各旋钮同样持久化。0.5.0 起旧版 `catppuccin-state.json` 会在首次启动时一次性迁移，原文件保留作回退。
- Q: **_"窄窗口下侧边栏没有自动收起、主内容区很窄，是插件的问题吗？"_**
  A: 不是。DSH 上游行为：视口 < 1024px 时侧栏默认自动收起；手动点开后会以 280px 展开并挤压主区。详见 [docs/issue-18-narrow-sidebar.md](docs/issue-18-narrow-sidebar.md)。
- Q: **_"怎么知道这个插件有没有新版本？"_**
  A: 在 **插件** 页进入本插件详情页，看内置「版本」区（DSH `0.2.2-alpha.2` 起）；旧版桌面端与手动更新方式见上面「安装」部分。
- Q: **_"升级命令跑了，但版本没变（桌面版重启后也还是旧的）？"_**
  A: 多半是 pnpm 11 的 `minimumReleaseAge`（默认 24 小时）静默过滤了刚发布的版本。可直接指定精确版本 `@<version>`（pnpm 会自动写入 `minimumReleaseAgeExclude`），或在当前 profile 的 `pnpm-workspace.yaml` 给本包整包豁免（`minimumReleaseAgeExclude: ['@nonamelego/dsh-catppuccin']`），或等满 24 小时。核对已装 `node_modules/@nonamelego/dsh-catppuccin/package.json` 的 `version` 与 lockfile 的 `specifier:` 即可。

## 💝 致谢

- [Catppuccin](https://github.com/catppuccin) 提供的色板与 port 模板
- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的插件体系
- [DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin)
  的玻璃质感交互与实现参考（云母 / 兼容双模式、模糊度 / 磨砂度等旋钮设计）

&nbsp;

<p align="center">
	<img src="https://raw.githubusercontent.com/catppuccin/catppuccin/main/assets/footers/gray0_ctp_on_line.svg?sanitize=true" />
</p>

<p align="center">
	Copyright &copy; 2021-present <a href="https://github.com/catppuccin" target="_blank">Catppuccin Org</a>
</p>

<p align="center">
	<a href="https://github.com/catppuccin/catppuccin/blob/main/LICENSE"><img src="https://img.shields.io/static/v1.svg?style=for-the-badge&label=License&message=MIT&logoColor=d9e0ee&colorA=363a4f&colorB=b7bdf8"/></a>
</p>
