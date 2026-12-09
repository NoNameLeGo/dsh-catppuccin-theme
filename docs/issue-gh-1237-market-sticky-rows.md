# 第三方面板市场的吸顶行（上游 `dsh-market#1237`，2026-11-18）

> 撞号说明：`1237` 是 **`dsh-market/dsh-market`** 的 issue 号，不是本仓库的。
> 按 `AGENTS.md` 规则（新增 issue 文档先看上游有没有同号，撞了加 `gh-` 前缀），
> 文件名取 `issue-gh-1237-*`。

## 现象

「插件」页的「插件市场」tab 里，两条吸顶行（banner+页签行、分类行）在滚动时是一块
**纯 `--dsw-alias-bg-base` 的平色板**：Latte 下 `rgb(239,241,245)`，而旁边地面是
`rgb(210,222,245)`…`rgb(226,233,240)`（吃了 wash + 光斑）。单像素硬切、无 mask、无 blur。

stock 下看不见，因为那块板**就是**页底色；本皮肤把页面换成 `#25` 的氛围地面之后，
它成了屏上唯一一块纯 `bg-base` 的矩形 —— 与 issue #40 主问题同一个病，只是这次
画它的是**第三方**：`dshmarket` 自己的三条 `position: sticky` 规则。

## 为什么皮肤侧曾经不该顺手治

- 三条 sticky 面的类名是 hashed（`nUhMVa_head` / `.cats` / `.stickyHead`，前缀每次构建都变）
  ⇒ 只剩 `[class*='_head']` 那条路，而那是 issue #17 / #21 退休的写法；
- 它当时的钩子只到容器级：`data-dsh-market-root` / `-plugins-tab` / `-portal` / `-tab` /
  `-nav-icon` / `-crashed`，**三条 sticky 面上一个 `data-*` 都没有**；
- 覆写 `--dsw-alias-bg-base` 也不成：该子树里卡片、输入框都在消费它。

## 上游已经解决（不用我们提 issue）

- 报告：**`dsh-market/dsh-market#1237`**（`YV3507`，2026-11-16）「安装透明主题后吸顶的
  搜索/分类条会盖住卡片文字」，取值与上面那组完全对得上；
- 修复：**PR #1246** `fix(client): let a theme paint the sticky rows only while they are stuck`，
  2026-11-17 05:06Z 合入 `main`；
- 出货：**`1.73.21`**（2026-11-18 13:59Z）。`1.73.20` 在此之前发布，**不含**修复。

它给的钩子（我核过 `1.73.21` 的 `client/client.js` 与解包产物）：

```css
.nUhMVa_stickyHead,
.nUhMVa_head,
.nUhMVa_cats                 { background: var(--dshm-sticky-bg, var(--dsw-alias-bg-base, #fff)) }

.head[data-dshm-stuck=true],
.cats[data-dshm-stuck=true]  { background: var(--dshm-stuck-bg, var(--dshm-sticky-bg, …)) }
```

- **两个变量它自己一处都没声明**（`--dshm-*` 的声明只有 `cycle` / `empty-view-height` /
  `host-sticky-top` / `plugins-head-height` / `wave`）⇒ 值只能从主题侧注入，未设时回落到
  `--dsw-alias-bg-base`，即原宿主零变化；
- `data-dshm-stuck="true"` 由 `markStuck()` 写在 `.head` / `.cats` 上，判定 `isPinned()`：
  `top ∈ [line-4, line+2]`，`line = scroller.top + hostStickyTop`。

## 本皮肤的接法（`glass.module.css`）

```css
[data-dsh-glass-float] [data-dsh-market-root][data-dsh-market-plugins-tab='true'] {
  --dshm-sticky-bg: transparent;          /* 静止：交还地面 */
  --dshm-stuck-bg: <body 地面三层声明逐字复制>;
}
[data-dsh-glass-float] [data-dsh-market-root][data-dsh-market-plugins-tab='true'] [data-dshm-stuck='true'] {
  background-attachment: fixed;           /* 视口锚定：46px 的行装不下 100vh 的 wash */
}
```

三条理由与 issue #40 v1→v2 的教训一致：

1. **静止态不能有任何填充**。这里不是「填得准」的问题：行在静止时属于页面，画什么都是白板。
2. **吸顶态必须是地面场本身**，不是采样色（v1 的平色 + blur 在光斑开启时偏差 +9…+20/255）；
   平色也仍会是一条色带。
