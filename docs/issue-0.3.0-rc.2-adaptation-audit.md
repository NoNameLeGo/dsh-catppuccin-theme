# DSH `0.3.0-rc.1 → 0.3.0-rc.2` 适配审计（2026-12-16）

- 状态：**审计完成；结论为「无强制适配项」。** 本轮只留记录，不改插件源码、生成物、测试或 profile。
- 触发：检查 DSH `0.3.0-rc.2`（2026-12-14 发布）相对 `0.3.0-rc.1` 的改动，以及
  `dsh-catppuccin` 是否需要跟进。
- 取证：官方 release、GitHub tag 间的源码差异、运行中 Host 的版本与插件状态、当前工作树测试。

## 1. 版本口径

| 对象 | 值 | 说明 |
|---|---|---|
| 本轮目标 | `0.3.0-rc.2` | 官方 prerelease；tag `dsh-v0.3.0-rc.2` |
| 对比起点 | `0.3.0-rc.1` | tag `dsh-v0.3.0-rc.1` |
| 上游 commit | `rc.1` = `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`；`rc.2` = `3c8592f5417a5cb74e52832ac656260f3a3b58ee` | `git ls-remote --tags` 核过 |
| 运行中的 Host | `0.3.0-rc.2` | `Runtime.getVersion` 返回；包清单同为该版本 |
| 运行中启用的插件 | `@nonamelego/dsh-catppuccin@0.7.6`，profile 来源 npm | 插件管理器 `list_bundles` 报 `enabled: true` |
| 当前工作树 | `0.7.6`，另有未提交的「移除自带检查更新」改动 | 未在本次改动；运行中的 GUI 用的是 npm 版 0.7.6，不是这份工作树 |

> **版本提醒（查证当时）**：npm 的 `latest` / `next` 已指向 `0.3.0-rc.3`（2026-12-16 发布，
> tag commit `181d6850adc0aee018af2e4d66def7f42f23e3be`）。`rc.3` 默认启用 CUA、改投屏预览与虚拟指针，
> 另有审批/提问等 UI 变化。**本文只审 `rc.1 → rc.2`，结论不外推到 `rc.3`。**

## 2. rc.2 的具体改动

官方 release 列出的用户可见项：

| 类别 | 改动 |
|---|---|
| 新增 | Computer Use 可在插件页的「内置插件配置」中开启 |
| 修复 | 对经 npm 发布的 CUA 辅助程序签名 |
| 修复 | 旧 profile 的弃用 `agents` 配置不再导致启动失败（改为忽略并告警） |
| 修复 | 会话面板中展开 activity fold 时，不再非预期地连带改变其他分区的折叠状态 |
| 其他 | 新增官方 `cua-mcp` profile 模板：`dsh --profile cua-mcp` |

源码差异补充了与本插件更相关的结构变化：

- **CUA 从可选实验 bundle 变成内置插件配置。** 旧 `@deepseek-ai/dsh-cua-bundle` 退役；命中旧选择器的
  profile 由 `migrateCuaBundle()` 迁到 `ui-cua` 设置，并移除旧 bundle 引用。CUA 的前端包移到
  `packages/computer-use/`，新增 `ComputerUseSettings` / `ComputerUseControl`。
- **插件页是加法扩展。** `PluginManagerPage.tsx` 新增内置条目图标（取自 row meta）、
  `plugins.item.control` keyed slot 和 `pluginNavigation.openItem(id)`；`CardHead` 现在总是渲染
  `.cardEnd`，CUA 的启用开关就挂在这个新槽与 `.cardEnd` 里。原先针对旧 CUA bundle 的一条上游专属
  边框规则被删除。
- **会话面板只改状态计算。** `SessionPanel.tsx` 修改 activity fold 的 `budgetItems` /
  `autoCollapsed` / `fold` 算法；没有改 `data-session-panel*`、`data-session-panel-section`、
  `data-session-panel-row` 或折叠组件的 DOM 形状。
- 其余较大面积是文档、包版本号、生成目录整理和 CUA 内部实现；不涉及主题核心 API。

官方安装版升级索引中与这一段有关的指南只有两篇，均只讲 CUA：

1. `upgrade-guide/v0.3.0-rc.1/cua-bundle-retired/guide.zh.md`：CUA 内置化与旧 profile 迁移；
2. `upgrade-guide/v0.3.0-rc.2/cua-native-cleanup/guide.zh.md`：从源码编译过旧实验 CUA 包时清理原生产物。

