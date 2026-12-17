# 插件页分段标签条：从实体 #313244 色块改为同阶梯的玻璃面（2026-12-17）

> 触发：维护者截图指出插件管理页顶部的「已安装 / 插件市场 / 发现 / 连接器」标签条仍是一块不透明的
> 实体色块。目标宿主：DSH `0.3.0-rc.3`（`dsh-client-ui-plugin-manager` 同版本）。

## 现象与定位

插件页面（`PluginManagerPage.tsx`）的页头由宿主 0.2.2 起的 `data-*` 钩子标记，分段控件挂在
`[data-plugin-bar] > header > [data-plugin-header-part='tabs']` 之下，用的是 primitives 的
`SegmentedTabs`（`data-size="sm"`）：

| 部件 | 上游样式（`SegmentedTabs.module.css`） | Mocha 里的取值 |
|---|---|---|
| 轨道 `.tabs` | `background: var(--dsw-alias-bg-module-platform)` | `--dsw-static-neutral-bluish-800` = `#313244` |
| 滑块指示器 `.indicator` | `background: var(--dsw-alias-bg-layer-3)` | 同一条 `bluish-800` = `#313244` |
| 指示器描边 | `border: .5px solid var(--dsw-alias-border-l3)` | 渲染为 `1px rgba(255,255,255,.16)`（暗色） |

关键点：**插件页是主面板（`data-slot="main"` → `[data-dsh-glass-frame] > centerCol`），不在
`[data-dsh-glass-settings]` 的作用域里**。设置对话框里那套把 `bg-module-platform` 等 alias 重指向半透明
混合的规则因此到不了这里；而玻璃的全局只改了正文地面和会话/侧栏/输入卡等，没有碰这两个 alias。
于是页面静置在 #25 地面（带 wash 的渐变）上时，这条标签条是页头唯一的实体色板。

用真实 `0.3.0-rc.3` 运行时 + 临时 profile（Mocha、云母、frost 20）在 1440×900@1.5 下实测：

- `[role=tablist]`（`244×34`，x=380 / y=96）计算样式 `background-color: rgb(49, 50, 68)`；
- 指示器同样是 `rgb(49, 50, 68)`，只有 `1px rgba(255,255,255,.16)` 的边框区分选中项；
- 对 `[data-plugin-panel]` 全部后代做不透明板扫描：除这条 tab 控件外只有「添加插件」主按钮
  （`rgb(205, 214, 244)` 主操作色，属有意的主按钮配色），没有别的漏网之鱼。

## 修法

在 `src/client/glass/glass.module.css` 中，对标签条所在的**宿主自带钩子**重映射它消费的两个 alias：

```css
[data-dsh-glass-float] [data-plugin-header-part='tabs'] {
  --dsw-alias-bg-module-platform: color-mix(in srgb, var(--dsw-static-neutral-bluish-800) calc(38% + 38% * var(--dsh-glass-frost, 1)), transparent);
  --dsw-alias-bg-layer-3:      color-mix(in srgb, var(--dsw-static-neutral-bluish-800) calc(30% + 30% * var(--dsh-glass-frost, 1)), transparent);
}
/* Latte 同样的两个角色从亮端取：module-platform → bluish-60，layer-3 → bluish-00 */
[data-dsh-glass-float] body:not([data-ds-dark-theme]) [data-plugin-header-part='tabs'] { …同样的 alpha 阶梯… }
```

几个决定：

- **复用设置对话框的 alpha 阶梯，不发明第二套材质。** 设置块用两个辅助变量
  `--dsh-glass-settings-raised`（`38% + 38% * frost`）与 `--dsh-glass-settings-soft`（`30% + 30% * frost`）；
  标签条不在那个作用域，无法直接继承变量，所以把同一表达式内联进两条 `color-mix`。测试把设置块里的
  表达式代入后逐字符相等比较（`mirrors the settings dialog ladder exactly (drift guard)`），
  以后谁改了设置阶梯而没改这里会直接变红。
