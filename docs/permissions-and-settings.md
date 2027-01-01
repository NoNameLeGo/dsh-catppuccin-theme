# 权限、失败边界与玻璃设置项索引

> **这份文档是 2027-01-01 从 README 迁出的参考信息**（PR #47 把中英文 README 改成面向新用户的一页式说明，
> 删掉了「权限与外部访问」「失败边界」「兼容范围」「玻璃设置参数清单」以及「插件自身无网络请求」的限定口径）。
> 维护者判断这几类内容不适合放在 README，但也不该无处可查，所以集中记在这。
>
> **真源仍是代码与 `package.json`**，本文只是索引 + 快照；改了对应实现/声明请顺手改这里。
> 符号名见各节括注（按 `AGENTS.md` 约定，不写行号）。

## 1. 权限与外部访问

| 类别 | 用途 | 边界 |
|---|---|---|
| 文件读 | 一次性读取旧状态文件 `~/.dsh/catppuccin-state.json` 做迁移 | 只读；`DSH_HOME` 取自 `process.env.DSH_HOME`（`src/legacy-state.ts`），缺省 `~/.dsh`；不再探测 profile 目录 |
| 文件写 | 把四套 TUI 主题 JSON 同步到 `~/.dsh-tui/themes/`（dsh-TUI 只从该目录读主题，无注册 API） | 只写这一个目录；`~/.dsh-tui` 不存在时是严格 no-op（`src/tui-themes.ts`）。设置本身由 DSH 的 settings 服务写入，插件只经官方服务读写 |
| 网络 | **无** | 插件自身不发网络请求、无遥测；**版本检查与更新由宿主发起**（插件页「版本」区），`0.7.7-beta.0` 起自带更新检查已移除 |
| 命令 | 无 | 不执行任何子进程 / shell |
| 凭据 | 无 | 不读取任何 token、key、密码；仅读 `DSH_HOME` |

## 2. 失败边界

- 插件自身无更新检查网络请求；DSH 内置的版本检查失败只影响宿主的插件页，不影响主题与玻璃。
- 主题注册失败时 DSH 自身主题照常可用；玻璃层异常不影响官方界面可用。
- 安装期只执行 `prepare`（本地用它构建 `lib/`）。仓库里的 `scripts/`（截图、E2E、changelog 生成）**不随 npm 包发布**（`package.json` 的 `files` 不含 `scripts`），也不会在安装时执行。

## 3. 兼容声明

| 项 | 声明 |
|---|---|
| DSH | `>=0.1.7-rc.1`（设置页使用 `dsh-client-ui-primitives` 的 `SegmentedControl`，自 `0.1.7-alpha.1` 起提供；旧 `settingsScope` 通道代码保留，但 0.1.5 / 0.1.6 宿主不再声明支持） |
| Node.js | `>=20` |
| Profile | `web`（Web GUI 与两个桌面壳共用本插件）；桌面端默认 profile 名为 `desktop`（已声明） |
| 已验证版本 | 逐版验证与遗留项见 CHANGELOG 与 `docs/` 下的审计文档 |

- **真源**：`package.json` 的 `dsh.compatibility`（`dsh` / `dshReleases` / `dshOperations`）与 `engines`。
  当前声明 `dshReleases` 覆盖 `0.1.7-rc.1` / `0.2.0-rc.2` / `0.2.1-rc.2` / `0.2.1-rc.3` / `0.2.1-rc.5`；
  商城兼容窗口不作为当前维护目标（上游 dist-tag 会漂，别把窗口记死，发版后现算）。
- **调色板基线**：当前锚点 `dsh-v0.3.0-rc.1`（`bb6cdc38…`）的 `design-platform.css`，每方案 231 个 `--dsw-*` token 全覆盖；
  `0.3.0` 比 `0.2.0-rc.2` 多 42 条（41 条存量债 + 1 条死键被删）。重建配方在 `scripts/generate-palettes.mjs` 头部。

## 4. 玻璃设置项与取值范围

真源：`src/state.ts`（`DEFAULT_GLASS`、`GLASS_GAP_MIN/MAX`、`GLOW_STRENGTH_MAX`、`GLOW_SIZE_MIN/MAX`、
`CARD_OVERLAY_MIN/MAX`、`HEADER_WIDTH_MIN/MAX`、`HEADER_WIDTH_DEFAULT`、`GLOW_STRENGTH_DEFAULT` 等）与
`src/client/glass/glass-row.tsx`（`GLASS_PRESETS`、`GAP_PRESETS` 及各 `Knob`）。
滑条与云母几何项收在设置页的**「高级」折叠区**（默认收起，`advancedOpen = false`）；总开关、模式、材质预设、光斑开关与就地预览在一级。

