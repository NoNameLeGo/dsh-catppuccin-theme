# 顶栏（会话标题卡）宽度：断链修复 + 独立宽度轴（2026-12-13）

> 行号为写作当时快照，引用代码请用符号名。

## 1. 报告人的现象与原话

> 「调了正文部分是不会改变标题栏的宽度的，我是想要标题栏顶栏这部分可以调」

实测现象（真机截图，mica / Mocha）：**顶栏卡比它下面的正文栏窄一截**，而且拖动正文栏的抓手
（`data-width-handle='left'|'right'`）时顶栏纹丝不动。原因是我们的样式表读了一个**在那个子树上
根本不存在**的自定义属性——于是 `max-width` 永远走 fallback。

## 2. 取证：变量换座位了

| 版本 | 谁写宽度 | 写在哪 | 顶栏能不能读到 |
|---|---|---|---|
| `0.2.0-rc.2` / `0.2.1-rc.2`（audit ⑤ 当时） | `ConversationWidthControls.publishWidths()` | `container.parentElement`，即 `[data-phase]` 根 | **能**（顶栏是它的子元素，继承得到） |
| `0.3.0-rc.1`（当前） | 同上 | `container` 本身，即 `[data-conversation-content]` | **不能**（顶栏是它的**兄弟**） |

证据（`app.asar` 解包源码）：

- `@deepseek-ai/dsh-client-ui-conversation/src/client/skeleton/ConversationWidthControls.tsx`
  的 `publishWidths()`：`container.style.setProperty('--dsh-chat-user-width', …)` /
  `--dsh-conversation-column-width`；
- 同包 `ConversationContent.tsx` 结尾：`<WidthControls container={body} phase={phase} />`，
  而 `body` 就是那个带着 `data-conversation-content` 的 `<div>`；
- 同包 `ConversationHeader.tsx`：`<header className={css.header}>` —— 是 `body` 的**兄弟**。

CSS 自定义属性只沿**祖先链**继承，兄弟之间不通。⇒ 顶栏那三条 `var(--dsh-chat-user-width, …)`
全部落到 fallback `clamp(680px, 列宽×64%, 920px)`，与正文拖拽彻底脱钩。
`glass.module.css` 里原本写着「`publishWidths()` 用 `container.parentElement`，所以顶栏继承得到」——
那句话在 0.2.x 成立，在 0.3.0 已经不成立，只是没人重测过。

## 3. 修法：镜像 + 分支链

### 3.1 镜像（`src/client/glass/glass-header-width.ts`）

把 `[data-conversation-content]` 上的两个内联变量复制到它最近的 `[data-phase]` 根，换成插件自己的
名字（`--dsh-glass-body-width` / `--dsh-glass-column-width`）：

- 拖拽只改内联 `style`，不产生 childList 变化 ⇒ 观察器必须带 `attributes`（`attributeFilter: ['style']`）；
- 一次拖拽每帧一次写，一次流式回答每 token 一次 childList ⇒ 两条都合并成**每帧一次**的
  `requestAnimationFrame` 回调（与 `startGlassSeamStamper` 同一套节流）；
- 自己的写会再进一次观察器：值没变就不写，第二趟自然停下（不设防会成帧级死循环）；
- 宿主 `publishWidths()` 在没有用户偏好时是 **`removeProperty`**，所以镜像也必须
  `removeProperty`——留一个空值会赢下 fallback 链，把顶栏压成 0 宽。

生命周期挂在玻璃层上：`mount()` 起、`unmount()` 拆，并在 `unmount` 清掉镜像属性（层关掉时
样式表整片失效，留着也没用，清掉更干净）。

### 3.2 CSS：四段链

`glass.module.css` 的 mica 顶栏卡，`max-width` 从两段变成四段（由外到内）：

1. `--dsh-glass-header-width` —— **新旋钮**的 `custom` 值（px）；
2. `--dsh-glass-body-width` —— 宿主拖出来的正文宽度（镜像）；
3. `--dsh-chat-user-width` —— 宿主本名，留给仍然写在根上的老宿主；
4. `clamp(680px, calc(--dsh-glass-column-width × 0.64), 920px)` —— fallback，且现在吃**镜像的列宽**
   而不是 1500px 哨兵，所以「没拖过的用户」第一次就落在真实阅读宽度上，而不是 920px 设计上限。

外层仍是 `min(…, calc(100% - 32px))`。

**轨迹面板（`[data-dsh-glass-trajectory]`）只跟到第 4 步的同一份 fallback**，刻意**不**读
`--dsh-glass-header-width`：`custom` 的存在意义就是「我要让标题卡比正文宽」，把轨迹面板一起拖宽
等于把这个刻意的错位又对齐回去。

## 4. 新旋钮（`glass.headerWidth` + `glass.headerWidthPx`）

| 字段 | 类型 | 默认 | 范围 |
|---|---|---|---|
| `glass.headerWidth` | `'follow' \| 'custom'` | `follow` | — |
| `glass.headerWidthPx` | number（px） | `920` | `HEADER_WIDTH_MIN`(480) … `HEADER_WIDTH_MAX`(2400) |

- `follow` 就是修好之后的行为：顶栏 = 正文阅读宽度 + 32px（audit ⑤ 的对齐意图）；
- `custom` 写死像素，标题卡可以比正文更宽（仍被 `100% - 32px` 夹住列宽）；
- **只对云母生效**：兼容模式的顶栏是宿主自己的平条、没有卡片几何，旋钮在那里会是个「看着能动、
  其实不动」的死控件，所以设置行里按模式隐藏（与 `gap` / `cardOverlay` 同一处理）；
- 两个字段分开而不是「0 = 跟随」：设置 seam 把「解析成出厂默认」当作「用户还没选过」，
  哨兵会把所有合法自定义值都变成「没选过」。

## 5. 护栏（每个都做过变异验证）

| 用例 | 变异后变红的行为 |
|---|---|
| `tests/glass-header-width.spec.ts`（7 条） | 把 `closest(PHASE_SELECTOR)` 改成不存在的选择器 → 5 条红 |
| `tests/glass-css.spec.ts` 的 ⑤「header 的 follow 分支 === 轨迹上限」 | 把 `--dsh-glass-header-width` 拼错 → 红 |
| `tests/state.spec.ts` 的 sanitize 一组 | 把 px 的 `clampFinite` 换成裸赋值 → 红 |
| `tests/glass-layer.spec.ts` 的变量发布组 | （校验 `follow` 时**不写**该属性、`custom` 时写 `px`、关层时清） |
| `tests/rows.spec.tsx` 的「GlassRow header width」3 条 | （校验 mica 才有、`custom` 才出滑块） |
| `tests/settings-seam.spec.ts` / `tests/state.spec.ts` 的字段漂移守卫 | 新字段没进 mutate 列表 / Host schema → 红 |

## 6. 未做 / 已知边界

- **真机像素复验未做**：需要把本仓库 `link:` 进用户的 `desktop` profile 并重载 GUI（本次会话
  明确要求不打扰另一个正在跑的 Agent 会话，所以只做到 `pnpm build && pnpm test` 全绿）。
- 镜像依赖宿主的 `data-conversation-content` / `data-phase` 两个属性；上游若改名，顶栏会退回
  fallback（不会崩，只是不再跟随）——`glass-css.spec.ts` 的 ⑤ 只锁样式表，锁不到 DOM 属性，
  所以真机复验时请顺带确认「拖正文时顶栏跟着动」。
- 兼容模式没有这条轴（见 §4）。