- **只重映射两个 alias，不动几何。** `SegmentedTabs` 的圆角、内边距、高度、指示器位移动画、边框全是宿主
  的；规则里只有两条自定义属性声明，不写 `background` / `border-radius` / `padding` / `position`。
- **不加 `backdrop-filter`。** 标签条背后是静态地面：滚动态时 #40 的
  `[data-plugin-bar][data-natural]::before` 画的正是**不透明的地面本身**（不是移动的列表内容），
  静置时背后也只有 body 地面。按 issue #13 的谓词，这里 blur 是恒等变换；加了只会把整条 header
  提升成合成层并重新抗锯齿文字。`GROUND_ONLY` 已加入 `plugin-header-part` 这一项（只匹配这个
  data 钩子，**不**泛化到 `header`——会话顶栏合法带 blur），往这里加 blur 会红；新测试自身也断言
  规则里不含 `backdrop-filter`。
- **跟随系统「减少透明度」。** `@media (prefers-reduced-transparency: reduce)` 块里新增两项：
  把标签条的两个 alias 用 `!important` 钉回宿主原值（暗色都回 `bluish-800`；Latte 轨道
  `bluish-60`、指示器 `bluish-00`），于是系统要求减少透明时它回到不透明的 stock 色，与同一块里
  已经处理的卡片/菜单一致。
- **只挂云母（`[data-dsh-glass-float]`）。** 与 #40 的吸顶带规则、会话顶栏卡一致：兼容模式保留宿主自己的
  实底页面（`centerCol` 仍是 `bg-base`），标签条保持宿主原样的实体面，逐像素等于 stock。探针里把
  `data-dsh-glass-float` 换成 `data-dsh-glass-compat` 后，加规则 / 不加规则截图与计算色完全一致。
- **不改 `[class*='pill']` 等全局圆角规则，不碰 dockkit。** `SegmentedTabs` 的标签按钮带 `pill` 类，
  已有全局 `border-radius: 8px` 规则管它；这次只改颜色 alias。座位必须用
  `data-plugin-header-part='tabs'`：页面上还有另一个 `role="tablist"`——dockkit 的标签条
  （`data-dockkit-strip`，非激活态 `0×0`）——若是写 `[role='tablist']` 会误伤它。

为何不用 `--dsh-glass-card` / `--dsh-glass-card-raised` 直接当底色：那两者是
`52% × frost` / `64% × frost`，默认 frost 20 时只有约 21% / 26% 的 alpha，标签条会淡到几乎看不见，
且会让轨道和指示器的层级反掉；设置对话框已经为此定过一档「控件更淡但看得见」的 38%+38% 阶梯。

## 真机等价验证（无头 Chrome，真实宿主运行时）

探针用安装包 `app.asar` 内 `0.3.0-rc.3` 的 `dsh web`（临时 `DSH_HOME`、web profile + 官方
`dsh-experimental-plugin-market-bundle` / `dsh-client-ui-connectors` bundle，本插件为 `link:`），
系统 Chrome 以 1440×900、DPR 1.5、`zh-CN` 打开；始终用宿主真实 DOM 与真实样式表，无注入补丁。

| 状态 | 轨道计算色 | 指示器计算色 | 像素采样（轨道 / 指示器 / 地面） |
|---|---|---|---|
| Mocha，改前 | `rgb(49, 50, 68)` | `rgb(49, 50, 68)` | 49,50,68 / 49,50,68 / 20,20,32 |
| Mocha，改后 | `color(srgb .192157 .196078 .266667 / .532)` | 同色 `/ .42` | **35,36,50** / **41,42,59** / 20,20,32 |
| Latte，改后 | `color(srgb .901961 .913725 .937255 / .532)`（`#e6e9ef`） | `color(srgb .937255 .945098 .960784 / .42)`（`#eff1f5`） | 截图目视：淡灰轨道 + 近白高亮，边框 `rgba(0,0,0,.12)` |
| 兼容模式（证明未命中） | `rgb(49, 50, 68)` | `rgb(49, 50, 68)` | 加规则与不加规则一致 |

