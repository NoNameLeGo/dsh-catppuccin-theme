# DSH `0.2.2-rc.3 → 0.2.3-alpha.2` 适配审计（2026-11-23）

> ⚠️ **2026-12-09 收编进 `main` 时的两处删改**：① **商城（DSH-Store）不作为目标**（维护者决定）——
> §6.1 / §6.2 / §6.4 的兼容窗口与复算脚本**不再跟进**，原文保留仅供回溯；`package.json` 的
> `dsh.compatibility` 没有为它补 `0.2.2-*`。② 审计当时的取证缓存（`<workspace>\.cache\dshver|dshtags|upstream-git`）
> 已在之后的清理里没了，要复跑得重新拉。

- 状态：**审计完成。上游四次发布没有一处碰到我们适配的契约**——CSS / token / DOM 钩子 / 我们依赖的
  客户端 API **逐项不变**；唯一值得跟踪的是 §5 的「样式安装」换代（等 `0.2.3` 进 `latest` 再迁）。
- 触发：上游在 `0.2.2-rc.3`（上次适配基线，2026-11-13）之后连发 `rc.4`（11-17）、`rc.5`（11-18）、
  `0.2.3-alpha.1` / `alpha.2`（11-22）。问题是「比起上次适配，DSH 具体变了什么、有没有要适配的」。