两篇都没有涉及本插件的 client slot、主题 token、设置、loader 或 bundle 契约。

## 3. 对本插件的逐项核对

### 3.1 主题 token 与调色板：不用重生

`packages/client/ui-theme/src/styles/design-platform.css` 在 `rc.1` 与 `rc.2` 是**同一个 blob**
（`3af0d00672ba1d0c0561c207879a584f375ba225`，30325 B）。`ui-theme` 的其余差异只有 README 与
版本字段，主题注册/覆盖接口没变。

`src/client/palettes.ts` 的四个风味仍各 231 条，覆盖上游 `body` 块的 `--dsw-*` 全表（与
`0.2.2-rc.5 → 0.3.0-rc.1` 审计的口径一致）。`design-platform.css` 全文另有 9 条只在
`html[data-platform='darwin'] body` 声明的原生侧栏材质 token（`sidebar-glass-*`、`sidebar-tint`、
`sidebar-wash-*`）；它们不在既有 231 条映射基线里，**不是 rc.2 新增，本轮也未改变这项边界**。

`generate-palettes.mjs` / `gen-glass-css.mjs` 与 `src/client/glass/**` 没有针对 rc.2 的待改项。
`palettes.ts` 的 `UPSTREAM_PIN` 留在 rc.1 没问题：它是生成时的审计锚点，而 rc.2 的 token 文件
与锚点文件逐字节相同，不需要为了升版本号做一次无实质变化的重生成。

### 3.2 插件页：新增节点只吃到无副作用的圆角

- `[data-dsh-glass-float] [class*='card']` 在 `glass.module.css` 里**只有** `border-radius: 14px`。
  rc.2 的 `.cardEnd` 类名包含小写 `card`，因此会命中；但它没有背景、边框、阴影、裁剪、定位或
  `z-index` 声明。新节点为空时不可见，装了 CUA 的 `Switch` 时也只是圆角，不会夺走
  `.cardEnd` 自己的 `position: relative; z-index: 1`，也不影响点击。
- rc.2 新增的 CUA 设置卡片 `.card` 同样会命中这条规则，mica 模式下由宿主的
  `--dsw-radius-lg` 变为本皮肤的 14px。这是**唯一确认可见的新增命中**，与皮肤对所有 `*card*`
  容器的圆角语言一致，不是布局、可读性或交互故障。
- 本插件只注册自己的 `plugins.bundle.config`（按 npm 包名 keyed）与 `settings.section`，
  不消费 `plugins.item.control`，也没有 `packageImage` / `cardIcon` / `itemArtwork` 等图标钩子；
  CUA 占用的 `plugins.item.control` key 是 `ui-cua`，不冲突。新 `pluginNavigation.openItem()` 是可选
  能力，本插件不调用，没有迁移要求。
- CUA bundle 退役时上游删掉的是它自己的
  `[data-plugin-detail='@deepseek-ai/dsh-cua-bundle']` 专属规则；本插件源码从未引用
  `data-plugin-detail` / `data-plugin-item` / `@deepseek-ai/dsh-cua-bundle`。
- 本插件在插件页显式命中的 `[data-plugin-bar][data-natural]::before`（issue #40 的吸顶行材质）
  在 rc.2 中未变：`PluginManagerPage.tsx` 只改了卡片/详情控件与图标，没有改 page bar 的 DOM 钩子或
  背景绘制方式。既有 `plugin page sticky band` 护栏仍针对正确座位。

**因此不要为了 rc.2 新增 `.cardEnd` / `plugins.item.control` / CUA 专属选择器**：那是把皮肤进一步
钉在宿主 BEM 类名上，收益为零。

### 3.3 SessionPanel：行为修复，不是样式契约变化

rc.2 只改折叠预算与 `fold` 计算：手动展开一个 activity fold 不再改变 10 条预算，也不会让其他 section
一起折叠。DOM 钩子未变，本插件也没有针对 activity fold 的规则（源码检索只有本插件自己的「高级材质微调」
折叠区）；旧的宽泛 `[class*='panel']` 已在 issue #46 移除，只保留明确的 `[data-sidebar-right-panel]`。
无需补偿。

### 3.4 CUA 内置设置与权限面板：走主题 token 和官方原语

静态核对 rc.2 的 `ComputerUseSettings.tsx`、`PermissionPanel.tsx` / `.module.css` 与
`actions/ActionRow.module.css`：

- 配色全部走 `--dsw-*` 或 `color-mix(var(--dsw-*), …)`，没有硬编码十六进制或 `rgb()`；圆角、阴影、
  字体同样读宿主 token / 变量，因此四个风味与主题覆盖自然生效。