| 设置项 | 状态键 | 默认 | 范围 / 选项 | 步进 | 可见条件 |
|---|---|---|---|---|---|
| 总开关 | `enabled` | 关 | 开 / 关 | — | 始终 |
| 模式 | `mode` | `mica` 云母 | `mica` 云母（悬浮磨砂卡）/ `compat` 兼容（原版排版 + 局部玻璃） | — | 开玻璃后 |
| 材质预设 | — | — | 清透（模糊 0 / 磨砂 8 / 亮度 50）、标准（= 默认 5 / 20 / 50）、磨砂（12 / 45 / 50） | — | 开玻璃后 |
| 模糊度 | `blur` | 5 px | 0–40 px | 0.5 | 高级区 |
| 磨砂度 | `frost` | 20% | 0–100% | 1 | 高级区 |
| 背景亮度 | `brightness` | 50 | 深色 0–50（压暗）/ 浅色 50–100（提亮），50 = 原样 | 1 | 高级区 |
| 卡片间距 | `gap` | 12 px | 4–24 px；预设 紧凑 8 / 标准 12 / 宽松 20 | 1 | 仅云母 |
| 卡内浮层实度 | `cardOverlay` | 100% | 30–180%：乘在宿主菜单面的 alpha 上（100 = 宿主原值），**是填充轴不是模糊半径** | 5 | 仅云母 |
| 顶栏形态 | `headerShape` | `float` 悬浮卡 | `float` 悬浮卡 / `flush` 贴边 | — | 仅云母 |
| 顶栏宽度 | `headerWidth` | `follow` 跟随正文 | `follow` 跟随正文 / `custom` 自定义；自定义时 `headerWidthPx` 默认 920，480–2400 px | 10 | 仅云母且悬浮卡 |
| 地面光斑 | `glow` | 关 | 开 / 关 | — | 始终 |
| 光斑强度 | `glowStrength` | 100% | 0–200%（100 = `0.6.3` 出厂观感；上限是 Latte 对比度预算，见 `docs/issue-32-glow-tuning.md`） | 5 | 仅光斑开 |
| 光斑范围 | `glowSize` | 100% | 100–250%（100 = 出厂几何，只放大不缩小） | 5 | 仅光斑开 |

其余事实：
- `clear` 预设 `blur = 0`，所以**磨砂度 α 的 70% 下限不能动**（再低就是 issue #28 复发，见 `AGENTS.md` 顶部）。
- 背景亮度只提供「让当前明暗方向更极端」的半程（深色只压暗、浅色只提亮），滑条显示值会被钳到对应半区。
- 各旋钮的实测与取舍见 `docs/issue-25-ambient-ground.md`、`docs/issue-31-theme-switch-echo-race.md`、
  `docs/issue-32-glow-tuning.md`、`docs/issue-41-composer-stacking-trap.md`、`docs/glass-material-hierarchy.md`、`docs/header-width-follow.md`。

## 5. 对外口径（写 README / PR / 回帖时别写错）

- **网络**：说「**插件自身**不发网络请求、无遥测；版本检查与更新由宿主（插件页「版本」区）发起」，
  不要写成「无任何网络请求」——宿主会为版本区访问 npm registry。
- **「开了玻璃后异常」分诊**：
  - 卡顿 / 第三方插件样式被误命中（排版错乱、多出边框）→ 切**兼容模式**（命中面更小）或关玻璃，见 `docs/glass-mis-hits.md`；
  - 卡内第三方浮层被正文盖住 / 面板发灰（issue #41）→ **兼容模式解决不了**（云母、兼容都复现；是输入卡 `z-index: 8` 层叠上下文），
    只能**关玻璃**回到上游原样，或让第三方改为 `createPortal(panel, document.body)`，见 `docs/issue-41-composer-stacking-trap.md`。
- **Web 版更新**：命令行是 `dsh plugin --profile web update @nonamelego/dsh-catppuccin`（转发 pnpm），
  只在 `package.json` 的版本范围内升级：`add` 装的（`^`）有效；插件页 / 市场装的是**精确版本**，
  或要跨 minor 时需 `update --latest` 或 `add @nonamelego/dsh-catppuccin@latest`；受 pnpm 11 `minimumReleaseAge`（24h）影响。