3. **不能用 `--dsh-glass-card`**：layer-1 在深色风味比地面亮一档，吸顶行会比它盖住的页面更亮。
4. ~~视图口锚定只能写在元素上（自定义属性带不了 `background-attachment`）~~ ——
   **2026-12-09 更正：能带**，写进变量值（`background` shorthand 会认 `fixed`），见文末复测节；
   `background-attachment: fixed` **不是**造包含块的那几个属性（`filter` / `transform` /
   `backdrop-filter`），所以 #19 / #33 / #41 的卫生不受影响。

范围是 **float only**：compat 下宿主自己那层不透明板就是 `--dsw-alias-bg-base`，行本来就一致，
动它反而是 #37 修掉的那种错配。

## 真机验证（2026-11-18，官方壳 `0.2.2-rc.3`，mica / mocha / frost 20 / 光斑关）

把 `dshmarket` 覆盖安装到 `1.73.21`（`desktop` profile）后，在真页面里量计算样式：

| 状态 | `.head` | `.cats` | `.stickyHead` |
|---|---|---|---|
| 修复前（1.73.19/20） | `rgb(17,17,27)` | `rgb(17,17,27)` | `rgb(17,17,27)` |
| 静止（本规则） | `rgba(0,0,0,0)` / image `none` | 同左 | 同左（此处 `display: contents`） |
| 吸顶（打 `data-dshm-stuck`） | `background-image` 与 `document.body` **逐字节相同**（324 字符） | 同左 | 未参与 |

- 变量确实传递：`getComputedStyle(root).getPropertyValue('--dshm-sticky-bg') === 'transparent'`；
  `--dshm-stuck-bg` 解析为地面表达式。
- `background-attachment` = `fixed, fixed, fixed`（三层都锚定）。
- `.stickyHead` 在 plugins tab 里 `display: contents`、rect `0×0`（1.73.21 实测）⇒ 不参与绘制。

⚠️ **本次没能验证到的**：窗口 `hidden` 时 rAF 冻结 ⇒ 上游 `apply()` 不跑，
`data-dshm-stuck` 是**手动打上去**的，所以「吸顶切换的时序」没有真机观察；像素级 A/B 同样
因为截图不可用而未做（`background-image` 与 body 全等 + `fixed` 锚定，是等价性的结构证据，
与 #40 v2 用的是同一条论证）。

## 边界与后续

- `.stickyHead` **没有 stuck 态**（只有 `.head` / `.cats` 有）。它在插件 tab 里是
  `display: contents`，只在市场自己的首页绘制，而那一面本仓库从未量过 ⇒ 保持上游默认
  （`--dshm-sticky-bg` 的 `transparent` 对它只在「不绘制」时成立）。要在那里上材质，
  应先请上游补一个 stuck 标记。
- 中间态：`.head` 已吸顶、`.cats` 还在流内时，`.cats` 是透明的（它是独立判定）。
  两者间隔只有一个 head 高度，实际滚动里几乎同时切换。
- 若有下次，把窗口拉成 `visible` 再跑一遍吸顶切换的像素差，补上本文件第一条空洞。
## 2026-12-09 复测：真正没覆盖的是「发现」tab（已补）

**为什么又翻一遍**：维护者 2026-12-09 决定 DSH-Store 不作为目标，重点转向 `dsh-market` 适配；本机 desktop profile 已到 **`dshmarket@1.86.1`**，而本规则只在 `1.73.21` 上验过。

**先定座位**（`1.86.1` 的 `client/client.js`，root JSX）——三个属性**互斥**：`data-dsh-market-plugins-tab` 只在 `surface === 'plugins'` 出现；`data-dsh-market-fullscreen` 只在 `tab === 'themes' && themesFullscreen` 出现；`data-dsh-market-tab` 是当前 tab 名。

**真机**（临时 `DSH_HOME`：宿主 `0.2.0-rc.2` + `dshmarket@1.86.1` + 本仓 `link:`，1440×900，float）：