- 取证：`<workspace>\.cache\dshver\`（`ext/` 三个版本的 8 个关键包解包 + `old-all.txt`/`new-all.txt`
  全量 34/38 MB 客户端代码）、`<workspace>\.cache\dshtags\`（各 tag 的 `design-platform.css` 与上游
  `tsdown.client.ts`）、`<workspace>\.cache\upstream-git\repo`（完整上游仓库）。均不入库。

## 1. 版本口径

| 对象 | 值 | 证据 |
|---|---|---|
| 上次适配基线（本机壳内运行时） | **`0.2.2-rc.3`** | `%APPDATA%\DSH\data\versions\` 现有 `0.2.1-rc.3` / `0.2.1-rc.5` / `0.2.2-rc.3` |
| 上游当前 dist-tag | `latest` = `next` = **`0.2.2-rc.5`**、`alpha` = **`0.2.3-alpha.2`** | `npm view @deepseek-ai/dsh dist-tags` |
| 本轮审计覆盖 | `rc.4` / `rc.5`（都在 `latest` 线上）+ `0.2.3-alpha.1` / `alpha.2` | 对比基线选 `rc.3`，一次覆盖四次发布 |
| 本机 Node | `v24.12.0` | ⚠️ 低于 `0.2.3-alpha.2` 的 `engines.node`（见 §6.3） |

**为什么基线是 rc.3 而不是 rc.5**：rc.3 是上一次做过真机适配审计的版本（issue #40 / #41 全部取证都在它上面），
而 rc.4 / rc.5 的发布说明各自只有 2 条 / 1 条内部行为改动（§2）。覆盖 rc.3→rc.5 顺带把 `latest` 线补齐。

## 2. 结论（一句话）

**四次发布里没有一处碰到我们适配的契约。** `--dsw-*` token 全表、宿主 CSS module 类名、我们依赖的
`data-*` DOM 钩子、`configForms` / `theme.overrideTokens` / `slots.*` API、`cordis.patch.yml` 的 `insert`
语义，**逐项不变**。唯一值得跟踪的是**上游客户端产物契约换代（§5，只影响「以后要不要跟新写法」）**；
商城兼容窗口那条（§6.1）已随「DSH-Store 不作为目标」一起作废。

## 3. 明确**没有**变的（硬证据）

| 判据 | 结果 |
|---|---|
| `design-platform.css`（`--dsw-*` 全表真源） | **三个 tag 逐字节相同**（md5 `9c64dd22d1de86585fcbad4c9461efd8`，29861 B）⇒ 不用重跑 `gen:palettes` |
| `base.css` / `shiki.css` / `corner-shape.css` / `focus.css` | 三版 **md5 全同** |
| 我们依赖的 CSS module 类名后缀 | `centerCol` 7→7、`sidebarCol` 27→27、`newSession` 106→106、`composerSeat` 14→14、`headerBlank` 5→5、`dock` 418→518、`tabLabel` 4→6、`bubbleWidth` 4→4、`overlayAnchor` 4→4、`searchButton` 11→11、`hero` 157→161、`dropdown` 66→66、`popover` 7→7 |
| 座位的 hash 前缀（`[class*='…']` 靠它命中） | `P3OORG`（侧栏右面板）60→62、`P3OORG_panel` 39→41、`P3OORG_panelBody` 3→3、`wSkVaW_composerSeat` 1→1、`uV2eYG_dock` 2→2、`wSkVaW_tabLabel` 1→1、`ROF66W_bubbleWidth` 1→1、`uV2eYG_overlayAnchor` 1→1、`bhn1Oq_searchButton` 1→1。**我们用的一个都没换 hash** |
| 我们依赖的 `data-*` 钩子 | `data-composer-card` 7→7、`data-composer-dock` 1→1、`data-menu-material` 1→1、`data-sidebar-right-panel` 7→8、`data-sidebar-right-open` 8→10、`data-plugin-bar` 1→1、`data-plugin-body` 1→1、`data-plugin-header-part` 9→9、`data-windows-titlebar` 48→48、`data-message-bubble` 1→1、`data-trigger-menu` 1→1、`data-dockkit-host` 8→8、`data-conversation-scroll` 16→18、`data-phase` 10→10。**全部在位** |
| `theme` 服务 | `overrideTokens(source, tokens)` **源码逐字符相同**；`ThemeRuntime` / `ThemeTokenOverrides` / `ThemeTokens` 类型仍在 |
| `configForms` | `.get()` 24→26、settings 客户端 `lib/client.js` **字节数相同（37025）**、`volatile` 17→17 |
| `slots` | `slots.inject` 353→396、`slots.register` 438→493（都是新增用法，非改名）；`settings.section` 31→44 |
| 我们声明的 `client.inject` 六个包 | 六个全部仍在（`dsh-client-ui-renderer` / `-locale` / `-theme` / `-settings` / `dsh-client-connection` / `dsh-api-remotes`） |
| 平台模块种子表（我们的 `web-platform.ts` 镜像） | 11 项**完全一致**：`react`/`react/jsx-runtime`/`react-dom`/`react-dom/client`/`cordis`/`zod`/`@tanstack/react-virtual`/`dsh-client-store`/`dsh-client-ui-slots`/`dsh-client-ui-primitives`/`dsh-client-ui-dockkit` |
| `cordis.patch.yml` 的 `insert` | 语义不变（rc.3 `data.push(...clone)` 与 alpha.2 的同款分支都在）；alpha.2 只是**新增**了 patch 归属索引（`PatchIndex` / `ensureInsertIds`），对我们这种「只 insert、不带 id、不覆盖宿主条目」的写法无影响 |
| 我们 import 的上游包 | 只有 `cordis`、`dsh-client-ui-theme`、`-locale`、`-renderer`、`-settings`、`-slots`（+ host 半区 `dsh-settings`/`schemastery`）——**全部稳定** |

### 3.1 删掉的 `--dsh-*` 变量与我们无关

`--dsh-*` 自有变量 134→138；GONE 7 个全是 `--dsh-jobs-*` 家族（`jobs-window` / `jobs-opposite` / `jobs-wide-opposite`
/ `jobs-tall` / `jobs-viewport` / `--dsh-compaction-header-height`）——我们一处都没用（`grep` 零命中）。

### 3.2 新增的 95 个 `data-*` 一个都不用

新增集中在新的「会话状态区 / 时间线 / 代码审阅（forge）」，`dsh-session-panel` / `dsh-forge-*` /
`dsh-timeline` 的新座位钩子。我们没写任何 `data-session-panel*` / `data-forge-*` / `data-timeline-*`。

## 4. 有行为意义的变更（读一遍即可，都不用改）

| 包 / 发布 | 变化 | 对我们的影响 |
|---|---|---|
| `rc.4`（11-17） | 模型请求异常响应表现；LiveShare 桌面端创建分享 | 无 |
| `rc.5`（11-18） | DeepSeek 模型改走服务端搜索 | 无 |
| `0.2.3-alpha.1`（11-22） | **巨型发布**：代码审阅页、会话状态区、时间线插件、会话已读/未读、Web 远程登录、连接器账号（Linear/Notion/飞书等 7 个）、SQLite 会话存储（实验）、Cordis 4.2.0-alpha.1、PTC 去 Python、工具错误结构化 | 新增功能；**新包都带自己的样式与座位**，我们一条规则都没覆盖上去 |
| 同上（对我们最值得记的一条） | **「调整客户端插件产物结构，样式改由框架在挂载时安装，CSS Modules 类名格式变化」** | 见 §5（P2）。⚠️ 实际情况是**类名格式没变**，变的是「谁来安装样式」 |
| 同上 | 会话状态迁到新包 `dsh-client-ui-session-status`，**读取会话状态的插件需在 inject 中声明** | 我们不读会话状态，无影响 |
| 同上 | 移除 `working_directory` / 委派 cwd 参数、`fileAddressFor` 相对地址契约 | 我们不碰工具面，无影响 |
| `alpha.2`（11-22） | 仅 Node 版本要求提到 `^24.22.3 \|\| >=26.13.1` | 见 §6.3 |

## 5. 唯一值得跟踪的契约换代（P2，**现在不需要动**）

上游把客户端插件的**样式安装**从「插件自己注入 `<style>`」改成了「框架挂载时按 `meta().stylesheets` 统一安装」：

| 判据 | `0.2.2-rc.3` | `0.2.3-alpha.2` |
|---|---|---|
| 全量客户端代码里 `data-plugin-css` 引用 | **199** | **0** |
| `dataset.pluginCss` | 199 | 0 |
| `stylesheets`（`meta().stylesheets` 契约） | 1 | **74** |
| loader 的 `claimStyles` / `untaggedStyles` / `removeOwnedStyles` | 有（执行 bundle 后认领新出现的无标记 `<style>`） | **全部删除** |
| 样式安装者 | loader 认领 + 插件自注入 | **`dsh-client-ui-renderer` 的 `DocumentStyles`**：遍历 `activeRecords()`，只读 `record.meta().stylesheets`，创建 `style[data-plugin][data-path]` 并**按依赖顺序 insertBefore 排序** |
| 上游 preset 产物 | `styleInjectionModule()` 生成「建 style 标签」代码 | `meta: () => ({ stylesheets: { "<path>": { text } } })`，样式文本不进 factory 执行体 |

**但我们不需要改**，理由是三条实测：

1. **我们的注入仍在生效**：`DocumentStyles.refresh()` 只删除 `this.records` 里**自己创建的**元素，
   全量 alpha.2 代码里 `style[data-plugin]` / `data-plugin-css` 选择器**零命中** ⇒ 没有任何清理器会扫掉
   我们 `tag.dataset.plugin` 建的标签。
2. **loader 不要求 `meta`**：`load({id, factory})` 无 `meta` 时 `record.meta === undefined`，
   `stylesOf()` 直接返回空表，不报错、不警告。
3. **类名哈希算法没变**：上游 preset 三版都是 `cssModules: { pattern: '[hash]_[local]' }`，
   实测我们的 `ENwVOG_row` 与宿主 `wSkVaW_composerSeat` 同形。

⇒ **P2 的真义是「将来要不要跟上新写法」**，不是「现在坏了」。跟上的好处是样式由宿主按依赖序安装、
卸载时自动回收；不跟的代价是我们自己管生命周期（现状：我们本来就没做卸载回收，与 rc.3 行为一致）。
**建议**：等 `0.2.3` 正式版（`latest`）出来再迁，别在 alpha 上改构建产物。

## 6. 需要跟进的（按优先级）

### 6.1（**不跟进**）｜商铺兼容窗口在审计当时已经掉出

> **2026-12-09 维护者决定：DSH-Store 不作为目标，本节不再执行。** 下面保留作为「窗口会随上游
> dist-tag 漂移」的记录——它已经连续三次重演，若哪天重新把商城当目标，先读这一节再动手。

用上游策略源码复算（`AI-Scarlett/DSH-Store` 的 `marketplace/lib/dsh-release-policy.js`，与宿主/商城同一份权威）：

```
窗口 = 0.2.2-rc.5, 0.2.3-alpha.1, 0.2.3-alpha.2   （target = alpha 通道的 0.2.3-alpha.2）
声明里 compatible = 0.1.7-rc.1, 0.2.0-rc.2, 0.2.1-rc.2, 0.2.1-rc.3, 0.2.1-rc.5
窗口内命中 compatible: ❌ 0 条
```

**这正是 rc.5 审计 §6.1 那条老规律的第三次重演**：窗口锚点取 `latest`/`next`/`alpha` 里**最高**的受支持版本，
所以上游每往 `alpha` 推一个 `0.2.3-alpha.*`，rc 线就被更快挤出。上次补到 `0.2.1-rc.5`，
这次 `0.2.2-*` 整条线都还没进声明。

**动作**（真机在 `0.2.2-rc.3` 上已验，`rc.5` 与 `alpha.2` 见 §6.2 的降级说明）：

```json
"dshReleases": { …, "0.2.1-rc.5": "compatible", "0.2.2-rc.3": "compatible", "0.2.2-rc.5": "compatible" },
"dshOperations": { …, "0.2.2-rc.3": { "install": "passed", "start": "passed", "uninstall": "unknown", "rollback": "unknown" },
                        "0.2.2-rc.5": { "install": "passed", "start": "passed", "uninstall": "unknown", "rollback": "unknown" } }