- `ComputerUseControl` 是官方 `Switch`；`PermissionSetup` 使用官方 `Modal`，不是自造固定层或
  自定义 portal。既有 `[role='dialog']` / 官方 Primitive 材质规则与盒子语义继续适用。
- 新规则里的 `.card` 只受上文那条 14px 圆角影响；`.inspectButton` 等驼峰 CSS Modules 类名不会被
  只匹配小写 `button` 的 `button[class*='button']` 当成通用按钮改写语义。
- 相关实验性 `app-cast` 的 `FloatLayer` 用 `useDocumentPortal()` 挂到 `document.body`，
  `z-index: 65` 高于本皮肤的渐隐带（7）、顶栏/输入卡（8）与侧栏（9）；本插件也没有给
  `html` / `body` 加 `transform`、`filter`、`contain` 或 `backdrop-filter`，不会制造包含块或
  backdrop root 把它困住。该组件默认不在本轮真机验证范围。

**结论**：没有发现需要新增 token、选择器或特殊处理的地方；是否开启 CUA 不影响主题能否加载。

### 3.5 rc.1 已做的适配仍在

`glass-seams.ts` 穿过 `[data-slot-item]` 取 dock 根、`glass-header-width.ts` 把正文宽度镜像给
`[data-phase]` 根、`theme/change` 监听器的 `guardedListener`、React 19 声明均在当前代码中且 rc.2 未回退
对应宿主形态。无新增 P0/P1。

## 4. 验证记录

| 检查 | 结果 |
|---|---|
| 运行中 Host `Runtime.getVersion` | `0.3.0-rc.2` |
| 插件管理器 `list_bundles` | `@nonamelego/dsh-catppuccin@0.7.6`，`enabled: true`（profile 来源 npm） |
| `pnpm typecheck` | 通过（当前脏工作树） |
| `pnpm typecheck:tests` | 通过 |
| `pnpm test -- --reporter=dot` | **23 个测试文件 / 445 条全绿** |
| `design-platform.css` blob 对比 | rc.1 与 rc.2 相同（`3af0d006…`） |

未做（不要当成已验证）：

- 没有在当前工作树上跑 `pnpm build`；运行中 GUI 用的是 npm 版 0.7.6，不是工作树产物。
- 没有做四风味 × mica/compat 的像素验收；CUA 的权限提示、应用列表、原生图标与实际 `FloatLayer`
  投屏未在真机开启 CUA 后肉眼验收。以上 CUA 结论来自上游真实源码与本插件样式规则的静态核对。
- 没有审 `0.3.0-rc.3`。它已是最新 dist-tag，且 UI 侧变动比 rc.2 多；要升级时需另开一轮。

## 5. 后续建议（本轮不做）

1. **测试护栏（低优先级）**：在 `tests/glass-css.spec.ts` 把 `[class*='card']` 的声明集合锁为
   「仅 `border-radius`」，防止以后给它加 `background` / `overflow: hidden` / `backdrop-filter` /
   定位层叠属性时误伤 rc.2 起恒定存在的 `.cardEnd` 及其中 Switch。
2. **rc.2 形态 fixture（低优先级）**：给 `glass-seams.spec.ts` 加含 `.cardEnd > [role='switch']` 的
   合成插件卡片，断言 stamper 不向 `data-plugin-item*` 写本插件的标记；e2e 可补一次内置 CUA 详情页
   的圆角/背景计算样式检查。
3. **CUA 视觉抽检**：开启 CUA 后抽一个风味看权限提示卡与 `PermissionSetup` Modal 是否只有预期的
   圆角差异、没有叠出多余描边。发现真实问题再动 CSS，不预先加补丁。
4. **工程债（与 rc.2 无关）**：`@deepseek-ai/*` devDependencies 仍钉在 `0.2.1-rc.2` 类型线，
   所以 typecheck 看不到 rc.2 的增量类型；下次要抬类型线时，需同时清理 `detail-card.tsx` 为旧类型
   手补的 `plugins.bundle.config` 模块声明并重跑全量测试。它不影响当前运行（engines 已接受 rc.2）。
5. **商店元数据（非运行适配）**：`package.json` 的 `dsh.compatibility.dshReleases` 仍只列到
   `0.2.1-rc.5`；那是商店字段，运行时按 `engines.dsh` 判定已通过。维护者已决定商城不作为目标，
   因此不列为 rc.2 的适配项。
