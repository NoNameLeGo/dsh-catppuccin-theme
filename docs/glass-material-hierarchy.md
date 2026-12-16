# 玻璃材质层级：哪些边框相同，哪些刻意不同

> 2026-12-16 维护者反馈「侧栏边框没有顶栏那样的亮边」后核对并落定。
> 规则源在 `src/client/glass/glass.module.css`；设置页的提示文案是
> `glass.rimHint`。数值按普通对比度、Mocha/暗色口径（Latte 见代码变量）。

## 一句话

**外框统一在 base 档，主输入框故意更强，Modal 内部故意更实，控件故意更软。**
这不是漏做统一，而是玻璃材质的层级。

| 表面 | 外框 | 圆角 | 填充 | 模糊 / 阴影 |
|---|---|---|---|---|
| 悬浮顶栏（会话标题卡） | `--dsh-glass-rim`：24% 主文字色 | 20px | `--dsh-glass-card`：52% × frost | 有背景模糊；`edge` 顶线 + `drop` |
| 左侧边栏的外框 | **同一 `--dsh-glass-rim`：24%** | 20px | **同一 `--dsh-glass-card`** | **无 blur**（背后是静态地面，模糊是恒等变换，纯 GPU 成本）；`::before` 带 `edge`，外层 `drop` |
| 底部输入框 | `--dsh-glass-rim-strong`：30%（浅色 20%）更强 | **24px** | 同一 `--dsh-glass-card` | 有模糊；外层专用双层 `input-shadow` |
| 设置 / Modal 弹窗 | `--dsh-glass-rim`：24%，与顶栏/侧栏同档 | 20px | `--dsh-glass-card-raised`：64% × frost，更实 | `::before` 平面，有模糊；`edge` + `drop` |
| 侧栏「新会话」、气泡、普通卡片、暗色菜单边 | `--dsh-glass-rim-soft`：16%（浅色 12%）更轻 | 各组件自己 | 视组件 | 内部控件不得比容器外框更亮 |

浅色方案三档为 `rim-soft 12% / rim 18% / rim-strong 20%`；`prefers-contrast: more`
会把三档一起抬高，但不改变相对层级。

## 为什么输入框不是 24%

它平放在页面地面上，填充很淡；如果外框只用普通 24%，暗色下虽然可见，但输入区会
和普通卡片一样平。`rim-strong` + 24px 圆角 + 双层近远阴影把「主要操作面」托起来
（issue #22 追办、#45 的浅色回调）。把三处全部拉平会失去这个层级。

## 为什么侧栏看不到模糊而顶栏有

顶栏下面会滚动正文，背景确实在变，模糊有意义。侧栏背后是静态地面；它的
`backdrop-filter` 不会改变像素，却会让浏览器每帧回读并可能让文字重新栅格化
（issue #13）。两者可见的填充、外框、顶亮线同配方，只省略无收益的模糊。

## 侧栏右边框的特定坑（2026-12-16 修复）

上游 Windows 标题栏分支有
`[data-windows-titlebar] .sidebarCol { border-right: none }`，特异性高于普通的
`[data-dsh-glass-float] [class*='sidebarCol']`。所以即使改了边框颜色，它也只会
吃掉右边那 1px；实机取样左缘 `rgb(51,52,68)`、右缘却是 `rgb(17,18,29)` 的深色阴影。

修法是把侧栏外框放到独立规则
`[data-dsh-glass-float] [class*='sidebarCol'][class*='sidebarCol']`（重复属性把
特异性抬到 0,3,0），四边统一 `1px solid var(--dsh-glass-rim)`。重复的类属性是
承重墙，测试锁在 `tests/glass-css.spec.ts`。不要改全局 `rim-soft` 的值：气泡、
控件、暗色菜单还靠它保持更轻的层级。

## 要不要给用户每面单独调边框？

2026-12-16 的判断：**暂不开放**。边框差异是设计层级，不是缺陷；单独开关会稀释
默认审美并把测试矩阵乘大。先由设置页的 `glass.rimHint` 解释当前规则即可。若未来
出现多次独立需求，再考虑 **一个全局的「描边强度」** 同时按比例缩放三档，而不是
把顶栏/侧栏/输入框/弹窗各自交给用户设计。
