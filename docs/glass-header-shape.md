# 顶栏形态：悬浮卡 / 贴边（`glass.headerShape`，2026-12-13）

## 起因

DSH `0.3.0` 重做了会话顶栏：它现在是**通栏一条带**（`min-height: 76px`、`padding: 10px 28px 0 20px`、
底部 `0.5px border-l3`），标题行 + 视图页签（对话 / 轨迹 / 上下文 / 编队 / 统计）都长在里面，
内容从它**下方**开始滚（`ConversationRoot.module.css` 的 `.header`，实测见
`docs/issue-0.2.2-rc.5-0.3.0-rc.1-adaptation-audit.md` §5.5）。

而本皮肤的云母模式自 0.6 起把这条 `header` 做成了**独立磨砂卡片**：

- `[data-dsh-glass-float] [data-phase] header:not([class*='headerBlank'])` —— 通栏宽度收成
  阅读列、`margin: var(--dsh-glass-gap) auto 0`、20px 圆角、发线、卡片填充、阴影、
  `backdrop-filter`；
- `[data-phase='active'] [data-conversation-scroll] { margin-top: -95px; padding-top: 107px }`
  —— 正文从卡片**下方穿过去**，靠模糊吃掉边界。

0.3.0 之前这套读起来是「整套界面都是悬浮卡」的一部分；0.3.0 之后那条带子本身有了设计
（页签 + 通栏 + 底部发线），再套一张卡片就像**另一个产品的壳**。维护者 2026-12-13 的结论：
要一个开关，让这块只吃配色与地面材质，不悬浮。

## 做了什么

一个新字段 `glass.headerShape`：

| 值 | 观感 | 机制 |
|---|---|---|
| `float`（**出厂值**） | 0.6.x 以来的悬浮磨砂卡 + 滚动穿透 | 顶栏卡片族照旧生效 |
| `flush` | 上游原样的通栏带，只上配色 / 地面 | `<html>` 挂 `data-dsh-glass-header-flush`，卡片族与 `-95px` 位移一起被 `:not()` 关掉 |

**这是一个纯减法开关**：`flush` 状态**不新增任何绘制**，也没有自己的填充或模糊。理由两条：

1. **没有东西从它下面穿过**（`-95px` 位移关掉了），`backdrop-filter` 在这里是纯成本
   （AGENTS 规则 4 推论 ①）；
2. 上游这条带子**本来就没有填充**——它透出的是 `.root` 的 `bg-base`，而玻璃层早就把
   `.root` 的板子擦掉了（`[data-dsh-glass] [data-phase]`），所以它自然透出**地面**。
   真给它涂一层，反而会造出一条上游没有的色带（就是 issue #40 那类「宿主自己涂 bg-base 的
   页级板」反过来做一遍）。

## 落点（新增一个持久字段要动的 6 处，与 issue #38 的清单一致）

1. `src/state.ts` —— `GlassState.headerShape`、`DEFAULT_GLASS`、`sanitizeState`、
   `isDefaultState`、`settingsSectionsEqual`、`replayLocalChanges` 的 `carryGlass`；
2. `src/settings-catppuccin.ts` —— Host schema（`Schema.union(['float','flush'])`，
   默认值取 `DEFAULT_GLASS.headerShape`）；
3. `src/client/state-sync.ts` —— `stateToMutateOps`（漏了它 = 文档写不进去、下次采纳把选择弹回去）；
4. `src/client/glass/glass-layer.ts` —— `GlassSettings` 镜像、`HEADER_SHAPE_KEY` 读写、
   `storage` 事件分支、`getRemoteState` / `applyRemote` / `resetDefaults`、
   `applySettings()` 里的属性开关、`unmount()` 里的清理；
5. `src/client/glass/glass-row.tsx` + `src/client/locales.ts` —— 「顶栏」两档，
   **只在云母模式出现**（兼容模式本来就是原版排版，这一档在那儿是死控件；与「卡片间距」
   滑条同一套 gating）；
6. `src/client/glass/glass.module.css` —— 四条顶栏规则 + 一条滚动位移加 `:not(...)` 门。

## 验证

- `tests/glass-css.spec.ts` › `session-header shape (glass.headerShape, 2026-12-13)`（3 条）：
  ① 每条顶栏规则都过门；② `flush` 状态**没有任何规则**（纯减法）；③ `-95px` 位移也被门住。
  变异：拆掉卡片规则的 `:not()` → 4 条红；在 `flush` 状态加一条 `background` → 2 条红。
- `tests/glass-layer.spec.ts` › `GlassLayer session-header shape`（2 条）：属性随设置开关，
  关掉总开关时一并摘除。
- `tests/rows.spec.tsx` › `glass row: session-header shape`（2 条）：云母下给选项、
  兼容下不渲染；两个标签走字典。
- `tests/state.spec.ts` / `tests/settings-seam.spec.ts`：字段清单与漂移守卫按新字段补齐。
- `scripts/e2e-boot-check.cjs` 在 DSH `0.3.0-rc.1` 真页上 **28/28** 通过（本开关不改变任何
  既有断言的前提条件）。

## 没做的事

- **没有真机像素验收**：两种形态在真窗口里的观感（尤其 `flush` 在滚动中途是否真的没有色差）
  只做了静态推理——`flush` 不画东西，所以理论上不存在能偏色的像素；要拍照请在有内容滚动的
  会话里对比「静止 / 滚到一半」两张。
- **没有给 `flush` 做发线以外的材质**（例如一条磨砂带）。想要的话是 `glass.module.css` 里
  一条 `[data-dsh-glass-header-flush] [data-phase] header { … }`，但那就违背上面第 1、2 条理由，
  应该先有证据再动。
- 顶栏内部的其他 0.3.0 新件（页签条、连接器页、timeline）仍按 §5.5 维持「不吃玻璃」。