```

⚠️ **不要为了凑窗口标 `0.2.3-alpha.*`**：alpha.2 换掉了 Cordis（4.2.0-alpha.1）、抬了 Node 引擎要求、
还改了产物结构（§5），本轮**没有**在它上面做真机验收。窗口里只要有 `0.2.2-rc.5` 一条 `compatible` 就够了
（规则是「窗口内 ≥1 条」）。

### 6.2（**不跟进**）｜`0.2.2-rc.5` 的 `start` 依据要说清楚

> 与 §6.1 同进退：不做兼容声明，这条判据就没有落点。保留是为了记住「diff 推论 ≠ 真机跑过」这个区分。

`rc.4` / `rc.5` 的代码 diff 只有内部行为（§4），而 `rc.5` 与 `rc.3` 在**我们依赖的全部契约上逐字节相同**
（§3 每一行都是 `rc.3` vs `alpha.2`；`rc.5` 在 token / 宿主 CSS / 类名上又和 `rc.3` 完全一致 ——
`index-CSAdOBx6.css` 与 `vendor-DV2921Zo.css` 的 md5 三版全同）。所以按既有惯例（rc.5 审计先例：
「零适配 ⇒ 按 diff 结论标 `compatible`」）可以标 `passed`，但**要在 CHANGELOG 写清这是 diff 推论 + rc.3 真机外推**，
不要写成「在 rc.5 上跑过真机」。

### 6.3 P2｜`engines.node` 与 `0.2.3` 的 Node 门槛

`0.2.3-alpha.2` 把 `engines.node` 从 `>=24.9.0` 提到 **`^24.22.3 || >=26.13.1`**，而本机是 `v24.12.0`。
- 我们自己的 `engines.node` 是 `>=20`，**不是**给 DSH 用的，别去改它。
- 但**一旦用户装 `0.2.3.*`，pnpm 会因 engine 不匹配报警或拒装**（取决于 profile 配置）。我们没有 `0.2.3` 支持承诺，
  本轮不必动；等 `0.2.3` 进 `latest` 时再评估要不要在 README/CHANGELOG 提一句。

### 6.4（**未合并**）｜把「窗口复算」固化成脚本

`.debug/dsh-store/` 已被 2026-11-16 的批量清空删掉（见 AGENTS.md 的 `.debug` 警告），本轮是**重新从
`AI-Scarlett/DSH-Store` 取的策略源码**跑的。建议把它落成 `scripts/verify-store-window.mjs`（入库），
每次上游发版后 `node scripts/verify-store-window.mjs` 一条命令出「窗口 / 声明 / 命中数」。
（脚本 2026-11-23 已在工作树里写出来并跑通，但 **2026-12-09 没有合并**：商城不做目标，入库一个联网脚本
不划算；那份工作树也随本次收编一起清掉了。真要恢复，按 `AI-Scarlett/DSH-Store` 的
`marketplace/lib/dsh-release-policy.js` 重写即可，判据见本节。）

## 7. 真机复验（2026-11-23 已在 `0.2.2-rc.5` 上完成）

**环境**：社区壳的运行时库 `%APPDATA%\DSH\data\versions\0.2.2-rc.5`（本机已装）起
`dsh web --no-open --port 19412`；`web` profile；插件经 junction 指到工作树（`0.7.6-beta.0` 构建产物）；
Mocha（`flavor: catppuccin-mocha`）+ 玻璃开 + mica；headless Chrome，视口 1280×822、DPR 1.5。
探针 `.debug/rc5-probe/probe.mjs`（读 `getComputedStyle`，不入库）。

> 为什么不是当前窗口：本窗口是**官方 Electron 壳**，运行时烧在 `app.asar` 里
> （`dsh/package.json` = `@deepseek-ai/dsh-desktop-runtime` **`0.2.2-rc.3`**，209 MB 的 asar，换不了版本）。
> 所以「验 rc.5」必须走社区壳的版本库，那条路才装得下别的运行时。

### 7.1 结果：皮肤在 rc.5 上完全正常

| 判据 | 实测 |
|---|---|
| 皮肤挂载 | `html[data-dsh-glass]` + `html[data-dsh-glass-float]` 在位（`data-dsh-*` 共 2 个，`float` 模式 = 无 compat，符合预期） |
| **我们的 `<style>` 标签** | **5 条全在**，`data-plugin-css` 分别是 `settings-row` / `CatppuccinRow` / `GlassRow` / `settings-section` / `glass.module.css`；`glass.module.css` **22539 字节**。**老契约（插件自注入）在 rc.5 上照常生效** |
| 全页 plugin style 标签 | 193 条（其余是宿主与其它插件） |
| 风味 token | `--dsw-static-blue-500` = **`#89b4fa`**（Mocha）✅、`--dsw-alias-bg-base` = `#11111b` ✅ |
| 玻璃旋钮 | `--dsh-glass-blur: 2px`、`--dsh-glass-gap: 12px`、`--dsh-glass-ambience: calc(1 - 0 - 0)` ✅（本 profile 的 blur 配的是 5、页面上读到 2 是另一档预设，非本次结论） |
| 地面氛围场 | `body` 的 `background-image` 是两个 `radial-gradient`（光斑）+ wash ⇒ **#25/#32 的地面仍在**，光斑关（`glow: false`）所以末端收成透明 |
| 我们的规则命中数 | 在 `document.styleSheets` 里含 `data-dsh-glass` 的规则 **90 条** |