含 0.4 的 `--dsh-glass-frost` 下，alpha 分别解为 `0.532` / `0.42`。Latte 是通过设置页切到 Latte
再回 Mocha 实测的（`body` 无 `data-ds-dark-theme`、`--dsw-alias-bg-base` = `#eff1f5`）。
改后的 Mocha 截图里，轨道比地面略亮（35 vs 20），选中滑块比轨道再亮一档（41），边框仍在——
即保留了「选中项可辨」的层级，同时不再是一块不透明的独立色板。
另测极端档（只算计算样式，未逐像素）：frost 0 → alpha `.38` / `.30`；frost 1.4 → `.912` / `.72`；
用 CDP 把系统偏好模拟为 `prefers-reduced-transparency: reduce` 后，两者的计算色都回到
`rgb(49, 50, 68)`（即宿主不透明原值）。

**Latte 的取舍（非缺陷，需知悉）：** 浅色楼梯是「轨道 `bluish-60` 比底色深、指示器 `bluish-00` 近底色」。
加了透明度后轨道被底色抬亮到约 `#eceef3`，而指示器（子元素叠在半透明轨道上）约 `#edeff4`：两者
平均 ΔRGB 约 1.1/255（stock 是 `#e6e9ef` 对 `#eff1f5` ≈ 7.7/255）。也就是说浅色下选中态的**填充差**
变小了，辨认主要靠宿主自己的 `rgba(0,0,0,.12)` 描边、500 字重与主/次文字色。这与设置对话框里
`SegmentedTabs` 走的是同一条阶梯（同病同药），是「一套材质两个作用域」的代价；若维护者希望浅色有更强
的选中填充，需要连设置块一起调阶梯，而不是只在插件页单独发明一套。暗色三风味则是改善：
stock 轨道与指示器同为 `#313244`（Δ0），现在轨道/指示器相差约 6/255，选中更易读。

证据截图与脚本（本地，未入库）：`.debug/plugin-page/preview-before.png` / `preview-v1.png` /
`after-plugin-header.png` / `after-latte-header.png` / `before-plugin.json` / `after-plugin.json`。
脚本：`.debug/plugin-page/probe-plugin.cjs`、`verify-flavors.cjs`、`preview-fix.cjs`。

## 护栏与残留

- `tests/glass-css.spec.ts` 新增 `describe('plugin page header tabs (2026-12-17)')` 四条：
  ① 座位：float-only、用 `data-plugin-header-part='tabs'`、无 `class*=`、不抓裸 `role=`、不在
  `[data-dsh-glass-settings]` 作用域，且恰为暗/亮两条 remap + 两条减少透明度覆盖；
  ② 按 `;` 拆出**所有**属性名，确认只有两个 alias 声明，无 `backdrop-filter`、无背景/圆角/边框/
  内边距/位置/高度；③ 与设置对话框阶梯逐字符相等（漂移护栏）、alpha 含 frost、且源 token 分别是
  bluish-800（暗）/ bluish-60、bluish-00（亮）；④ `prefers-reduced-transparency` 下钉回不透明
  宿主原值且带 `!important`。`GROUND_ONLY` 加入 `plugin-header-part`。
- 测试 **23 文件 450 条全绿**（原 446 + 4）；`pnpm typecheck`、`pnpm typecheck:tests`、`pnpm build`、
  `pnpm lint`（0 error）通过。
- 残留：
  - 未在官方 Windows 桌面壳（真实安装、带 dshmarket 的 4 个 tab）上截图验收；本轮用的是同版本
    `0.3.0-rc.3` 运行时 + 系统 Chrome 的等价 DOM/样式，dshmarket 只是给插件页增加贡献 tab，
    `SegmentedTabs` 座位相同，但那条 4-tab 画面仍待真机确认。
  - `--dsh-glass-frost` 乘数取 0 与 1.4（滑条 0 与 70）只验了计算 alpha（`.38/.30`、`.912/.72`），
    未做逐像素测量；滑条 100（乘数 2.0）未单独采样。
  - 其它壳（macOS / Linux）未验。