| 观测 | 结果 |
|---|---|
| 主题 tab | `[class*='_stickyHead']` **0**、root 内 sticky/fixed **0**、头部 `static` + 全透明 ⇒ **没有吸顶行，也没有白板**（原先的怀疑不成立） |
| 全屏按钮 | `data-dsh-market-fullscreen` 挂上了，但祖先链**没有** `[role=dialog]`（上游全屏几何写在该选择器上）⇒ 属性空转、root rect 不变，这条形态**没测到** |
| 插件 tab | 宿主 `0.2.0-rc.2` **没有 `plugins.tab` 槽** ⇒ 进不去。改用注入合成对照：设 `plugins-tab=true` 后 `--dshm-sticky-bg` 读到 `transparent`、两层底色转透明；再打 `data-dshm-stuck` 后 image 变 318 字节含 `radial-gradient` ⇒ 老规则有效、探针有分辨力 |
| **发现 tab** | `.nUhMVa_stickyHead` **是 sticky**（`top:-1px`，960×98），底色与 `--dsw-alias-bg-base` **逐值相等**，`--dshm-sticky-bg` 未设，`data-dshm-stuck` **全程 0 次** |

**量化**（Mocha、光斑 200% / 范围 250%、scrollTop 600；参照 = 同一页把该行隐藏；行 94,080 px）：

| 状态 | mean maxΔ | p95 | max | > 3/255 的像素 |
|---|---|---|---|---|
| 原样（平涂 `bg-base`） | **34.25** | 48 | **54** | **100%**（94,080/94,080） |
| 注入地面场 | **1.93** | 3 | **3** | **0** |

**发布后复验**（同一套环境，**不注入**，规则随本次构建（`059ad86`）上线后重起）：`--dshm-sticky-bg` 在 root 上解析为 780 字符的三层串，`stickyHead` 继承到、`backgroundAttachment` = `fixed, fixed, fixed`、`backgroundImage` 375 字符 = body 地面；像素账 mean Δ **0.37** / median 0 / max **3** / **0 个像素 > 3**；同会话把规则抑制掉立刻回到旧平色板（mean Δ 34.24 / 100% 超标）⇒ 判据通过。顺带补掉上一轮的遗留项：行上方 14px 的 `::before`（13,440 px）max Δ **2**、0 个像素 > 3。对照：把 `data-dsh-market-plugins-tab` 强行加回去，本规则让位（`transparent` + `--dshm-stuck-bg` 到位）⇒ 两套座位确实互斥。

> ⚠️ 一处口径更正：变量**就落在 root 元素本身**（选择器匹配的就是 root），不是「root 为空、子孙才有」。功能上无所谓（`stickyHead` 继承到即可），但别把「root 不该有值」写成断言。

**仍未做**：只有 Mocha + 光斑 200% 这一态，4 风味矩阵没跑；`fixed` 在滚动容器里的每帧重绘成本没测。

**机制（推翻本节第 4 条旧结论）**：自定义属性**能**带 `background-attachment` —— 上游那条是 `background: var(--dshm-sticky-bg, …)` 的 **shorthand**，把 `fixed` 写进变量值（每层一个）就落到了 `background-attachment` 上。实测注入后该行 computed = `fixed, fixed, fixed`，`background-image` 与 body 地面声明**逐字节相同**（375 字符）。

**修法**（`src/client/glass/glass.module.css`）：给 `[data-dsh-glass-float] [data-dsh-market-root]:not([data-dsh-market-plugins-tab='true'])` 喂三层地面拷贝、每层 `fixed`。

- 属性互斥 ⇒ 与插件 tab 的两态规则不会打架；这条行没有 stuck 钩子，透明会让吸顶内容从它下面露出来 ⇒ 只能「画场」。
- 护栏 = `tests/glass-css.spec.ts` 的 `market discover sticky head (dsh-market 1.86.1, 2026-12-09)`（4 条：浮窗限定 / 无 hashed 类 / 与插件 tab 座位互斥 / 逐字节等于地面 + 三层三个 `fixed`）；去掉任意一个 `fixed` 该组即变红（已做变异）。

**仍未测**（同步写在 CSS 注释里）：行内 `::before`（向上 14px、`background: inherit`）没单独采样；4 风味 × 光斑 0/200% 矩阵没跑；`background-attachment: fixed` 在滚动容器里的每帧重绘成本没测；**`1.73.20` 及更早的构建里这两个变量不存在 ⇒ 规则空转、白板仍在**（本机 web profile 的 `dshmarket@1.73.20` 就是这种情况）。
