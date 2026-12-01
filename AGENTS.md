# AGENTS.md — dsh-catppuccin

> ⏸ **可选改动：做之前必须先让维护者选**。issue #28 有两条路，**只有 A 被批准做了**：
>
> - **A（已实施并转正：`0.6.3-beta.3` 首发 → `0.6.3` 进 `latest`，`0ce81ff`）**：给输入卡下方的 dock 行
>   （模型 / 统计 / 上下文用量）补一条地面色背板带，解决滚动正文穿透状态栏。文档
>   `docs/issue-28-composer-dock-backdrop.md`。
>   **issue #29 起（`0.6.4-beta.0`）材质改磨砂**：同色 α70~84% + `blur` + 顶部 18px `mask` 淡入，几何未变，
>   已随 **`0.6.4` 转正进 `latest`**（2026-10-21）；见 `docs/issue-29-dock-glass-veil.md`。
>   **α 的 70% 下限别动**——出厂 clear 预设是 `blur: 0`，再低就是 #28 复发。
> - **B（只是方案，未实施、不得自行开工）**：把输入卡与 dock 合成**一个** 24px 圆角框、中间加一条
>   发丝分割线，并做成设置里的开关（默认关 = A 的观感）。全量方案在
>   `docs/issue-28-fused-composer-plan.md`（CSS 草案 / 8 处改点 / 测试与变异 / 风险 / 约 3–4 小时）。
>
> **硬规矩**：B 属于特性（按 2026-11-04 的版本号规则 = `0.7.x`，不再是固定 `0.7.0`），**动手前必须让维护者明确回答「做 / 不做」**。没点头就只读方案，
> 不要改代码、不要 commit、不要顺手「顺便把开关加上」。同样地，B 的文档更新不等于批准实施。
>
> ⚠️ **issue #28 已于 2026-10-19 由报告人 `TWFU-wcy` 自行关闭**（`stateReason=COMPLETED`，关闭前 0 条评论）
> **——关闭只代表「报告人认为 A 对他有效」，不代表 B 被批准或否决，也不代表维护者验收过。**
> 别把「issue 关了」当成 B 可以开工作或者可以删方案文档的信号。#29 同样由该报告人于 2026-10-20 自行关闭。

给本仓库的 Agent（以及人类维护者）的项目速览与发版 SOP。开始改代码前请先读「项目定位与核心目标」与「项目身份速览」，**惯例是这里踩过坑的集结点**；文末「与报告人协作」「本机测量资产」两节是本轮（issue #12 / #13）新增的。

## 项目定位与核心目标（判断「该不该做」的准绳）

