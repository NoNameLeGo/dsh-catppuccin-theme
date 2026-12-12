# issue #46：兼容层的子串族只画在「每族最外层」上

- 适用的修复版本：`0.7.6-beta.3`（问题存在于 `0.7.5` / `0.7.6-beta.2` 的 compat 模式）
- 相关：issue [#46](https://github.com/NoNameLeGo/dsh-catppuccin-theme/issues/46)（报告人 `aszmk`，触发插件 `dsh-rewind-plugin`）、
  [`glass-mis-hits.md`](glass-mis-hits.md)（命中族总表）、
  [`issue-22-rim-regression-2026-11-07.md`](issue-22-rim-regression-2026-11-07.md)（同为「座位 / 身份选错」）
- 代码：`src/client/glass/glass.module.css` 的 compat 段（三条规则：blur / 填充 / rim）；
  生成物 `src/client/glass/glass-css.gen.ts` 由 `pnpm gen:glass-css` 重建（CI 有一致性闸门）
- 护栏：`tests/glass-css.spec.ts` 的 `paints the compat overlay RECIPES on each family root only (issue #46)`

## 1. 现象

compat（兼容模式）下，报告人的回退弹窗里**每一行文字、每个选项、选项的 label 与 hint 都被单独
画了一圈 1px 描边 + 一层半透明底色 + 一层背景模糊**，视觉上像调试用的 outline；弹窗最外那圈是
预期，内部全是误伤。切到云母（mica）模式即消失 ⇒ 只与 compat 段有关。

## 2. 根因

compat 的两族是**子串 + 后代**匹配：

```css
[data-dsh-glass-compat] [class*='popover'],
[data-dsh-glass-compat] [class*='dropdown'] { … }
```

`[class*='popover']` 不区分「面」与「面里的盒子」。报告人的插件用标准 BEM：根 `.dsh-rewind-popover`，
内部 `-title` / `-target` / `-option` / `-option-label` / `-option-hint` / `-impact` / `-note` /
`-actions` / `-primary` / `-ghost`（还有 `-below` 变体）——**每个类名都含 `popover`**，于是三条规则
（`background` / `backdrop-filter` / `outline`）在每个元素上各生效一次。同一段代码里官方菜单族是带
守卫对的（`[role='menu']:not([data-menu-material]):not([data-menu-material] *)`，issue #22），只有这两族漏了。

后果不止是难看：`backdrop-filter` 让每个盒子各成一张合成层并逐帧回读 backdrop，嵌套之后下层文字被
反复模糊发灰（报告人原话：「并各自带一层半透明底色和背景模糊」）。

## 3. 源码级取证（`dsh-rewind-plugin@0.26.0`，npm 包）

为了确认「最外层」到底是不是报告人说的那圈「设计预期的框」，直接把插件包拉下来看了源码
（`npm pack dsh-rewind-plugin@0.26.0`，`lib/client.js`）：

| 事实 | 出处 | 对判定的意义 |
|---|---|---|
| 类名表 `CLASS` 里有 **12 个类名**含 `popover`（`popover` / `-below` / `-title` / `-target` / `-option` / `-option-label` / `-option-hint` / `-impact` / `-note` / `-actions` / `-primary` / `-ghost`） | `var CLASS = {…}` | 报告人数出的 7 个只是他屏幕上同时出现的那几个，实际更多 |
| **只有 `.dsh-rewind-popover` 声明 `background` / `backdrop-filter` / `border-radius` / `box-shadow`** | 样式段第 215 行起 | 它就是面板本身；其余全是行 / 标签 / 按钮 |
| `-option` 是 `background: transparent`，只在 `:hover` / `:focus-visible` 用 `--dsw-alias-interactive-bg-hover`；`-impact` 自带一行浅底；`-primary` / `-ghost` 是按钮底色 | 同上 | 我们的填充叠在它们上面 = 双层底色（报告人说的「各自一层半透明底色」） |
| 面板由 `mountShell` 里 **`document.body.append(root)`** 挂到 body | 第 637 行 | 祖链里没有任何带族名的元素 ⇒ 根守卫命中的就是面板本身，不会把框挪到某个透明壳上 |
| 根上 `role='dialog'`、**没有** `aria-modal`，父级也不是 `[role='presentation']` | `openPopover` 第 716 行 | 我们的 dialog 配方（带座位守卫，issue #34）够不到它 ⇒ 三个子串规则是**唯一**来源，诊断闭合 |

按这 14 个元素搭 fixture 实测（jsdom 跑样式表自己的选择器）：**旧选择器命中 14 个，加根守卫后命中 1 个**——
正是那圈「设计预期」的外框。

## 4. 修法

只加**每族根守卫**，其余不动（三条规则各自加同样的守卫）：

```css
[data-dsh-glass-compat] [class*='popover']:not([class*='popover'] *),
[data-dsh-glass-compat] [class*='dropdown']:not([class*='dropdown'] *) { … }
```

即「一个元素是本族的根 ⇔ 没有祖先带同一子串」。

| 形状 | 旧 | 新 |
|---|---|---|
| 报告人的回退弹窗（14 个元素） | **14** | **1**（面板） |
| 通用合成形状（弹窗根 + 6 个盒子 + `.x-dropdown` 及其 2 个 item） | **10** | **2**（每族一个根） |

引擎侧确认：jsdom 29.1.1（本仓测试引擎）能正确解析并排除复杂 `:not()`；`lightningcss`
（`pnpm gen:glass-css` 的解析器）原样接受、不降级；Chromium 88+ 支持 `:not()` 内的复杂选择器
（Electron 壳远高于该门槛）。

> **一个要讲清楚的取舍**：根上的 `background` / `backdrop-filter` 仍由**本皮肤**覆写（插件自己也声明了
> 一份）。这是 compat 对所有浮层族的一贯做法，修复前后对根**完全没有变化**——变的只是内部那些盒子
> 不再被画。

## 5. 刻意不照抄报告人的两处写法

1. **跨族排除**（`:not([class*='popover'] *, [class*='dropdown'] *)`）。它会把「一个 popover 面板嵌在
   某个 `*dropdown*` 壳里」也一并杀掉 —— 那不是 #46 的症状，属于另一族的判断，本轮没有证据。
   同族守卫对报告人的场景效果完全一致，且不引入 `:is()` 的权重抬升。测试里专门锁了这条：
   `fixture('<div class="x-dropdown"><div class="p-popover">…')` 时 `inner-pop` 仍必须拿到材质。
2. **`>` 子代组合**（他的第三条建议写成 `> [class*='panel']:not([class*='panel'] *)`）。根不总是
   挂载点的直接子元素 (本插件就是 body 直挂)；一旦宿主把面板再嵌一层，带 `>` 的写法会**静默失效**
   （不报错、也没有测试会红）。真正起作用的是 `:not()`，所以守卫保留、`>` 不要。

## 6. 顺带做掉的 P2，以及没做的那一条建议

- **P2（已做）：右侧栏 `[class*='panel']` 那半条选择器直接删除**，不是「加守卫保留最外层」。
  理由不是审美而是可证伪：宿主右侧栏容器自己的类名就是 `P3OORG_panel`，**整棵子树都满足**
  「`*panel*` 的后代」，所以任何根守卫都会把它全排除（fixture 实测：旧写法命中 wrapper +
  `panelBody` + 内层 panel，加守卫后 0）——它是一条**永远匹配不到**的选择器，唯一作用是给同一个矩形
  多叠两层 blur。删除后：玻璃由 wrapper 那条单独承担（展开态 3 层 → 1 层），`#16` 组的两条断言
  按新事实翻面（`panelBody` / 内层 panel 在展开态也必须**没有** blur），`#17` 的族计数断言 1 → 0。
  变异验证：把那条选择器插回去 ⇒ `#16` + `#17` 两条立刻变红。
- **第三方显式钩子**（他的长期方向）。本皮肤已有 `data-dsh-glass-surface` / `data-dsh-glass-add`，
  但那是 `glass-seams.ts` 扫描**宿主元素**贴上去的（float 段在用）；若让 compat 也认它们，兼容模式下
  宿主的新会话按钮等会突然长出玻璃卡，等于改了 compat 的观感。真要做应新增专属属性
  （如 `data-dsh-glass-overlay`）当**新公开契约**，单独一轮。

## 7. 仍未取证（必须记住的边界）

**宿主自己的 `*popover*` / `*dropdown*` 结构没能离线扫。** `.cache/dsh-ref` 已空；
`node_modules/@deepseek-ai/*` 的读取被 OPS 判为 `PATH_RESTRICTED`（不允许换 shell 绕过）。
所以「宿主某个 `*dropdown*` 的外层是壳、里层才是板」这种情形只能上真机确认。真机闸门：

```js
// 兼容模式真页控制台：列出本族里「被同族祖先包住」的元素，逐个看它是不是真正看得见的那块板
for (const s of ['popover', 'dropdown']) {
  const all = [...document.querySelectorAll(`[class*='${s}']`)]
  console.table(all.map((el) => ({
    cls: String(el.className).slice(0, 40),
    nested: !!el.parentElement?.closest(`[class*='${s}']`),
    bf: getComputedStyle(el).backdropFilter,
    bg: getComputedStyle(el).backgroundColor,
  })))
}
```

重点扫：回退弹窗（已由第 3 节源码确认无嵌套）、模型选择器、设置里的下拉、会话右键菜单、命令面板。
报告人的插件这一侧已经**不需要**真机复核结构；剩下未验的是「视觉上确实只剩一圈框」的像素级确认。

## 8. 验证记录（2026-12-12）

- `pnpm typecheck` / `pnpm typecheck:tests` / `pnpm lint` / `pnpm build` / `pnpm test` 全绿，
  **483 条**（25 文件；本次新增 1 条，fixture 用的是插件真实的 14 元素形状）。
- 变异三连（每次重跑整份 spec，确认变红后还原）：去掉守卫 ⇒ 红；守卫写成同元素
  `:not([class*='popover'])`（谁都匹配不上）⇒ 红；改成跨族 ⇒ 红。三处都先被「样式表里三处成员都必须
  带守卫」那条文本断言抓住 —— 也就是说行为断言（根命中 / 13 个后代不命中 / 跨族仍命中）是**意图锁**，
  文本断言才是第一道闸。
- 未做：真机像素复验（需装 `dsh-rewind-plugin` 并开 compat）。