### 7.2 座位与材质（#28/#29/#33/#34/#41 的既有承诺）

| 座位 | 实测 |
|---|---|
| `[data-composer-card]` | rect `(421,403,712,116)`、本体 `background: rgba(0,0,0,0)`、`backdrop-filter: none`、圆角 **24px**；`::before` 材质面 `backdrop-filter: blur(2px)` + `z-index: -1` ⇒ **推论二（材质搬进 `::before`）仍成立** |
| 卡的层叠上下文 | `position: relative` / `z-index: 8` / `isolation: isolate` ⇒ **#41 推论七的载荷未变** |
| `[data-dsh-glass-frame]` | 1280×822 全屏，本体零绘制 ✅（推论六的擦除器仍对） |
| `[data-sidebar-right-panel]` | 576×822 @ x=704，`backdrop-filter: none` ✅（#16 的「关闭态不得有 blur」仍成立） |
| `[data-composer-dock]` | rect 全 0 ⇒ 本页无会话时该行未布局，**跳过**（不假绿） |
| `[data-menu-material='translucent']` | absent ⇒ 本页没开菜单，**跳过** |
| console | **无 error 行**（皮肤注册、slot、locale 全静默通过——#23 的 `tolerantRegistration` 没有触发任何跳过） |

### 7.3 结论

**rc.5 与 rc.3 的行为一致，不需要任何适配性改码。** §6.1 的兼容声明（`0.2.2-rc.5` 标 `compatible`）
现在有真机读数支撑，不再只是 diff 推论。

### 7.4 仍未做

1. **`0.2.3-alpha.2` 未验**——§5 的样式换代只在它上面生效。验的时候只需一条判据：
   `document.querySelectorAll('style[data-plugin-css^="@nonamelego"]').length` 是否仍为 5。
   ⚠️ 但它换了 Cordis 4.2、抬了 Node 门槛（`^24.22.3`，本机 `v24.12.0`），装它前先确认本机能起。
2. 新增界面（会话状态区 / 时间线 / 插件市场）未逐个点——本轮页面是空会话，那些视图没渲染。
3. 四风味全矩阵未扫（只测了 Mocha）。