**核心目标是「适配」，不是「设计配色」**：按 [Catppuccin 官方源配色](https://github.com/catppuccin/catppuccin)（色板 v1.8.0——上游 2.0.0 起根目录 `palette.json` 已删，现取自 npm `@catppuccin/palette@1.8.0`，见下）把 DeepSeek Harness 的官方 `--dsw-*` token 体系**完整**映射成四个风味。**官方色板是准绳，不是教条**——官方取值在 DSH 的实际用法下真不成立时（有证据）可以改，走规则 1；**玻璃质感（Glassmorphism）是叠加在正确配色之上的视觉皮肤，属附带目标**——它只改材质，不改配色。

权威数据源（由 `scripts/generate-palettes.mjs` 读取，均在仓库外的缓存）：

| 文件 | 作用 |
|---|---|
| `<缓存>/.cache/dsh-ref/dsw-tokens.json` | 官方 design-platform.css 解析出的 `--dsw-*` token 全表——**要全覆盖，不许漏 token** |
| `<缓存>/.cache/dsh-ref/catppuccin-palette.json` | 官方 Catppuccin 色板 v1.8.0——**默认取色来源**（官方取值在 DSH 下确实不成立时按规则 1 的例外流程偏离） |
| 产物 `src/client/palettes.ts` | 生成物；同源产物还有 `themes/`（`pnpm gen:themes`）与 shiki token 表 |

> 路径基准：脚本里写的是 `join(__dirname, '..', '..', '.cache', 'dsh-ref')`（**相对 `scripts/`，往上两级**），
> 本机实测 = `D:\Vibe-Coding\.cache\dsh-ref\`（含 `dsw-tokens.json`、`catppuccin-palette.json` 与各 tag 的
> `design-platform-*.css`）。换机器时改成自己的缓存盘即可。
>
> ⚠️ **缓存不在仓库里 ⇒ 重建时必须钉住上游 SHA，否则「换了上游 tag」与「正常改配色」在 `git diff` 里长得一样。**
> 这个目录被清掉过一次（2026-10-08 才发现 `pnpm gen:palettes` 报 ENOENT），重建配方写在 `generate-palettes.mjs`
> 头部注释里。**重生成一律带 `--pin <上游 commit SHA>`**，它把 `// UPSTREAM_PIN: <sha>` 写进 `palettes.ts` 头部
> 当审计锚点；⚠️ 这行是**一次性**的——下次不带 `--pin` 再生成就会消失，所以它是个人守的约定，不是持久配置。
> 当前锚点：**`dsh-v0.2.0-rc.2` = `639ed015397290b3745d163aafe02ffee4aa3f84`**（2026-10-08 重建：190 token/方案，
> 与出厂包快照交叉校验 380/380 语义一致）。另：上游色板仓库 2.0.0 重组后根目录 `palette.json` 已删，
> 改从 npm 包 `@catppuccin/palette@1.8.0` 的 `esm/palette.js` 取（同一份 v1.8.0 数据）。

> **两层「官方」不要混淆**：(a) **Catppuccin 源色板** —— 取色来源；(b) **DSH 官方 token 的取值与语义** —— 被适配对象。改 (b) 是本插件存在的理由（例如整族重映射 `brand-primary` 到风味蓝），不需要理由；改 (a) 才需要证据（规则 1）。

### 由此推出的六条硬规则

1. **以官方色板为默认来源，偏离需要证据。** 每个 `--dsw-*` 的取值默认是官方 26 色本身、或由它们 `color-mix` 出来的中间值；**不得凭观感发明色相**（「这个蓝有点闷，换 sapphire」不是理由）。但当官方取值**在 DSH 的实际用法下确实不成立**时——例如该色被 DSH 用在对比度不达标的场景、或该 token 在 DSH 里被用在官方设计没有的场景——**可以改**，过下面三条即可：
   - ① 有可复核的证据（实测对比度数字 / 用户 issue / 上游设计差异）；
   - ② 已穷尽「不换色相」的手段（混色目标、层级档位）仍不达标；
   - ③ 在代码注释 + CHANGELOG 写明**与官方取值的差异及理由**，并补上锁定该决定的断言。
2. **改颜色只改映射表。** 调 `scripts/generate-palettes.mjs` → `node scripts/generate-palettes.mjs --pin <上游 SHA>`（**必须带 `--pin`**，理由见上）→ 提交生成物；手改 `palettes.ts` 下次生成即被覆盖。
3. **对比度问题先换手段，再换颜色**：第一步永远是不换色相的调整——混色目标（`base` → `crust`）与层级档位（先例：issue #7、issue #11、VV）。仍不达标时按规则 1 的例外流程偏离并记录：已有两个**记录在案的有意偏离**——① Latte `--dsw-static-blue-900`：该步被 DSH 当作浅色徽章（hero「预览版」）上的**文字**用，通用浅色计划把它混向 `base` 会洗成淡色，故改混向 `text`（`generate-palettes.mjs` 内有完整注释）；② `brand-primary` 整族：DSH 官方品牌蓝与 Catppuccin 主题冲突，直接重映射为风味蓝（生成器头部注释说明）。
4. **玻璃层不得改变配色语义。** 玻璃只动 alpha / blur / rim / shadow，外加 #25 起的**地面氛围场**（同色系 wash + 柔光斑，纯 CSS、token 生成、随开关进出——它靠半透明填充「透出」被感知，不是 blur；#32 起光斑另有**强度倍数** `--dsh-glass-glow-strength` 与**半径倍数** `--dsh-glass-glow-size`，两个倍数都在 `background` 里内联使用、**wash 三层 stop 不参与**；半径只乘 `radial-gradient` 的尺寸，`at x y` 座位仍是字面量（位置那维不开放），见 `docs/issue-32-glow-tuning.md`）；开关关闭时必须回到与官方色板逐 token 一致的纯色形态。**推论（issue #13 实测，issue #25 修订前提）**：本皮肤把页面地面画成受控的**低频场**（#13 时纯色；#25 起为 wash + 光斑——周期几百 px 的渐变，`blur(≤40px)` 对它仍是**近似恒等**），所以「背后只有地面」的玻璃面上加 `backdrop-filter` 依旧没有收益——填充逐像素不变（隐藏该面内容后 A/B：气泡 **0/19184 像素**，测于纯色时代），代价却是 Chromium 每帧回读 backdrop（**半径不参与**；`will-change` / `contain` 绕不开，只有 `none` 免提升）。**新增 blur 前先问一句「这个面背后是不是只有『地面』这一层内容（纯色或低频氛围场）」**，`tests/glass-css.spec.ts` 双向锁定（地面之上的面不得有 blur、覆盖移动内容的必须保留）。唯一已知的可见副作用不是降级：面变成合成层后，**面内文字会重抗锯齿**（≤16/255 侧栏、≤64/255 气泡）。
   **#25 附带陷阱（2026-10-15 实测）：`--dsh-glass-ambience` 的加权表达式必须内联在 `background` 里，不能只存进中间 custom property。** CDP 实测（`.debug/issue-25/probe-amb.js`）：亮度变量变化时，`background` 中**直用**的表达式（光斑、wash 末端）正确塌缩，而经过中间变量的 wash 加权**保持旧值不重算**（Chromium 的失效传播在此不可靠）。亮度拉满 ⇒ ambience = 0 ⇒ 整个氛围场塌缩回纯白 / 纯黑，这条承诺靠的就是「直用」。护栏 = `tests/glass-css.spec.ts` 的 `ground ambience (issue #25)` 三组。
   **推论二（issue #19 实测，同样必须记）：不要把 blur 加在「托管浮层」的容器上。** 带 `backdrop-filter` 的元素会成为其后代的 **backdrop root**，后代只能读到**该元素自己画的那层**（页面内容不在其中）；命令面板 `[data-trigger-menu]` 就挂在 `[data-composer-card]` 的 `conversation.input.overlay` 锚点里，且整块**悬在卡盒之外**，于是它自带的 `blur(40px)` 读空 ⇒ 底下的转录原样透出。**推论：材质必须整体搬到容器内部的 `::before` 材质面（填充 + blur 都要，别只搬 blur），容器本体保持零绘制**——这正是上游 `MenuSurface.module.css` 的做法（`isolation: isolate` 外壳 + `z-index:-1` 材质面，其注释原话就是「keeps nested menus free of an ancestor backdrop root」）。`isolation: isolate` **不是** backdrop root，可以放心用。护栏 = `tests/glass-css.spec.ts` 的 `backdrop-root hygiene` 一组；判定手法与实测数字见技能 `css-backdrop-root-probe`（在 `~/.workbuddy/skills/`，**不在本仓库**）与 `docs/issue-19-palette-blur.md`。
   **推论三（issue #22 实测）：`role='menu'` 不是菜单表面的身份。** 菜单座位的真源 = **`data-menu-material='translucent'`**（MenuSurface 自带钩子，0.1.7-rc.2 与 0.2.0-rc.2 皆有）；且填充/blur 一律**不画在表面上**，而是覆写它自带材质面读的两个 token：`--dsw-menu-surface-fill` 与 `--dsw-menu-backdrop-filter`（stock：58%/45% 填充 + `blur(40px) saturate(150%)`）。理由是 0.2.0 起模型弹层**翻转了 role**（外表面 `role=group`，内层滚动列表 `.groups` 拿了 `role=menu`，出处 `dsh-client-ui-model-selection/lib/client.js` 的 `pane === "model" ? "group" : "menu"`）——把配方挂在 role 上会画到列表上（双框 + 贴底），挂在表面上则是推论二的 backdrop root 形状。**凡 `[role='menu']` 选择器必须带守卫对** `:not([data-menu-material]):not([data-menu-material] *)`（前者跳过表面、后者跳过表面内部的一切，如模型列表；二者保留给手写菜单，如 `dsh-client-ui-schedule` 的 TaskMenu）。rim 用 `outline`（画在负 z 子元素之上、不改盒模型）。同族陷阱：MenuGroup 的分组标题钩子是 `[data-menu-group-heading]`（`> :first-child` 会被 0.2.0 前置的 1×1 哨兵 `span[data-menu-group-start]` 吃掉）。护栏 = `tests/glass-css.spec.ts` 的 `menu seat + un-stroked highlights (issue #22)` 一组。
   **推论四（issue #33 实测，2026-11-01）：blur 会让容器变成 `position:fixed` 后代的「包含块」，「这个面板里没有 fixed 后代」永远不能靠假设。**
   `backdrop-filter`（以及 `filter` / `transform` / `contain` / `perspective`）除了造 backdrop root，还会把该元素变成
   绝对/固定定位后代的包含块。宿主设置壳是 `[role='dialog'][aria-modal='true']`（`width:800px` 居中、`overflow:hidden`，
   `.options` 还是 `overflow-y:auto`），而**每个 `settings.section` 插件都渲染在它里面**；第三方插件普遍用
   `position:fixed` + 视口坐标摆菜单（`dsh-plugin-tool-management` 的 `SourceSelect` / `RowMenu`，其注释明写
   「本插件没有任何祖先带 transform/filter」）。真机实测（mica，blur 5，视口 1280×822，面板原点 239.3/59.3）：
   面板内 `position:fixed;left:0;top:0` 探针落在 **(240, 60)**，把面板 `backdrop-filter` 置 `none` 后回到 **(0, 0)**。
   ⇒ 菜单整体平移一个面板原点（1440 宽下 320px），右对齐的再被 `overflow:hidden` 裁光 = 用户报的「打不开 / 乱跑」。
   **规矩**：凡可能承载第三方 slot 内容的容器（设置对话框、右栏面板、任何 `[data-dsh-glass-surface]` 之外的布局壳），
   材质一律走推论二的 `::before` 平面，**容器本体零绘制**。护栏 = `tests/glass-css.spec.ts` 的
   `backdrop-root hygiene` 组里 `issue #33` 那一条；取证见 `docs/issue-33-fixed-popover-containing-block.md`。
   ⚠️ 仍待取证的同族项：compat 的 `[data-sidebar-right-panel][data-sidebar-right-open]` 也带 blur，而该插件还
   `slots.inject('sidebar.panellist')`；那个元素在某些状态下 `width:0`，平面不是直接可换，需单独量。
   **推论五（issue #34 实测，2026-11-02）：`[role='dialog'][aria-modal='true']` 不是座位，宿主在同一个 role 下有两种形状。**
   `0.6.6` 的 #33 修复给这条裸选择器加了 `position: relative`，结果把**图片预览层本身**降级成流内块——宿主的
   `ImageLightbox`（`dsh-client-ui-attachment` 缩略图 → primitives）**把整层做成一个**这样的元素并
   `createPortal(..., document.body)`，靠它自己的 `position: fixed; inset: 0` 当浮层；子元素全是 `absolute`
   ⇒ 高度塌成 0，图片与遮罩消失，`top/right:20px` 的关闭按钮留在框外。桌面壳账户页的 `PlatformOverlay`
   （`dsh-client-ui-settings-account`，`position:fixed;inset:0;z-index:1001`，body 直挂）同族。
   **座位真源 = 它是 `[role='presentation']` 的（直接）子元素**：设置壳（`.overlay[role=presentation] > .panel`）
   与 primitives `Modal`（`.root[role=presentation] > .dialog`）是这个座位，全屏浮层不是。
   凡给 `[role='dialog'][aria-modal='true']` 写**几何**（`position` / `inset` / `overflow`）必须带座位守卫；
   只写 paint（rim / shadow / radius）时风险低些，但同样建议带——它会画到全屏遮罩上。
   护栏 = `tests/glass-css.spec.ts` 的 `dialog seat guard` 组（变异：去掉 4 处守卫 → 点名 4 条规则变红）；
   真机 A/B（rc.5 + mica，真实 lightbox 实例）：修前 `relative` / rect `(0,721,1413,2)`、修后
   `fixed` / `(0,0,1418,802)`，同时设置面板的 `::before` blur 与 #33 的 fixed 探针 (0,0) 未变。
   取证与遗留（接缝 `:has(> …)` 会误标 `<body>`——因调色板在 body 内联样式里，token 实际不变，属 P3）见
   `docs/issue-34-dialog-seat-not-role.md`。
   ⚠️ 探针教训：复刻宿主浮层**不能**用内联 `style="position:fixed"` 造节点（内联压过样式表 ⇒ 假阴性），
   必须照宿主的样子用**类名**声明定位。
   **推论六（issue #37 实测，2026-11-06）：擦除器必须按模式收敛——宿主画的表面不是「多余的一层」。**
   `[data-dsh-glass] [data-dsh-glass-frame]{background:transparent}` 对 web / macOS / mica 都对，
   但 compat 也打中了：宿主在 `[data-windows-titlebar] .frame` 上垫了侧栏色，`centerCol` 又拿
   `--dsh-windows-content-radius`（16px）切掉左上角，抹平之后那 16px 里透出的是地面 + 光斑（#25/#32），
   成了 Latte 下的一块淡蓝缺口。**凡 `background:0 0` / `transparent` 擦除器，先问一句「compat 下这个面
   背后还有没有别的东西」**；有，就带 `-compat` 守卫，或在 compat + 标题栏把**宿主自己的 token** 还回去
   （读 `var(--dsw-specific-sidebar-fill)`，不要抄数值）。⚠️ 覆盖宿主 `--dsh-*` 变量时**必须打在声明它的
   那个元素或其子树**上——赋值写在 `html` 上传不下去（自定义属性不靠继承覆盖），
   `--dsh-windows-content-radius` 声明在 `frame` 元素自身上，报告人给的 html 片段就是这么失效的。
   护栏 = `tests/glass-css.spec.ts` 的 `compat keeps the host frame fill (issue #37)`；
   取证与边界见 `docs/issue-37-compat-content-corner.md`。
   **推论七（issue #41 实测，2026-11-14）：composer 卡的层叠上下文是载荷，卡内浮层的上限就是卡这一层。**
   卡的 `position: relative; z-index: 8`（compat 只有 `isolation: isolate`，它没有 z-index）不是装饰：
   转录正文、宿主 dock 行（7）、上下渐隐带（`position: fixed; z-index: 7`）都低于 8，卡必须压住它们，
   否则玻璃读的是正文（#28）。
   同一个层叠上下文也把**卡内任何后代**的 `z-index` 封顶在卡的层上——第三方插件在卡内渲染面板并写
   `z-index: 60`，实际只是「卡内的 60」，页面里 ≥8 的层（顶栏 8、侧栏 9）照样盖住它，**`position: fixed`
   不豁免**（headless 同构 DOM 实测：卡内 fixed 面板被 9 画在下面；`isolation` 有 / 无观感一致）。
   **也不能靠删上下文解决**：去掉卡的层叠上下文，材质面（`z-index:-1`）会沉到定位的转录层之下、玻璃整块消失
   （同批实测）。⇒ 做法是**契约不是重构**：第三方浮层 `createPortal` 到 `document.body`；不得已留卡内就用
   `absolute` + 卡内定位（`fixed` 还会被宿主 `_composerSeat{will-change:transform}`（0.2.2+）重新锚定到座位原点）。
   ⚠️ **别把 #19 的直觉平移过来**：`isolation` **不是** backdrop root——`filter-effects-2` §3 的七条触发条件是
   `filter` / `opacity<1` / `mask` / `clip-path` / `backdrop-filter` / `mix-blend-mode` / 对应 `will-change`，
   注释还明写「a Backdrop Root is not formed by elements with z-index applied, fixed or sticky-positioned
   elements, and elements with transforms applied」；#19 读空的是**祖先 `backdrop-filter`**，与本条无关。
   护栏 = `tests/glass-css.spec.ts` 的 `composer stacking trap (issue #41)` 一组（4 条）；
   取证与三方案裁决见 `docs/issue-41-composer-stacking-trap.md`。
   **推论七之二（材质那半，2026-11-16）：第三方面板借 stock 菜单 blur，糊的是「blur」不是「半径」。**
   面板渲染在卡内、材质借 `var(--dsw-menu-surface-fill)` + `var(--dsw-menu-backdrop-filter)`（stock 40px）时，
   它的 backdrop 就是卡那层半透明平面 + 滚动正文。复现（replica，`.debug/issue-41/`，420×320 面板 / 13px 正文 /
   12.4 万像素）：残留高频结构 stock 40px **0.2%**、皮肤自己的 14px **0.8%**（肉眼无差）、**无 blur 30–37%**。
   ⇒ 修法是把卡子树里的 `--dsw-menu-backdrop-filter` 塌成 `none`，**别指望调半径**；
   真菜单表面靠自己在 `[data-menu-material='translucent']` 上再声明一次而免疫（护栏钉了这条）。
   float + compat 都做（抹掉 composer 座位底板的规则本身不分模式）。⚠️ 证据只到 replica：
   compact-suite 在 `0.2.2-rc.3` 上起不来（宿主删了 `primitives.useAnchoredPosition`，五个已发布版本都还在调它）。
   **但 2026-11-17 已用一行本地 shim 绕开**（安装目录里的 `lib/client.js` 加 `?? (() => ({left:'0px',top:'0px'}))`），
   真面板挂起来了且 `card.contains(panel) === true` ⇒ 上面的规则前提已是实测。⚠️ shim 打在安装目录，
   插件升级会丢，重打用 `.debug/real-verify/reapply-compact-shim.mjs`（幂等，`--revert` 还原）；详见 docs §12。
   **2026-11-17 已补真机**（官方壳 0.2.2-rc.3 / mica / dpr 1.5）：卡内借用该 token 的浮层 computed = `none`、
   卡外仍 `blur(40px) saturate(1.5)`、`[data-menu-material='translucent']` 表面仍 `blur(5px)`；
   像素 A/B 基线 16.475 → stock40 **0.12%** / 14px **0.32%** / 无 blur **54%**。
   **推论七之三（同一批实测）：模糊只有开/关，填充才是连续轴。** `none` 下 alpha 0.45/0.60/0.75/0.90 的
   背后结构残留为 56% / 35% / 10% / 4%（真机 205×210，基线 21.993），而 **blur 开着时 alpha 完全无效**
   （40px 下 α0.45 与 α0.90 = 0.349 / 0.355）。⇒ 设置里那个旋钮做在填充上（`glass.cardOverlay`，100 = 宿主 alpha），
   **不要**做模糊强度滑块（那是假档位）。
   ⚠️ **陷阱：这个乘数只能写在 `<body>` 上才会实时重算。**只写 `<html>` 时，后代把它的 `color-mix` 权重
   不会失效（0.5 / 1.8 都读回 0.45；`@property` 注册成 `<number>` 也救不了）；写 `<body>` 才得到 0.225 / 0.81。
   生产路径靠 `applySettings()` 的 html+body 双写，**删掉 body 镜像会让旋钮变成「刷新才生效」**。
   **推论八（issue #40 实测，2026-11-14）：宿主自己涂 `bg-base` 的「页级板」在换成地面后一定显形，而座位几乎总有 data 钩子。**
   两种形状：① **页头带** —— `dsh-client-ui-plugin-manager` 0.2.2 起把页头做成 scroll-linked sticky bar，
   并让它自己的 `::before` 画一条**全宽** `--dsw-alias-bg-base` 带，高度 `--plugin-header-paint-height`
   每帧重算（`max(compactHeight, restHeight - scrollTop)`）；② **整页板** —— `dsh-client-ui-schedule` 的页面根
   直接 `background: var(--dsw-alias-bg-base)`（第三方视图那种「自己没写、底来自宿主容器」的算同类）。
   stock 里它们与页面底色同色所以看不见；地面一换就是「一屏两种白」+ 硬边。
   ⇒ 页头带（**v2，2026-11-16 起**）：**逐字复制 body 那条三层声明 + `background-attachment: fixed` + 不透明**，
   删掉 blur 与 mask。理由：v1（0.7.4）用「wash 亮端 + α70% + 12px 渐隐」，光斑一开必然留一条板 ——
   两枚光斑的圆心（`at 18% 6%` / `86% 14%`）**就在这条带子的盒子里**，而平色填充把它们整个丢掉；
   实测左 20/255、右 9/255，**关掉光斑即消失**（报告人的判据）。mask 只能抹边、blur 对低频场是恒等，都治不了色差。
   `fixed` 让渐变按**视口**取样，带子多高都不影响；不透明既是隐形、又比 α70 更彻底地遮挡（#29 的 70% 下限对它不再适用）。
   ⚠️ 两份拷贝会漂移（不能走 custom property —— #25 陷阱）⇒ 护栏 `normalize(bandBg) === normalize(groundBg)`。
   ⚠️ 代价：`background-attachment: fixed` 的滚动成本**未测**；融化感消失（内容在下沿直接消失，与 stock 一致）。
   ⇒ 整页板：把它**并进 body 那条地面声明的选择器列表**，别手搓「平均色」——在既有 wash 上再叠一条
   自己算的渐变只会换来新接缝（同一条声明 = 同 wash / 同光斑 / 同旋钮）。
   ⇒ 座位：先找宿主自己的 `data-*`（本例 `data-plugin-bar` / `data-plugin-body` / `data-plugin-header-part`
   都是 0.2.2 新增、其自身 CSS 一处未用），再退到 `[class*='…']` 子串；`data-testid` 只能当**软座位**
   （写进注释 + 回帖请上游补正式 `data-*`）。
   ⚠️ 这类机制**常常是某个上游版本才出现的**：0.2.1-rc.5 里 `pageBar` / `plugin-header-paint-height` 命中为 0
   ⇒「规则不匹配」就是正确答案，不是漏适配，先查版本再决定要不要「补」。
   护栏 = `tests/glass-css.spec.ts` 的 `plugin page sticky band (issue #40…)` / `schedule panel rides the ground`
   两组 + 启动级 e2e 的合成座位探针；取证与残留见 `docs/issue-40-plugin-page-band.md`。
5. **boot 关键路径上的注册一律走 `tolerantRegistration`（issue #23）。** entry 的 `apply()` 一同步抛错 → entry FAILED → 整个 `web boot` 中止（`web boot: N entry(s) did not activate`）→ 官方壳崩溃救援 `disableAllPlugins()` 把**所有**第三方插件关停；而 `ctx.effect` 是同步执行并原样 rethrow 的（`ctx.slots.inject` 在槽已声明时同样同步）。⇒ **凡在 apply 同步路径上调用外部注册表**（`ctx.locale.register/addLanguage`、`theme.register`、`ctx.slots.register`、宿主 `webServer.register`）都必须经 `src/registration-tolerance.ts` 的 `tolerantRegistration`：已知「他方已占用」形态（语言包抢 BCP 47 ID、双份安装抢路由/slot/theme id）静默跳过，其余 warn 后同样跳过——没有任何一项注册值得用户的全套插件陪葬。⚠️ **漏包在本地测不出来**：`tests/registration-tolerance.spec.ts` 只穿过已包好的调用路径，全仓库没有任何用例扫 `src/client/index.ts` 的调用点（2026-10-14 核实，此前此处写的「变异检查会红」不成立）——漏包只会在真机 boot 上暴露，所以新增注册点时必须手工对照上面这份调用面。6. **「文档优先」的采纳必须先问「本地有没有更晚、还没落盘的意图」（issue #31）。** 持久状态是三层：
   ① localStorage 即时缓存 ② ThemeRuntime 偏好 ③ 官方 settings 文档（权威）。三者靠
   「本地改 → 300 ms 防抖 → 写文档 → 文档回声 → 采纳」收敛，**回声永远可能晚于下一次本地改**。
   `applyScopeSnapshot()` 的既有判据只有「本地 == 文档 → 跳过」，它不知道本地还有一次变更在队列里或在途
   ⇒ 真机实测：点风味后 0.1–1.4 s，旧回声把 localStorage 与运行时一起回滚，随后的 flush 再把回滚值写进
   `cordis.patch.yml`，**连冲突横幅都没有**（判成 `written`/`noop` 而非 `stale`）。所以任何新增/修改的采纳
   路径都必须过两道闸：**① `pendingLocalSection`**（本地最新未落盘意图，flush 结清才清）**② revision 高水位**
   （revision 倒退 = 过期视图）。真正采纳时还要 `cancelDurablePersist()` + 丢 base revision，否则排队的
   flush 会把回滚值写盘。⚠️ 同一族的两个陷阱：`reapplyThemePrefs()` **不得 dispose-all**（上游 disposer 会把
   当前偏好重置成默认值，见 §5 的注记），以及 **restore 不是一次 pick**（记录 `liveBuiltinPick` 会让
   `builtinPickWins()` 之后否决所有风味恢复）。护栏 = `tests/reentrancy.spec.ts` 的
   `issue #31: a late document echo…` 一组（5 条，五组变异都验证过会红），方案与真机取证见
   `docs/issue-31-theme-switch-echo-race.md`。
   ⚠️ **编号撞车（2026-11-01）**：那份文档用的是**内部编号 #31**，写的时候上游还没有 #31；现在
   GitHub #31 是另一件事（云母模式「卡片间距」滑条，已随 `0.6.6` 发出），其文档为
   `docs/issue-gh-31-card-gap.md`。**新增 issue 文档前先看上游有没有同号**，撞了就加 `gh-` 前缀，
   别再造第二份 `issue-31-*.md`。

7. **「跟随系统深浅色」只能叠 token 层，不能切主题（issue #36，2026-11-04）。** `ui-theme` 的媒体监听器
   首行就是 `if (preference !== 'system') return`，而 `ui-layout` 的 ThemePresenter 把
   `data-ds-theme-source` 写成 `system` 或解析后的 scheme、壳 preload 再镜像成
   `nativeTheme.themeSource` ⇒ **一旦 `setTheme(风味 id)`，渲染进程的 `prefers-color-scheme` 就被钉死**，
   监听器再也不触发。`ThemeDefinition.colorScheme` 又是单值，注册主题表达不了「双端」。
   ⇒ 跟随模式的做法是：偏好留在 `system`，用 `theme.overrideTokens(source, { token: { light, dark } })`
   叠一层（`composeActive()` 按 `active.colorScheme` 取半，Presenter 内联写 body），
   所以原生标题栏、窗口按钮、Platform 登录页全部继续跟随。三条硬约束：
   ① 层的重建/销毁**必须离开 `theme/change` dispatch**（`overrideTokens` 会 publish，同 #10 的陷阱）；
   ② 跟随期间**不要** `rememberBuiltinPreference()`（会把 `system` 记成用户的官方偏好，「关闭」时还原错）；
   ③ `reapplyThemePrefs()` 在跟随下必须改走层的重建（那时没有 active 风味，原路径会早退）。
   护栏 = `tests/follow-system.spec.ts`；真机取证（`themeSource` 恒为 `system`、两半分别解析成
   Latte `#eff1f5` / Mocha `#cdd6f4`）见 `docs/issue-36-follow-system.md` §8.2。

### 用这条准绳做过的判定（可引用的先例）

- 2026-09-15 **驳回** MM（暗色主 accent 提亮）：驳回理由**不是「官方色不许动」**，而是它拿不出「官方取值在 DSH 下不成立」的证据（`#89b4fa` / `#8caaee` 在 `crust` 上远高于 AA，属审美偏好而非缺陷），且 `brand-primary` 已被 `tests/palettes.spec.ts` 的断言锁成契约（不再写行号——行号会随文件漂）。想要更亮的主操作色走 **K（token 覆盖）**，不走 palette。
- 2026-09-15 **立项** VV（success / warn tertiary 对比度）：实测 3.18~4.37 低于 AA，就是「官方取值在本项目不成立」的那类证据；修法仍走第一步（只换混色目标、色相不变）——规则 1 与规则 3 各占一半。

两次判定的完整理由见 `docs/plugin-improvements.md`（「六、2026-09-15 复核」）。

## 项目身份速览：三套名字，不要混淆

这个仓库同时存在三套不同的「名字」，改动前必须先分清（2026-08 仓库改名时踩过一次坑）：

| 名字 | 值 | 说明 |
|---|---|---|
| GitHub 仓库名 | `NoNameLeGo/dsh-catppuccin-theme` | 已从 `dsh-catppuccin` 301 改名，GitHub 自动跳转旧链接 |
| npm 包名 | `@nonamelego/dsh-catppuccin` | **不要改成 `-theme`**——安装/更新检查代码都依赖它（`src/update-check.ts` 的 `PACKAGE_NAME`、`cordis.patch.yml` 的 `name`、README 里的安装/升级命令） |
| 插件 ID / 显示名 | `dsh-catppuccin` | `src/index.ts` 的 `export const name`；运行时的 Cordis 插件身份，不可改 |

- 代码/配置里 `grep dsh-catppuccin` 命中的大多数**都不该改**。只有**完整的 GitHub URL**（`github.com/NoNameLeGo/dsh-catppuccin`，不带 `-theme`）才需要更新为新仓库名。
- npm 包名、插件 ID、本地路径 `link:D:\Vibe-Coding\dsh-catppuccin`（README 里的本地开发命令）一律保持原样。
- `git remote` 的 `origin` 指向 `https://github.com/NoNameLeGo/dsh-catppuccin-theme.git`。

## 参考资料：已迁到 `docs/upstream-contracts.md`

> 下面几节是**动手前查一次**的参考资料，不属于每轮都要读的规则，2026-11-23 为腾出注入预算迁出。
> `AGENTS.md` 曾到 115.6 KB（上限 65,536 字节），被截断的恰好是「下次发版 SOP 步骤 1–4」
> 「故障排查」「其它项目约定」「与报告人协作」——那些是每次干活都要用的，所以让位的是这几节。

| 什么时候翻 | 去哪节 |
|---|---|
| 改玻璃 / 设置 / 持久化前，确认宿主形态与两条桌面壳的差异 | **上游形态与维护核心** —— `web` 是核心，`apps/desktop` + `apps/desktop-host` 是官方壳（应用内插件界面装/升），社区壳 `anywhere-labs/dsh-desktop` 走终端命令；两个壳都不接受普通 `dsh --profile desktop` |
| 动 Windows 标题栏 / 窗口材质 / 外链行为 | **官方桌面壳的插件相关契约** —— 逐条对照表（`dsh-app://` origin、`ELECTRON_RUN_AS_NODE`、`data-windows-titlebar`、标题栏取色 token、外链 `shell.openExternal`）；0.2.1 的两条契约级变化（settings 快照不再带 `mode`、兼容判定迁到 `engines.dsh`）必看 |
| 判「这个插件是哪个壳」 | 同上的壳判别表：`DSH_DESKTOP_NODE_EXECUTABLE` / `desktopProfiles` / `process.versions.electron` 三信号，**社区信号先判**，剩下的 Electron 运行时就当官方 |
| 往 `package.json` 加 `icon` 或往 `files` 加东西 | **插件卡片图标契约** —— 相对路径 + 扩展名白名单 + ≤256 KiB + 必须进 `files`；渲染是 48×48 圆角框内 36×36 `contain` |
| 动 `plugins.bundle.config` 插槽或插件详情页 | **插件详情页的设置区** —— key 是 **npm 包名**不是条目 id；`whileServed` gate；`autoGenerate` 是惰性的（去掉 `configure({auto:false})` 不会长出表单） |
| 上游发版后复算商城兼容窗口 | **DSH STORE 上架状态与契约** —— 自动批准对本插件结构性不可达；窗口 = 除 `next` 外最高 target 及其下两版；声明写在 `dsh.compatibility`，**绝不能**用 `peerDependencies` |

### 这几节里仍然不能忘的硬约束（摘要）

- **`peerDependencies` 里不要声明 `@deepseek-ai/dsh` 范围**：上游 `evaluatePluginCompatibility` 会据此判定，不满足就**跳过整个 bundle**（`>=0.1.5` 对 `0.1.5-rc.3` 为假）。兼容声明只写 `dsh.compatibility`（store 专有字段）。
- **`icon` 必须进 `files`**：Host 读的是安装后的包目录，漏了就是「仓库里有、tarball 里没有」。
- **`plugins.bundle.config` 的 key = npm 包名**（`@nonamelego/dsh-catppuccin`），不是 profile 条目 id `dsh-catppuccin`。
- **设置配置真源按宿主版本分两套**：≤ `0.1.6-alpha.2` 走 `~/.dsh/settings.yaml` 的 `catppuccin:` 段；≥ `0.1.7-alpha.1` 走 profile patch `cordis.patch.yml` 的 `config:`（表单 ns = profile 条目 id = `CATPPUCCIN_ENTRY_ID`，有断言钉住）。`src/client/state-sync.ts` 同时支持两侧，**任何一侧都不能写成硬依赖 `inject`**（写进去另一侧会永久 pending，就是 issue #15 的现象）。
- **`~/.dsh/catppuccin-state.json` 只是 0.5.0 前的一次性迁移源**，此后不再跟踪；别拿它当现状（它缺 `updateChannel` / `shikiStyle` 等后加字段）。
- **本机 `bash` 缺 coreutils**：`ls` / `sed` / `grep` / `sleep` 可能 not found，`rm` 被 shim 拦——删文件用 `node -e` 调 `node:fs` 的 `unlinkSync`，跑脚本走 PowerShell 或 `node`。

**测量资产**（真页 A/B 的跑法、三条硬要求、已知无效方向）见同一份文档的末尾「本机测量资产」一节：
**噪声底线先收敛**（轮询到两张连续截图完全一致）、**A/B 双向注入并核对 `getComputedStyle`**、
**控制项必须 DIFFERS**。

> ⚠️ **`.debug/` 的历史引用大多已经失效，别当成「现在还在」。** 2026-11-16 上午有一次未留记录的
> 批量清空（`.workbuddy/memory/2026-11-16.md` 里没有对应条目，但 26 个目录的 `LastWriteTime` 全都
> 落在 10:28–10:31 这 3 分钟内、文件删尽而只留目录骨架），把 `.debug/issue-24/`、`issue-19/`、
> `issue-39/`、`dsh-store/`、`desktop-audit/`、`frame-audit/`、`icon-preview/` 等一大批取证脚本与
> 截图删掉了；`docs/` 下约 **60 处** `.debug/...` 引用因此指向不存在的文件。**引用任何 `.debug/` 路径
> 前先 `ls` 确认**；写新文档时优先引用仍然存在的这几份（它们是文档点名的复现台，别删）：
> `upstream-021/`（42 MB，0.2.1 适配审计的全部脚本）、`ui-adapt/`（27 MB，issue #27 复现台）、
> `issue-41/real/`（真机像素证据）、`real-verify/`（CDP 探针 + compact-suite shim 重打脚本）。
> **2026-11-23 已清理**：`issue-40-band-ab/shots`、`issue-41/shots`（一次性过程图，结论已入文档）、
> `issue-41/vers` 与各 `*.tgz`（npm 可重下的包缓存）、以及 385 个 0 文件目录骨架（Chrome profile 残壳）。
> `.debug/` 体积 87 MB → 71 MB。

## 下次发版 SOP

发布走 GitHub Actions 的 OIDC **Trusted Publisher** 自动发 npm。正常流程**不要手动 `npm publish`**（手动只是 CI 故障时的紧急回退，见下）。

> ⚠️ **推 tag 前必须先问维护者**：tag 一推就自动发 npm、**撤不回来**（`npm unpublish` 会留下公开痕迹，还可能断掉已安装者的 lockfile）。Agent 可以把准备工作全做完——版本号、CHANGELOG 落节、本地全量验证、release commit——但 `git push origin main --tags` 这一步要等维护者点头。（2026-09-21 教训："继续未完成的工作" 被理解成含发版，于是自行发了 v0.5.5；版本内容没问题，但流程错了。）

### 发布前检查（一次性配置，已就绪但请复核）
- npmjs.com → 包 `@nonamelego/dsh-catppuccin` → Settings → **Trusted Publisher**：Repository 必须为 `dsh-catppuccin-theme`（当前已配好）。若与仓库名不一致，CI 的 `Publish to npm` 步会失败。

### 0. 选版本号（决定发布渠道）
- 正式版（版本号**不含** `-`）：`0.x.y` → 发布后进 `latest` 标签
- 预发布（**含** `-`）：`0.x.y-beta.n` → 发布后进 `beta` 标签
- `publish.yml` 用 `require('./package.json').version.includes('-')` 自动判断 `latest`/`beta`，无需手动指定。

> 📌 **版本号规则（维护者 2026-11-04 定，覆盖此前「特性必开新次版本」的做法）**
>
> - `0.7.0` 之后**依次走 `0.7.1`、`0.7.2` …… `0.7.9`**：**特性和修复都进 `0.7.x`**，
>   不再因为「这是特性」就自动开 `0.8.0`。
> - **走到 `0.7.9`、该往下一个号走的时候，先问维护者要不要用 `0.8.0`**——不要自行决定，也不要
>   顺手写成 `0.8.0-beta.n`。没问就到 `0.7.9` 为止。

> ⚠️ **发版版本号**：`latest` = **`0.7.5`**（2026-11-17；tag `v0.7.5` → Publish run `44024618596` success、
> CI `44024612555` 双绿）= **issue #41 的「材质那半」**：卡内借用菜单 token 的第三方面板把
> `--dsw-menu-backdrop-filter` 在卡子树里塌成 `none`（浮动 + compat 都做），**不是调半径**——
> 无头复现里 stock 40px 剩 0.2%、皮肤自己的 14px 剩 0.8%，两者肉眼无差，去掉 blur 才回到 30–37%；
> 同批新增设置项 **卡内浮层实度** `glass.cardOverlay`（30–180%，100 = 宿主 alpha，因为模糊只有开/关两档，
> 填充才是连续轴）。**测试 457 全绿**（24 文件）；真机已验（官方壳 `0.2.2-rc.3` / mica / DPR 1.5）。
>
> **`beta` = `0.7.6-beta.0`**（2026-11-18；tag `v0.7.6-beta.0` → Publish run `44330435967` success、
> CI `44330436018` 绿）= **上游 `dsh-market#1237`（PR #1246，1.73.21）的吸顶行**：对方给出
> `var(--dshm-sticky-bg, …)` / `var(--dshm-stuck-bg, …)` 两个未声明变量，本皮肤让**静止态交还地面**、
> **吸顶态画地面场本身**（逐字复制 body 的三层声明 + 行上 `background-attachment: fixed` 做视口锚定），
> 不碰 hashed 类名、不加 blur、不动 `--dsw-alias-bg-base`。float only。取证见
> `docs/issue-gh-1237-market-sticky-rows.md`。**该条目仍在 CHANGELOG 的 `[Unreleased]` 里**（预发布惯例：
> 不单独落版本节，转正时再落）。
>
> ⚠️ **仍未做**：#40 的 Latte 像素复验（带子上下沿 20px 采样、滚动中途下沿是否还有硬切）与 4 风味 × 光斑
> 0/200% 同色采样；#39 的四风味全矩阵 tooltip 扫描（只跑了 Latte + Mocha 两态）；#37 的像素前后截图；
> macOS / Linux 壳全部未验。
>
> 📚 **更早的版本流水（0.5.6 → 0.7.4，约 30 KB）已搬到 [`docs/release-history.md`](docs/release-history.md)**，
> 那里按时间倒序记着每版的 Publish run id / CI run id / 测试条数 / 当时的遗留项。
> 搬它的原因：那一大块曾把本文件顶到 115.6 KB，**超出 65,536 字节的注入预算**，被截断的恰好是下面
> 「下次发版 SOP 步骤 1–4」「故障排查」「其它项目约定」「与报告人协作」这些干活要用的小节。
> **规矩**：新记录写在这里的当前基线；只有被顶替的旧基线才搬去 `docs/release-history.md`。

#### 两条埋在流水里、仍然有效的规则

> 它们原先夹在发版历史中间（已随流水迁走），这里保留**当前仍然成立**的部分。

> ⚠️ **2026-11-06（issue #38）补：上面那张「加字段要动的清单」现在是 5 处**，漏的第 5 处是
> **采纳文档时的缓存写回**（`src/client/index.ts` 的 `writeLocalSection`）。漏它的后果不是「设置不生效」，而是
> **双 origin 的写回死循环**：文档被采纳却不进缓存 ⇒ 每次发布都判定「本地 ≠ 文档」⇒ 把自己的旧值推回去，
> 两端每秒互推一次、`cordis.patch.yml` 被反复重写。#38 之前这张清单是手抄的，现在由映射类型兜住（新字段不写就编译不过）。
> ⚠️ **2026-09-29 报告人更正（issue #17 末条评论）**：上面这条结论的**扫描范围只有 DSH 上游 + 本插件**，别读成「这台机器上没有样式入口」——
> **第三方插件可以自带**：`dsh-better-sidebar@0.21.1` 就有 `customCss` 配置项，gate 在它自己的 `titleBarScheme === 'custom'` 上
> （`const customCss = scheme === "custom" ? snapshot.prefs.customCss : ""`），以 `data-dsh-custom-css` 注入，写在 profile patch 里该插件条目的
> `config:` 下。当时我们在 issue 里据此断言「你们本地的 `customCss` 应该是自制的」是**错的**（已由报告人纠正）。


### 1. 升版本 + 本地验证
1. 编辑 `package.json` 的 `version`（连同本次要发布的代码改动）
2. **更新 CHANGELOG.md**：在 `## [Unreleased]` 追加条目，或发版时把草稿生成后润色成 `## [<version>] - <日期>` 节。生成草稿：
   ```bash
   pnpm changelog:gen            # 打印 上一 tag..HEAD 的草稿（按 conventional 分组）
   pnpm changelog:gen -- --write # 直接写入 [Unreleased] 节
   ```
   然后人工润色（补日期、合并条目、删噪音）。**正式版发版前必须已有对应 `## [<version>]` 条目**——publish.yml 的 `Verify changelog entry` 步会拦截缺失（预发布跳过该校验）。
3. 本地自测：`pnpm typecheck && pnpm typecheck:tests && pnpm build && pnpm test`（CI 也会跑同样步骤，但先自查）

### 2. 提交 + 打 tag + 推送（触发发布）
```bash
git add . && git commit -m "chore(release): 发布 v<version> ..."
git tag v<version>            # tag 名 = "v" + package.json 的 version，例如 v0.2.7
git push origin main --tags   # publish.yml 监听 v* tag 推送
```

### 3. 验证发布成功
- GitHub → Actions → `Publish Package` run 应为 `success`（`gh run watch <id> --exit-status` 可以直接等结果）。日志里出现 `+ @nonamelego/dsh-catppuccin@<version>` 就是发出去了（还会带 provenance 签名）。
- **确认版本号时必须绕开仓库的 `.npmrc`**：本仓库的 `.npmrc` 指向 `npmmirror`，所以裸跑的 `npm view` 读的是**镜像**，而镜像滞后没有上限——2026-09-21 发 v0.5.5 时，官方 registry 隔一分钟就有 `latest: 0.5.5`，而镜像过了 4 分钟仍显示 `0.5.4`（上一轮 v0.5.4 记的「约 3.5 分钟延迟」其实也是镜像滞后，不是 npm 的）。验证命令显式带 registry：
  ```bash
  npm view @nonamelego/dsh-catppuccin dist-tags --registry=https://registry.npmjs.org
  ```
  权威信号是 `Publish to npm` 步日志里的 `+ @nonamelego/dsh-catppuccin@<version>`（带 provenance 签名）；`npm notice ... may take a few minutes` 只是 npm 的常规提示，不代表要等。
- `git push` 偶发 GitHub **502**，直接重试即可（不要改 remote、不要 `--force`）。

### 4. 发布后
- **⚠️ 刚发完版，自己（或用户）立刻去装会发现「装到的是上一个版本」——这不是没发出去，是 pnpm 11 的
  `minimumReleaseAge`。** 2026-10-03 实测：pnpm 11.7.0 的配置 schema 里内置
  `"minimum-release-age": 24 * 60`（**= 24 小时**，`pnpm config get` 查不到，因为它来自默认值而非配置），
  `pnpm add <pkg>@beta` 会把窗口内的新版本**静默过滤**掉、解析到**上一个**符合窗口的版本
  （实测 `@beta` → 装到 `0.5.9-beta.1`，而镜像元数据里 `beta` 明明是 `0.5.10-beta.0`），
  而插件界面自己查 tag 得到的是新版本 ⇒ **界面显示新版本、实际装的是旧版本**（本次的症状就是
  「0.5.10-beta.0 装上了但卡片没有图标」，因为旧版本没有 `icon` 字段）。
  三条出路：① **指名精确版本**（`@nonamelego/dsh-catppuccin@0.5.10-beta.0`）——pnpm 会自动把该版本写进
  profile 的 `minimumReleaseAgeExclude`；② 在该 profile 的 `pnpm-workspace.yaml` 里给本包**整包豁免**
  （`minimumReleaseAgeExclude:` + `  - '@nonamelego/dsh-catppuccin'`，本次已给
  `~/.dsh/profiles/desktop` 加上，之后每个 beta 都能立刻装）；③ 等发布满 24 小时。
  诊断口诀：**先看 lockfile 的 `specifier:` 与已装 `package.json` 的版本，再看 `pnpm view <pkg>@<tag>`**——
  两者不一致就是撞上了这个窗口，别去查「是不是没发出去」。
- **把上面 `> ⚠️ 发版版本号` 那句的版本号改掉**（历史：写 0.5.1 时已到 0.5.2/0.5.3、写 0.5.3 时已到 0.5.4 —— 所以把它当成发版流程的最后一步，别指望“下次顺手”）。
- **误发了版本号怎么办**（2026-10-27 踩过：并行会话把 beta 发成 `0.6.6-beta.0`，维护者裁定该号归位到 `0.6.5-beta.2`）：
  npm **不允许改名**，只能二选一——① `npm deprecate <pkg>@<ver> "说明"`（保留可安装性、装的人会看到警告，推荐）；
  ② 72 小时内 `npm unpublish <pkg>@<ver>`（彻底移除，但同版本 24h 内不可再用）。
  ⚠️ **两件事都做不了走 CI**：`publish.yml` 用的是 OIDC 可信发布，连 token 都不存（`gh secret list` 为空），
  而 **npm 的可信发布只覆盖 `npm publish`，不覆盖 deprecate/unpublish** ⇒ 只能本机做，且必须先把
  `~/.npmrc` 里那个 `//registry.npmjs.org/:_authToken` 换成新的（2026-10-27 实测旧 classic token 回 401，
  `npm whoami` 直接 Unauthorized）。做完把 dist-tag 指回正确的版本，并核对
  `https://registry.npmjs.org/-/package/@nonamelego%2Fdsh-catppuccin/dist-tags`（该端点不缓存）。
- **CHANGELOG 底部的链接引用**也要顺手维护：`[Unreleased]` 指向新 tag（`compare/v<new>...HEAD`），并给新版本补一行 `[<version>]: compare/v<prev>...v<new>`。上个版本漏了，导致它停在 `v0.5.1...HEAD`。
- 若插件已收录于 awesome-dsh-plugin，收录条目无需随发版改动。
- 正式版发完如 README 需要同步变化点，并入本次 release commit。

## 故障排查（发版失败）

**背景**：`Publish to npm` 步骤历史上**连续失败多次**（v0.1.2 ~ v0.2.5），而 `0.2.6` / `0.2.6-beta.0` 是绕过 CI、本地手动 `npm publish` 发出的——原因是 Trusted Publisher 的 Repository 与（改名前的）仓库名不匹配。改名并同步配置后，下次发版是 CI 通道的首次验证点。

- 失败在 **pnpm/action-setup** 步（`Multiple versions of pnpm specified`）→ workflow 的 `version` 与 `package.json` 的 `packageManager` **字符串必须完全相等**，否则 action 直接抛错。本仓库只保留 `packageManager`（workflow 不传 `version`，官方推荐用法）——2026-09-15 加 `packageManager` 时踩过一次，差点让发版在第二步失败。
- 失败在 **Typecheck** 步、本地却过（`TS2307: Cannot find module '@deepseek-ai/...'`）→ **本地过 ≠ CI 过**：TS 会向上逐层查找 `node_modules`，本仓库位于 `D:\Vibe-Coding` 下，父目录的 `node_modules` 里有什么就能解析什么（幽灵依赖）。未声明的 `@deepseek-ai/*` 类型包必须写进 `devDependencies`；拿不准时把仓库复制到**工作区之外**（如 `%TEMP%`）跑一遍 `pnpm install --frozen-lockfile && pnpm typecheck && pnpm typecheck:tests && pnpm test`——2026-09-15 的 `@deepseek-ai/dsh-api-remotes` 就是这样被 CI 抓到的。

- 失败在 **install / build / test** 步 → 本地构建问题，先在本地重跑 `pnpm install && pnpm build && pnpm test`。
- 只失败在 **Publish to npm** 步：
  1. 首选怀疑 **Trusted Publisher 与仓库名不匹配** → npmjs 网页确认 Repository = `dsh-catppuccin-theme`。
  2. 打开该 run 的日志，看 `npm publish` 的具体报错（`errCode` / 401 / 403 / E401 等）。
- **紧急回退**（确信 CI 短时间修不好时）：本地手动发，必须显式走 npmjs registry——仓库 `.npmrc` 指向 npmmirror，直接 `npm publish` 会发错仓库/失败：
  ```bash
  npm publish --registry=https://registry.npmjs.org --tag latest   # 正式版
  npm publish --registry=https://registry.npmjs.org --tag beta     # 预发布
  ```

## 其它项目约定
- **文档里引用代码位置一律用符号名，不写字面行号**（写 `export const name` / `GLASS_PRESETS` / 断言名 / token 名，不写 `index.ts:54`）。行号写完当天就开始腐坏——2026-10-09 体检时 `AGENTS.md` 两处行号已分别漂了 3 行与 58 行。`docs/` 下的历史档（`code-audit-*` / `issue-*` / `locale-review`）已在开头统一标注「行号为写作当时快照」，活文档（本文件 / README）请直接写符号名。
- 提交信息用中文 conventional 风格：`feat(...)` / `fix(...)` / `chore(release): ...` 等。
- **提交身份（强制，2026-12-01 起）**：**本地提交必须用 GitHub noreply 邮箱，禁止真实邮箱**。本机已设，换机器 / 新 clone 先设这两条：
      git config user.name  "NoNameLeGo"
      git config user.email "128235330+NoNameLeGo@users.noreply.github.com"
  提交前自查 `git log -1 --format='%an <%ae>'`（应是 `NoNameLeGo <128235330+NoNameLeGo@…>`）；一旦看到 `@qq.com`：只有 HEAD 一条用 `git commit --amend --reset-author`，已提交未推送的多条用 `git rebase origin/main --exec 'git commit --amend --no-edit --reset-author'`。不要用 `--author=` 覆盖成真实邮箱，全局 `~/.gitconfig` 也要写 noreply（本机已是），别只靠本仓 config。
- **别人的身份不要动**：`aurasuisui` / `147332724+aurasuisui` 那几条是 PR 作者（#34 / #40 / #42 / #43），不是笔误；合并 / rebase / cherry-pick 时保留原作者，别手改。
- **历史里的 `nonamelego@qq.com`（325 条）已经公开**：**不要为了「顺手清理」自行重写历史 + force push** —— 会打断别人的 clone/fork，且属于对外动作，先问维护者。参照系：网页端合并产生的那 2 条本来就是 noreply，说明账号的「邮箱隐私」是开着的，漏的只有**本地提交**这一处。
- **隐私红线**：提交与文档里不写本机绝对路径 / 用户名（写 `<workspace>` / `%USERPROFILE%`）、不写 token / key / cookie / 抓包原文；截图与日志先脱敏再入库。
- **CHANGELOG 双语**：希望 changelog 条目附带英文摘要时，在 commit 正文里写一行 `EN: <英文摘要>`（大小写不敏感）；`pnpm changelog:gen` 会自动把它渲染为 `- **中文标题**（EN: 英文）`。没有 `EN:` 行的 commit 只输出中文——双语是可选增强，不强制每条都要写英文。
- 玻璃质感（玻璃拟态）皮肤代码在 `src/client/glass/`；主题调色板由 `pnpm gen:palettes` 生成（`scripts/generate-palettes.mjs`）。
- dsh-TUI 主题文件在 `themes/`（四个风味各一个 `~/.dsh-tui/themes/` 用 JSON），由 `pnpm gen:themes` 生成（`scripts/generate-tui-themes.mjs`，读同一份官方色板缓存）；改键映射后重跑并核对 dsh-TUI `src/theme.ts` 的 Theme 键。
- TUI 安装入口是 `src/tui-themes.ts`（子路径导出 `./tui-themes`，cordis.patch.yml 第二行）：激活时幂等同步主题到 `~/.dsh-tui/themes/`；dsh-TUI 没有主题注册 API，目录是唯一接缝，`catppuccin-*.json` 命名空间归本插件所有、同步即覆盖。
- 插件预览图（README 专用，存在 `assets/previews/`）：`scripts/screenshot-previews.cjs` 出四风味图、`scripts/screenshot-glass.cjs` 出玻璃图、`scripts/combine-previews.py` 合成斜切大图（输出 `combined.png` / `glass-combined.png`，`hero-mocha.png` 是中间产物、已入 `.gitignore`）。三者都要求本地 GUI 跑在 `http://127.0.0.1:3080`；`screenshot-previews.cjs` 已修好并端到端跑通（2026-09-18/21），但**必须把 `dsh web` 打印的 token 传进去**：`node scripts/screenshot-previews.cjs <token>`。不带 token 时 bare origin 回 401 空白页，脚本会以 `openSettings` 90s 超时的形式失败——这是它长期卡住的真因（其余两个：行标题 `?` 徽标让 exact 文本匹配恒为 0；弹窗内「跟随系统」有两处）。**每张风味图都在关闭设置弹窗后拍**：弹窗遮罩会把整页压暗（实测侧栏读成 `182,183,186` 而非 Latte 的 `239,241,245`），脚本会断言弹窗确已关闭，否则直接报错而不是交出一张暗图；出图后跑一遍 `combine-previews.py` 同步 `combined.png`。
- **`assets/` 不进 npm 包**（`package.json` 的 `files` 不含它，图片只在 README 用），所以 README 里的图片一律写**绝对** `raw.githubusercontent.com` URL——别改回相对路径，否则 npm 页面会失去图。
- 对外 API 文档：`pnpm docs:api`（typedoc）→ `docs/api/`。**该目录不入库**（已 `git rm --cached` + 进 `.gitignore`，见 WW），本地按需生成即可；生成物当前是旧的（本次已重生成，但以后只在需要时重建）。重跑时 typedoc 会打一条 `origin` remote "not valid" 的警告——**实测是虚警**：链接照样生成，且指向当前 commit 的 permalink（`blob/<sha>/src/...`），无需改配置。真要自己写模板就用 `disableGit` + `sourceLinkTemplate`，注意 `{path}` **不含 `src/` 前缀**（否则生成 404 链接）。
- `src/profile-detect.ts`：更新检查里「自动探测当前 profile 名」的实现（探测失败回退 `web`）。
- CI 配置：`.github/workflows/ci.yml`（push main / PR，只读权限）——两个 job：`check`（install + typecheck + build + test）与 `boot-e2e`（**启动级 e2e**，见下一条；独立 job 是因为它要装宿主 + 下载 Chromium，且与 `check` 并行，实测 +54~73 s）；发布另有 `.github/workflows/publish.yml`（`v*` tag / 手动 dispatch，OIDC 可信发布，无 token 入库）。**普通提交只靠 ci.yml 把关**——发布链路里才跑检查的旧格局已经让两次发版失败（幽灵类型依赖、跨测试污染）。
- **启动级 e2e**：`scripts/e2e-boot-check.cjs`（**在仓库里**，不是本机探针目录）。做法：临时 `DSH_HOME` → `dsh plugin --profile web add link:<repo>` → `dsh web --no-open --port 0`（token 在 stdout）→ 走掉宿主首次运行引导（2 步：内测声明「继续」、API Key「稍后配置」）→ 打开设置、进入插件的 **Catppuccin 分区**（issue #27；断言 scope 到 `[data-catppuccin-settings]`）断言行/风味/玻璃开关（**2026-10-18 起**：宿主钉 `0.2.1-rc.2`，设置入口按宿主形态分流——≤0.2.0 是侧栏脚独立「设置」按钮，0.2.1 起是「账号菜单」→「设置」；`0.2.x` 设置面板是覆盖全屏的 modal，页面级采样前先 Escape），并采样**级联后**的关键计算样式（侧栏玻璃片不得有 `backdrop-filter`、composer 卡必须保留、compat 下浮动面有 rim 而 `panel` 不被描边、**issue #16：右侧栏容器关闭态不得有 blur**——真会话下查宿主渲染出来的 `[data-sidebar-right-panel]`，新 `DSH_HOME` 无会话时跳过；另有**不依赖会话**的合成 markup 版本，往真页里塞一份 `P3OORG_panel` + `P3OORG_panelBody` 读计算样式，真 Chromium 真样式表，带「容器外的同名类仍必须被模糊」的对照组）。本地跑法：`pnpm build` 后 `NODE_PATH="$APPDATA/npm/node_modules/@playwright/cli/node_modules" node scripts/e2e-boot-check.cjs`（想验证某个具体 DSH 版本就加 `DSH_BIN=<该版本>/node_modules/@deepseek-ai/dsh/lib/bin.js`）。**刻意不做整图 diff**（理由与方案取舍见 `docs/plugin-improvements.md` §3.9）。已知边界：新 `DSH_HOME` 没有工作区/会话 ⇒ PP 选中行采样**会跳过并打印 skipped**（不会假绿）；改过视觉后仍应手动重出四风味预览（上一条）。**2026-09-27 在 `0.1.7-rc.2` 上实测的三个坑都已在脚本里修掉**（别再改回去）：① 首次运行向导是多包拼的多步流程，**步骤切换的间隙整棵子树会短暂脱离 `role=dialog[aria-modal]`**，只看 dialog 会在第一步「继续」后就收工，之后每次点击都被残留的 `_mask_*` 遮罩拦下（30s 超时）⇒ 找不到 dialog 时按按钮文案在全页找、并轮询到遮罩消失；② **「兼容模式」那一次点击会静默不生效**，于是它下面所有 compat 断言都在「compat 其实没开」的状态下取样（rim 找不到 / `panel` 没描边 / 右侧栏没 blur 一起假绿）⇒ 必须轮询到 html 真挂上 `data-dsh-glass-compat` 再往下，并把这个切换本身也断出来；③ 本机 `%LOCALAPPDATA%\ms-playwright` 被清空时退到**系统 Chrome** 并加 `--no-proxy-server`（本机沙箱的 `HTTP_PROXY` 会吃掉 localhost）。另外：临时 `DSH_HOME` **可能会自动建出一个默认会话**（本机 rc.2 实测有），所以右侧栏那条真机断言不一定跳过——它跳过时说 skipped，跑到了就给出真数字。
- **「已实现」≠「接线正确」（2026-09-22 审计教训）**：那轮两个 P1——跨窗口旋钮不同步、读侧陈旧写保护恒不成立——都通过了类型检查与当时全部 158 条用例，因为缺陷恰好落在**没有事件穿过的分支**（`event.key in NUMERIC_KEYS` 判的是属性名）和**时序假设**（两次 `getSnapshot()` 在同一同步块）上，只读代码看不出来。改交互/持久化代码时补两类测试：**接线测试**（每个 `if`/`switch` 分支至少被一个真实事件穿过——例：`tests/glass-layer.spec.ts` 把 `storage` 处理器的每个分支各走一遍）与**时序测试**（用可注入的 revision 模拟「防抖窗口内先被外部改过」——例：`createBaseRevisionTracker` 的用例）。修 bug 时**默认用变异测试证明新断言会红**（改回旧写法跑一遍），完整清单见 `docs/code-audit-2026-09-22.md`。
- 本机 `bash` 环境缺 coreutils（`ls`/`sed`/`grep`/`sleep` 都可能 not found），要跑脚本请走 PowerShell 工具或 `node -e`；`git` / `gh` 可用。**`rm` 也被 shim 拦**：删文件用 `node -e "require('node:fs').unlinkSync('x')"`。

- **可选改动项要先问维护者**：`docs/issue-28-fused-composer-plan.md`（issue #28 的 **B 方案**——输入卡与 dock 合成一个圆角框 + 中间分割线 + 设置里的开关，默认关，特性 / `0.7.x`）**只是方案，未批准实施**。任何会话都不要自行开工、不要「顺手把开关加上」，先让维护者明确回答「做 / 不做」。同一 issue 的 **A 方案**（dock 补背板，修复 / `0.6.x`）已实施（`0ce81ff`）并随 `0.6.3-beta.3` 预发布带上。

## 与报告人协作（issue / 评论 / 关闭）

- **对外发言必须先经维护者同意**：issue 评论、关闭、任何公开文字都先问（用户明确要求过两次）。内部动作（读、改代码、本地测量）不必问。
- **评论里每个数字都要可复核**（实测值 + 口径），并且写成「**预期 + 依据 + 不达标怎么办**」三段式；不要承诺没有证据的效果。已发布 ≠ 已验收。
- **关闭时写明重开条件与下一手**。症状若是「收益 / 占用」这类只有报告人硬件能测的东西，先例（#13）是：写清已修内容 + 代理证据 + 「若不降请重开，我立刻上批次 B（退顶栏 `-95px` 自造重叠）」。不要为了看板干净而提前关。（**后续**：2026-09-21 维护者判断无需复测，批次 B 也随之不排期——该先例本身仍成立，只是这一单的下一手被主动放弃了。）
- **关闭者是谁，决定「关闭」能证明什么（2026-10-22 补，踩过）**：`gh issue list --state closed` 只给 `stateReason=COMPLETED`，**看不到 actor**——必须查 timeline 的 `ClosedEvent.actor`（GraphQL `timelineItems(itemTypes:[CLOSED_EVENT])` 或 `/issues/<n>/timeline`）。实测：`#14` 由报告人 `Thytheiu` 关，`#24`–`#29` 由报告人 `TWFU-wcy` 关（其中 `#27` / `#28` / `#29` 关闭前 **0 条评论**），其余为维护者关闭。**报告人自行关闭 ≠ 维护者验收**：它只说明「他那边看起来好了」或「他不再跟进」，验收结论仍只能来自真机实测 / 测试。⇒ 进度文档里凡报告人关闭的 issue，必须同时注明**关闭者**与**关闭前是否有我方回复**。
- **回复稿要真的贴出去（2026-10-22 补）**：`.debug/issue-<n>/reply.md` 只是草稿，**贴到 issue 才算数**。#27 / #28 / #29 的稿子都写好了，但关闭前 issue 里 0 条评论——报告人是在没看到任何说明的情况下自己关的。发版修好后的顺序应是：**先贴修复说明（版本号 + 升级方式）→ 再关 / 等报告人关**；草稿留在 `.debug/` 不算完成。
- **审报告人的判据**：先分清他给的每个读数能证明什么。先例（#12）：白底 `#fff` **不能**证明「当时用的是官方主题」——本插件亮度旋钮 100 也给白底（`--dsh-glass-brightness-white: 1`）；能当判据的只有**文字 token**（官方 caption `173,178,184` / secondary `97,102,107` vs Latte `#7c7f93` / `#5c5f77`）。
- **反过来：我们给他的判断也要先实测再发（2026-10-27 复盘）**。三条规矩，先例见
  `docs/issue-audit-reporter-vs-agent.md`：
  1. **评审他给的补丁 → 重建可运行变体跑测试，再下结论**。读 diff 摘录判断分支位置本轮错了两次
     （#30「两处必须修」全部撤回）；重建时注意单文件 bundle 里本来可见的 import 要补，否则异常被
     cordis notify 吞掉 → **测试假红**，看起来像补丁失效。
  2. **说「成本高 / 做不到」之前跑最小实测**。#17 的两处成本论：通用的 CSS 排除（`!important + initial`）
     实测会把**宿主自己的**底色一起抹掉，`@layer` 又会让材质在所有宿主声明过 `background` 的地方失效
     ⇒ 机制判断成立；但「两套设置 API 各写一遍」**是错的**——两套 schema 出自同一张
     `catppuccinSchemaFields()`，真实成本在 `stateToMutateOps` / `settingsSectionsEqual` / Host schema /
     设置行 UI 四处（#38 起是五处：还有采纳写回 `writeLocalSection`）。
  3. **写「没有 X」前先问「我的 grep 覆盖了谁」**。#17 那句「DSH 与本插件都没有通用自定义 CSS 入口」源于
     只扫上游 + 本插件，被报告人用 `dsh-better-sidebar@0.21.1` 的 `customCss` 当场纠正（gate =
     `titleBarScheme === 'custom'`，注入属性 `data-dsh-custom-css`）。范围不够就写「在本插件与上游范围内
     未发现」，别写成「不存在」。
  另记一条**部分成立**的：#17 ②「`:where()` 只降权重、不阻止规则生效」——实测它**能**救回宿主自己也声明
  过的属性（代码块底色），但救不了「宿主没声明」的元素、也去不掉 blur 成本；正确说法是「只修 A2 那一类」。
- 报告的机制推断**逐条核对**后再回：本轮 #13 的两处表格错（边缘渐变条、composer 卡片都不是 mica 独有）就是这样查出来的——**自己代码注释里的同类说法也要一起改**。
- **第三方插件的浮层报「被盖住 / 毛玻璃变灰」= 契约问题，不是缺陷（issue #41，2026-11-14）**。先确认它是不是
  渲染在 `[data-composer-card]` 内（输入框旁的 chip / 面板基本都是）。是，就用下面这段回，**不要承诺皮肤侧改造**：

  > 本皮肤给输入卡建立了层叠上下文（卡必须压住转录区、宿主 dock 行与 7 层的上下渐隐带），所以卡内**任何**
  > 后代的 `z-index` 都封顶在卡的层上，`position: fixed` 也不豁免；另外宿主自 0.2.2 起给 composer 座位加了
  > `will-change: transform`，卡内 `fixed` 还会被重新锚定（视口坐标失效）。请把面板 `createPortal` 到
  > `document.body` 并用视口坐标定位——这是唯一同时躲开两个成因的做法；必须在卡内渲染时改用 `absolute` +
  > 卡内定位，并接受「最高到卡层」。这个问题只在**玻璃开启**时存在（关玻璃 = 上游原样），详见
  > `docs/issue-41-composer-stacking-trap.md`。

  反向也要防：若有人为了「修」它把卡的 `z-index` 往上调，卡会盖住侧栏（9）与顶栏（8）；往下调 / 删
  `isolation`，`z-index:-1` 的材质面直接沉到转录层下（#41 §3.3 实测）。护栏在
  `tests/glass-css.spec.ts` 的 `composer stacking trap (issue #41)`。
