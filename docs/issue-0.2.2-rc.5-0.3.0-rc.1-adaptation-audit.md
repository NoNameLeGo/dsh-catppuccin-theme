# DSH `0.2.2-rc.5 → 0.3.0-rc.1` 适配审计（2026-12-13）

- 状态：**审计完成；§3 的四条 + §7.1 已于同日（2026-12-13）实施完毕**，实施记录与三处
  「与本文方案不同」的决定见 §10。审计当时的结论是**有真活要干，且其中一件（token 全量重生）
  不能直接跑**——生成器的未知档位回退会把两个新色步映射成 `text`，比现状更差（§3.1.3）。
- 触发：上游 `0.3.0-rc.1`（2026-12-12 发布，`dist-tag: next`）是 `0.3.0` 的首个候选，汇总了自
  `0.2.2-rc.5` 以来的全部变更；上次适配审计（`docs/issue-0.2.2-rc.5-0.2.3-alpha.2-adaptation-audit.md`）
  只覆盖到 `0.2.3-alpha.2`，且当时判定「零适配」。**0.3.0 打破了那个结论。**
- 取证方式：**全部读上游真实源码**（npm tarball 与 GitHub tag 双份，见 §1），不是靠发布说明推断。

## 1. 版本口径与取证现场

| 对象 | 值 | 证据 |
|---|---|---|
| 上游当前 dist-tag | `latest` = **`0.2.2-rc.5`**、`next` = **`0.3.0-rc.1`**、`alpha` = `0.3.0-alpha.1` | `npm view @deepseek-ai/dsh dist-tags --registry=https://registry.npmjs.org` |
| 本插件版本 | `0.7.6-beta.3` | `package.json` |
| 上次真机适配基线 | `0.2.2-rc.3`（issue #40/#41 取证）/ `0.2.2-rc.5`（rc.5 审计 §7） | 两份 `docs/issue-*adaptation-audit.md` |
| 本轮对比两端 | **`0.2.2-rc.5`**（`latest`）↔ **`0.3.0-rc.1`**（`next`） | 见下 |
| 上游 tag 的 commit | `dsh-v0.3.0-rc.1` = **`bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`** | `gh api repos/deepseek-ai/deepseek-harness/git/ref/tags/dsh-v0.3.0-rc.1` |

取证现场（**均不入库**，`.cache/` 已在 `.gitignore` 里）：

```
<workspace>\.cache\dsh-030\
  v030\package\          @deepseek-ai/dsh@0.3.0-rc.1 的 tarball 解包（含 src/、docs/）
  v022\package\          @deepseek-ai/dsh@0.2.2-rc.5 同上
  inst030\node_modules\@deepseek-ai\   完整依赖树（666 包）—— 客户端 85 个包的 src/ 全在
  inst022\node_modules\@deepseek-ai\   同上（670 包）
  dryrun\                对 0.3.0 token 做 palette 重生成的**未落地试跑**（见 §3.1.3）
  *.mjs                  本轮全部扫描脚本（needle 计数、token 解析、缺口分类）
```

要点：**上游 npm 包现在带 `src/`**（TypeScript 源码 + asserts 注释），所以这一轮是**读源码**而不是读产物。
`@deepseek-ai/dsh-web-frontend` 还带**已构建的 shell 产物**（`dist/assets/*.css`），宿主全局 CSS 的搬家
（§4.2）就是拿它两个版本比出来的。

## 2. 结论（一句话）

**四条要动手：token 覆盖（§3.1，P0，含一个「不能直接重生」的陷阱）、React 19（§3.2）、
list 槽的 `[data-slot-item]` 包装（§3.3）、`ctx.emit` 聚合抛错（§3.4）。** 其余（样式安装换代、宿主 CSS 搬家、主题钩子、`--dsh-*` 变量、
`engines.dsh` 判定、六个 `client.inject` 包、`configForms` / `locale` / `theme` 服务、平台模块表）**逐项核对后
不动**——证据在 §4，每条都给了可复核的判据。

## 3. 必须改

### 3.1 P0 ｜ token 覆盖：3 个新别名 + 5 个新静态步，**但「全量重生」会退化成 `text`**

`design-platform.css` 是 `--dsw-*` 全表的真源，这一版**确实变了**：

| 判据 | `0.2.2-rc.5` | `0.3.0-rc.1` |
|---|---|---|
| 文件字节 / md5 | 29861 B / `9c64dd22d1de86585fcbad4c9461efd8` | **30325 B / `ed3cd50c69a2074c0d0d6d1ff4382491`** |
| `body`（light）块里的 `--dsw-*` | 228 | **231** |
| 全文 `--dsw-*` 声明总数 | 237 | **240** |
| 删除的 token | — | **0 条** |
| `node scripts/parse-dsh-tokens.cjs` 解析结果 | static 77 / alias 101 / specific 11 / other 1 | **static 82 / alias 135 / specific 13 / other 1** |

新增的 3 个 alias（light 与 dark 各声明一次，值按方案不同）：

```css
--dsw-alias-bg-presentation-stage: var(--dsw-static-neutral-1000);
--dsw-alias-appearance-selected-fill: var(--dsw-alias-button-ghost-active-fill);
--dsw-alias-appearance-selected-border: var(--dsw-static-neutral-bluish-700);   /* light */
                                          var(--dsw-static-neutral-bluish-500);  /* dark  */
```

新增的 5 个 static 步：`--dsw-static-neutral-bluish-55 / -90 / -310`、`--dsw-static-violet-400 / -600`。

#### 3.1.1 现状：`palettes.ts` 缺 42 条

`src/client/palettes.ts` 是 **190 个键**、锚在 `UPSTREAM_PIN: 639ed01…`（`dsh-v0.2.0-rc.2`）生成的；
对着 0.3.0 的 231 条 `body` 块 token 逐条比，**缺 42 条**：`3` 条是 0.3.0 新增，`39` 条**在 0.2.2 就已经存在**
（已核：这 39 条全部能在 `0.2.2-rc.5` 的 token 集里找到，见 `.cache/dsh-030/classify-missing.mjs` 输出）。
⇒ **不是 0.3.0 引入的问题，是「生成基线停在 0.2.0-rc.2」的存量债被这次审计翻出来了。**

#### 3.1.2 真实视觉缺口只有两处，**不是 42 处**

这 42 条里多数是 `var()` 引用链，**别名本身没覆盖、但它指向的 static 我们覆盖了** ⇒ 颜色照样落到
Catppuccin 上，**看不出缺口**。递归解析每个缺失别名的定义（`.cache/dsh-030/classify-alias-gap.mjs`）后，
真正漏色的只有：

| 缺口 | 受影响的 token | 上游表面（谁在消费） | 方案 |
|---|---|---|---|
| **violet 族 → 官方紫**（`#a78bfa` / `#7c3aed`） | `chart-tools`、`hovercard-state-done`、`state-done-primary` | **`ContextMeter` 分解面板里「工具」那一段/色块**（点开输入卡那一行的 `34%` 才看得见——**环的弧线本身是 `--dsw-alias-label-tertiary`，不吃 `chart-tools`**，见 `ContextMeter.module.css` 的 `.fill`；`chart-tools` 只挂在 `.colorTools` → `--meter-tint` 上）、`Forge` 审阅页 / `ReviewPage` / `ChangeRequestOverview` 的「已完成」态、`dsh-timeline/src/client/timeline.css`、`slot-inspector` | **四个风味全中** |
| **illustration 族 → 官方蓝灰**（`rgb(245,247,250)` / `rgb(202,210,219)`） | `illustration-background / -surface / -backing / -detail / -inset / -shadow` | `dsh-client-ui-schedule` 的 **TaskManagerPage 空状态插画**（唯一消费者，已 grep 确认） | **仅 Latte**——暗色方案里这族指向 `bluish-850/750/600/700`，我们**已经映射**，所以 Frappé/Macchiato/Mocha 不出问题 |

明确**不算缺口**的两类，避免下次重查：

1. **`--dsw-alias-json-tree-*`（7 条）在上游就是字面 hex**（`#1c00cf` / `#881391` / `#c41a16` …），
   light 与 dark 两套都是写死的，**官方主题自己也不跟随** ⇒ 上游的固定语法色，不是我们该改的对象。
2. 其余 24 条别名（`appearance-selected-*`、`bg-presentation-stage`、`card-fill*`、`card-tile-fill`、
   `hovercard-bg/-label-*`、`chart-messages/-system`、`label-on-color`、`toast-action`、`tooltip-label`、
   `trajectory-accent`、`border-selected`）的 `var()` 链末端**全部落在已映射的 static 上** ⇒ 今天就不漏色。
   **注意 `appearance-selected-fill` 也属此类**——它指向 `button-ghost-active-fill` → `bluish-100`，已映射；
   `appearance-selected-border` 同理指向 `bluish-700`/`-500`。
   ⇒ **外观页选中态今天其实已经是 Catppuccin 色**，所以它不在上表里。重生之后这两条会从「上游定义的
   var 链」变成「我们显式声明的同名 token」，值不变。

> 顺带一条**重生时才该看**的：`--dsw-alias-bg-presentation-stage`（新 token，放映/全屏舞台的衬底）
> 上游两个方案都写 `var(--dsw-static-neutral-1000)` = `rgb(0,0,0)`，而我们的 `neutral-1000` 在 Latte
> 映射到 `text`（`#4c4f69` 中灰蓝）、暗风味 `#232634`。**这不是漏色，是我们梯子必然的落点**，但
> 「衬底被当纯黑用」时会露出灰板。重生后建议真机看一眼放映舞台；觉得不对再按规则 1 走**有记录的偏离**，
> 别默默改。

#### 3.1.3 ⚠️ 不能直接 `gen:palettes`：未知档位会静默落到 `text`

`scripts/generate-palettes.mjs` 的两个回退是**静默的**：

- `bluishPlan[step] ?? 'text'`（`staticTokens()` 里，`neutral-bluish-*` 与 `neutral-*` 两个分支各一处）——
  新的 `55 / 90 / 310` 三个档位**不在** `bluishLightPlan` / `bluishDarkPlan` 里；
- 家族前缀匹配走到底就 `hex = ctp(flavor, 'text')`——**没有 `violet` 分支**，所以 `violet-400 / -600` 也会变 `text`。

试跑（`<workspace>\.cache\dsh-030\dryrun\`，输出与仓库隔离，未覆盖任何文件）证实了后果：

```
Latte      --dsw-static-neutral-bluish-55  = #4c4f69   ← text（近黑墨），原本是 rgb(245,247,250) 的浅底
Frappé     --dsw-static-violet-400         = #c6d0f5   ← text（近白），原本是 #a78bfa 的紫
Macchiato  --dsw-static-violet-400         = #cad3f5   ← text
Mocha      --dsw-static-violet-400         = #cdd6f4   ← text
```

⇒ **直接重生会把「Latte 的插画底色」从浅色变成深墨色，并且让四个风味的紫色全部消失。** 比现状更差。
所以顺序必须是：**先补 mapping 表 → 再重生**。建议按生成器既有惯例（`bluishLightPlan` / `xxxxPlan` +
`mix()`）补：

| 新增档位 | 建议落点 | 依据 |
|---|---|---|
| `bluish-55` | `mantle` | 夹在 `50`（mantle）与 `60`（mantle）之间 |
| `bluish-90` | `surface0` | 夹在 `75`（surface0）与 `100`（surface1）之间，取近端 |
| `bluish-310` | `overlay1` | 夹在 `300`（overlay1）与 `400`（overlay2）之间，取近端 |
| `violet-400` / `-600` | `mauve` | 官方 `#a78bfa`/`#7c3aed` 对应 Catppuccin 官方的紫=`mauve`；`600` 建议 `mix(mauve, 80, crust)` 保住两档对比，纯 `mauve` 也可以但要写进注释 |

补完再跑，`--pin` 用本轮的 tag commit：

```bash
# 1) 重建缓存（.cache/dsh-ref 里现在只有 0.2.0-rc.2 的 css）
gh api "repos/deepseek-ai/deepseek-harness/contents/packages/client/ui-theme/src/styles/design-platform.css?ref=bb6cdc38265d7e445b9ae6e18ff025cc918a9b87" \
  --jq '.content' | base64 -d > .cache/dsh-ref/design-platform-0.3.0-rc.1.css
node scripts/parse-dsh-tokens.cjs .cache/dsh-ref/design-platform-0.3.0-rc.1.css .cache/dsh-ref/dsw-tokens.json
# 2) 改 mapping 表（上表五项）
node scripts/generate-palettes.mjs --pin bb6cdc38265d7e445b9ae6e18ff025cc918a9b87
```

> 注：`generate-palettes.mjs` 里的 `REF` 是 `join(__dirname,'..','..','.cache','dsh-ref')`，
> 从 `scripts/` 往上两级 = **`<workspace>\.cache\dsh-ref`**（不是仓库内的 `.cache`）。
> `catppuccin-palette.json` 与 `ctp-palette.mjs` 还在，**只需补 design-platform.css 与 dsw-tokens.json**。
>
> 重生后差异面：**190 → 231 条 token/风味**（净 +41，另删掉 1 条死键，见 §7.2）；
> 试跑产出的 `palettes.ts` 是 **65,294 B**（现 54,277 B），diff 为 **169 行新增 / 5 行删除**。
> 这会让 §3.1.2 的两处缺口一起补上，同时把 24 条「本来就不漏色」的别名也钉成我们自己的值
> （行为上等价，但 `--dsw-alias-*` 从「上游定义 var 链」变成「我们显式声明」，改名风险更低）。

### 3.2 P1 ｜ React 19：`peerDependencies` 与 `@types` 已过期

上游自 `0.2.3-alpha.2` 起把前端换成 **React 19**（`docs/upgrade-guide/v0.2.3-alpha.2/react-19-client-runtime/`
写着 *"DSH no longer supports React 18"*；`@deepseek-ai/dsh-client-ui-react@0.3.0-rc.1` 的 `dsh.client` 是
`{ platform: 'web', immediately: true }`，**React / ReactDOM / TanStack Virtual 由它自己的 bundle 提供**
（`packages/client/web/src/platform.ts` 的注释原文））。本仓库现状：

- `peerDependencies: { react: "^18.2.0" }`
- `devDependencies`: `react ^18.2.0`、`react-dom ^18.3.1`、`@types/react ~18.3.1`、`@types/react-dom ^18.3.7`

三项影响：
1. **运行时不冲突**——我们的 bundle 只 `require('react')` / `require('react/jsx-runtime')`
   （`lib/client.js` 里全部 3 个 `require` 就是 `react`、`react/jsx-runtime`、
   `@deepseek-ai/dsh-client-ui-primitives`），走模块表拿到的是宿主的 React 19。已验证。
2. **但不该再声明 18**：装进 profile 时 pnpm 会对 peer 范围报警/冲突；声明本身就是错的。
   建议 `peerDependencies.react: "^18 || ^19"`（或直接 `^19`，因为 19 是唯一实际会跑到的）。
3. **类型面要跟**：`@types/react` 18 → 19。React 19 删了全局 `JSX` 命名空间、`useRef` 必须传初值、
   `FC` 返回值放宽到 `ReactNode | Promise<ReactNode>`。我们的组件只用 hooks + JSX，逐项扫过没有命中，
   **但 typecheck 必须重跑**（`pnpm typecheck && pnpm typecheck:tests`）。
   `@testing-library/react@14` 只认 React 18——测试跑在 devDeps 的 18 上，**不受影响，可以不动**。

> 补偿信息：`engines.dsh` **不**参与 peer 判定。`dsh-app-boot/src/plugin-compatibility.ts` 的
> `unmetRequirements()` 写明「有 `engines.dsh` 就只看它、`peerDependencies` 完全忽略」，且
> `satisfies()` 带 `{ includePrerelease: true }` ⇒ 我们的 `engines.dsh: ">=0.1.7-rc.1"` 对
> `0.3.0-rc.1` 判定**通过**（不会被插件管理器拦）。所以 React peer 只是打包卫生问题，不是加载闸门。

### 3.3 P1 ｜ list 槽新增 `[data-slot-item]` 包装 ⇒ `glass-seams.ts` 的 `> *` 臂已失效

上游把 **list 槽每个中选条目**包进一个 `display: contents` 的锚点元素：

```tsx
// 0.3.0-rc.1  dsh-client-ui-renderer/src/client/scoped-slots.tsx:1560
<Anchor data-plugin={item.entry.module ?? ''} data-slot-item="" style={ANCHOR_STYLE}>
  {guarded(item.entry)}
</Anchor>
// 0.2.2-rc.5  同一函数（:1506）直接 `? guarded(item.entry, …)`，`data-slot-item` 全库 0 命中
```

`ANCHOR_STYLE = { display: 'contents' }`（`:1395`）——**没有布局盒，但 DOM 节点在**，所以
`A > B` 这类子代选择器**看得见它**（上游 `docs/subsystems/slots.md:126` 原话：
*"They create no layout boxes, but child and sibling selectors still see them."*）。

命中的是我们唯一一处按位置猜座位的规则：

```ts
// src/client/glass/glass-seams.ts:58
{ attribute: 'data-dsh-glass-stats',
  selector: '[data-slot="conversation.composer.dock"] > *, [data-slot="conversation.composer.dock"] [class*="root"]' },
```

`conversation.composer.dock` 是 list 槽（`dsh-client-ui-chat/src/client/apply.ts:361-366` 注册
`id: 'activity', order: 0` / `id: 'usage', order: 1`）⇒ 现在 `> *` 命中的是那个 `display:contents`
锚点，不再是 `StatsPills` 自己的根。**症状今天被第二臂（`[class*="root"]`）盖住**，所以不是「坏了」，
是「文档里那条位置兜底是死代码」——`glass-seams.ts` 该处注释自己写着「both parts resolve to the same
element today」，那个前提在 0.3.0 上不成立了。

改法：`> [data-slot-item] > *`，或者干脆只留 `[class*="root"]` 一臂并在注释里写明原因（推荐后者，
少一个随宿主 DOM 漂移的断言；两者都要跑 `tests/glass-seams.spec.ts`）。

### 3.4 P2 ｜ `ctx.emit()` 改成「跑完全部监听器，再聚合抛 `AggregateError`」

`@deepseek-ai/cordis` 4.1.0 → **4.2.0**：旧实现第一个 listener 抛错就中断；新实现跑完全部、
再抛 `AggregateError('one or more listeners of event "<name>" failed')`
（`cordis/src/events.ts:243-256`，聚合器在 `:15-19`；同名 guide：
`docs/upgrade-guide/v0.2.3-alpha.3/cordis-emit-error-isolation/`）。

对我们的含义：`theme/change` 是 emit 事件，而我们在 `apply()` 同步路径上**直接调**
`theme.setTheme(...)`（多处）并注册了多个 `theme/change` 监听器（`src/client/index.ts`、
`src/client/glass/glass-layer.ts`）。**只要自己或别人的监听器抛错，异常现在会以 `AggregateError`
的形式从 `setTheme()` 冒出来**，而 `ctx.effect` 同步 rethrow ⇒ 仍是 issue #23 那条「entry FAILED」路径。

- 不需要改 API（签名没变），要做的是**审一遍我们自己的 `theme/change` 监听器**：现在它们只为
  「注册容错」包了 `tolerantRegistration`，没有为「监听器自身抛错」设围栏。建议在监听器体内加
  try/catch + `console.warn`，理由与 `tolerantRegistration` 一致：没有任何一次刷新值得拖垮整套插件。
- **客户端 boot 的爆炸半径小了**（只核到 web 侧，Host 侧救援路径没查）：`packages/client/web/src/boot-client.ts`
  的 `requiredClientEntryNames` 只列 8 个上游必需条目，非必需条目失败只打一条
  `web boot: warning: N entries did not activate`，**不再中止整个 client boot**。我们不在必需名单里
  ⇒ 但仍然**不要**因此放松 `tolerantRegistration`：那是 Host 侧 `apply()` 的事，与这段无关。

## 4. 已变、但核对后**不用改**（每条都在这里留判据，别再重查）

### 4.1 样式安装契约换代（上次审计的 P2，现在正式生效了）

| 判据 | `0.2.2-rc.5` | `0.3.0-rc.1` |
|---|---|---|
| 客户端产物里 `data-plugin-css` | **200** | **0** |
| `dataset.pluginCss` | 199 | **0** |
| `stylesheets`（`meta().stylesheets`） | 37 | **140** |
| loader 的 `claimStyles` / `untaggedStyles` / `removeOwnedStyles` | 有 | **全删（0 命中）** |
| 安装者 | loader 认领无标记 `<style>` | `dsh-client-ui-renderer/src/client/styles/document-styles.ts` 的 `DocumentStyles` |

**为什么我们不用改**（三条，都能复核）：

1. `DocumentStyles.refresh()` 只删除 `this.records` 里**自己创建的**元素（`document-styles.ts:157-190`），
   而它从不 `querySelector` DOM ⇒ **没有任何清理器会扫掉我们 `tag.dataset.plugin` 建的标签**。
2. 样式安装器对无 `meta` 的注册放行（`DocumentStyles.stylesOf()` 在 `record.meta === undefined` 时
   直接返回空表，不报错也不警告）；loader 侧也已不再认领无标记的 `<style>`。
3. 我们整套主题色**不走样式表**：见 §4.3。

**将来要不要跟**：跟上的好处是样式由宿主按依赖序安装、卸载自动回收；代价是改构建产物
（要把 `*.module.css` 的文本改成 `meta().stylesheets` 的形状）。**本轮不动**——我们连卸载回收都没做，
与 rc.5 行为一致，没有新增缺陷。

### 4.2 宿主 CSS 从 shell 搬进了各插件包（这是本轮最大的「看不见的」变化）

`@deepseek-ai/dsh-web-frontend/dist/assets/` 里的 CSS：

| | `0.2.2-rc.5` | `0.3.0-rc.1` |
|---|---|---|
| shell CSS | `index-CSAdOBx6.css` **92,252 B** + `vendor-DV2921Zo.css` **27,312 B** | `index-B-Ft6Qw2.css` **4,242 B**（单文件） |

原因就是 §4.1：`base.css` / `design-platform.css` / `shiki.css` / `corner-shape.css` / `focus.css` /
`onboarding.css` / `scrollbar.css` / `gradient-shadow-text.css` 全部挪进
`dsh-client-ui-theme/src/styles/`，由 `DocumentStyles` 在挂载时按
`data-plugin="@deepseek-ai/dsh-client-ui-theme" data-path="src/styles/design-platform.css"` 安装。

**对级联顺序有没有影响？没有。** 因为宿主把 token 写成 **`body` 行内样式**：
`dsh-client-ui-layout/src/client/theme-presenter.ts:97-102` 先 `removeProperty` 上一轮 token、再
`body.style.setProperty(name, value)` 逐条写入 `snapshot.active.tokens`。行内 > 任何样式表 ⇒
我们注册的风味 token 无论样式表插入顺序如何都赢。**这条之前是靠「我们后注入」隐含保证的，现在是宿主显式保证的**，
比 0.2.2 更稳。

### 4.3 主题钩子没变（这是「全局 Hook 变化」那条 release note 的落点）

release note 写「开发者需更新依赖旧插槽 DOM 层级的选择器，并适配全局 Hook 的变化」。逐条核过：
**主题相关的全局钩子一个都没改。**

| 钩子 | 写入点（0.3.0-rc.1） | 状态 |
|---|---|---|
| `html[data-ds-theme-source]` = `light`/`dark`/`system` | `layout/src/client/theme-presenter.ts:84`；预启动 `ui-theme/src/boot-theme.ts:41` | **不变**（0.2.2 同形） |
| `body[data-ds-dark-theme]` | 同上 `:87` / `:42` | **不变** |
| `html.style.color-scheme` | `:83` | **不变** |
| `html[data-platform]`、`html[data-windows-titlebar]` | 桌面壳写入，各包只读 | **不变** |

「全局 Hook 的变化」实际指的是**插槽层**：`data-slot` 现在额外携带 `data-plugin="<供给包名>"`，
并新增 `data-slot-item` / `data-slot-children` / `data-slot-factory` / `data-slot-factory-children`
四个变体（`data-slot` 相关命中 43 → **217**）。我们的 CSS 只有一条 `[data-slot]` 规则
（`glass.module.css:1927`，是**后代**选择器取 `label-secondary`），不受影响。

### 4.4 `--dsh-*` 宿主变量：51 → 89 条声明，删除的 3 条我们都没用

我们 CSS 读了 8 个 `--dsh-*`，逐个确认仍在（`--dsh-chat-user-width` / `--dsh-conversation-column-width`
在 `dsh-client-ui-conversation` 的 `ConversationWidthControls.tsx` 里 `setProperty`，
`--dsh-windows-titlebar-height` 在 `dsh-client-ui-layout` / `dockkit` / `sidebar` / `app-cast` 里都有）。

被删的 3 条：`--dsh-compaction-header-height`、`--dsh-table-lead`、`--dsh-table-spare`——**我们零引用**。

新增的 41 条里有几条值得记：`--dsh-menu-*` 一整族（CSS anchor 定位的菜单几何）、
`--dsh-dockkit-float-{x,y,width,height,top}`、`--dsh-composer-height`、`--dsh-dockkit-strip-fade*`、
`--dsh-sidebar-right-panel-width`、`--dsh-hairline-width`（见 §5.2）。**目前不是缺口，是可选采纳。**

### 4.5 `engines.dsh` 判定通过（见 §3.2 的补偿信息）

`satisfies()` 带 `includePrerelease: true`（`plugin-compatibility.ts:51-53`）⇒
`">=0.1.7-rc.1"` 对 `0.3.0-rc.1` 为真。**不需要动 `engines`，也不需要动 `dsh.compatibility`**
（后者是商城专有字段，2026-12-09 已定商城不做目标）。

### 4.6 其余逐项「不变」清单

| 契约 | 结论 | 判据 |
|---|---|---|
| `client.inject` 声明的 6 个包 | 全部仍在 | `dsh-client-ui-renderer` / `-locale` / `-theme` / `-settings` / `dsh-client-connection` / `dsh-api-remotes` 在 `inst030/node_modules/@deepseek-ai/` 下都有 |
| `theme` 服务 | `getTheme` / `setTheme` / `register` / `overrideTokens` **签名与实现不变**；**没有取代 `overrideTokens` 的新 API** | `ui-theme/src/client/index.ts` 与 0.2.2 只差 3 处（import specifier、新的 `GlobalStandardProps`、`provideRoot`）；类型 `ThemeDefinition` / `ThemeSnapshot` / `ThemeTokenOverrides` 逐字节相同 |
| `theme/change` | 事件名与 payload 不变 | `declare module '@deepseek-ai/cordis'` 块相同 |
| `locale` | `register(ns,dict)` / `register(ns,lang,dict)` / `addLanguage` / `getLocale().active` / `subscribe` / `bind` 全部不变 | `dsh-client-locale/src/client/index.ts` 630 行，两版只差 import 说明符 |
| `configForms` | `get()` / `whileServed()` / `volatile` 不变（我们靠 `configForms` 绑定设置真源的整条链没动） | `dsh-client-ui-settings/src/client/config-form.ts` 与 `config-form-types.ts` **逐字节相同** |
| `SettingsPathOpView` | 不变 | `dsh-settings/src/types.ts` 相同 |
| `settings.section` 槽 | 仍在，props 仍是 `{ close }` | `ui-settings/src/client/contract/slots.ts` |
| `cordis` | `ctx.effect` / `ctx.provide` / `ctx.inject` 签名不变；`ctx.root` 已移除但我们零引用 | `cordis/src/fiber.ts` / `reflect.ts` / `registry.ts`；`grep ctx.root src/` = 0 |
| `package.json.dsh` 契约 | `DshManifest` / `DshClientManifest` / `DshBundleManifest` **逐字节相同** | `dsh-package-manifest/lib/types/types.d.ts` md5 两版**同为 `b2a0dbc840d5af1ba3d91fb0500a8215`** |
| `cordis.patch.yml` 的 `insert` | 语义不变 | 我们只 insert、不带 id、不覆盖宿主条目 |

## 5. 可选采纳（都**不建议**本轮做，列出来防止下次重新发现）

### 5.1 `props.useTheme`（`theme-standard-prop`，0.2.3-alpha.2 起）

`ui-theme` 现在 `ctx.slots.provideRoot({ hooks: { theme: { getSnapshot, subscribe } } })`，把
`useTheme(selector, isEqual?)` 作为 `GlobalStandardProps` 成员发给**每一个** Slot 作用域。
我们现在没有自建 `hooks.theme`，是按 `ctx.theme` 直接读的 ⇒ **不需要迁移**。真要写新的 slot 组件时用它更省事。

### 5.2 `--dsh-hairline-width`

`ui-theme/src/client/styles.ts` 的 `installThemeStyles()` 按 DPR 在 `html` 上写
`--dsh-hairline-width: max(1, floor(0.5·dpr)) / dpr`（DPR 1.5 ⇒ `0.3333px`）。
我们的发线现在写死 `0.5px` / `1px`（`--dsh-glass-edge`、`--dsh-glass-rim` 等）。
**不是缺陷**，但 DPR 1.5 上跟宿主自己的发线粗细会略有出入，属于观感细节。

### 5.3 新的设置槽位

`settings.section.view`（一个页面同时渲染在设置与插件页）、`settings.general.group` +
`group.{display,interaction,notifications,data,updates}.item`（带标题分组）、`settings.notice`
（启动行上方通栏）。另外 `settings.general.item` 被标为 **"legacy additive, 仍受支持"** ——
我们的两个行（风味行 / 玻璃行）都渲染在自己的 `settings.section` 里，不受影响。

### 5.4 `[data-plugin]` 精确座位（issue #46 的正解候选）

list 槽的每个条目锚点、以及每个 slot outlet 现在都带 `data-plugin="<供给包名>"`。
issue #46 那套「子串族 + 同族根守卫」是在**没有**这个钩子时的解法；将来若要重做浮层材质，
`[data-plugin='<包名>']` 比 `[class*='popover']` 精确得多。**本轮不动**（改选择器等于重做 #46 的验收面）。

### 5.5 0.3.0 新增的界面里，皮肤要不要覆盖

| 包 | 根钩子 | 要不要管 |
|---|---|---|
| `dsh-client-ui-connectors` | `[data-connector-page="<id>"]`、`[data-connector]`、`[data-custom-server]` | 新页面，**目前没被我们任何规则命中**（不会坏，只是不吃玻璃） |
| `dsh-client-ui-session-panel` | `[data-session-panel="docked\|overlay"]`、`[data-session-panel-section="<id>"]`、`[data-session-panel-row]` | 同上 |
| `dsh-timeline`（注意包名没有 `client-ui`） | `div.dsh-timeline` + **普通全局 `timeline-*` 类名**（不是 CSS module） | 最容易接的一个 |
| `dsh-client-ui-exec-host` | `[data-exec-host]`、session-panel 行变体 | 同上 |
| `dsh-client-ui-session-status` | **完全没有 DOM**（5 个 `.ts`，无 `.tsx`/`.css`） | 无需 |
| `dsh-client-ui-plugin-market` / `-settings-shell` | 与 0.2.2 同钩子 | 已覆盖 |

### 5.6 外观页的主题方块外观变了（不是缺口，但会「看起来不一样」）

`ui-theme/src/client/AppearanceRow.module.css`：`.themeCube` 从 `background: transparent` +
`border: .5px solid var(--dsw-alias-border-l4)` 改成 **`background: var(--dsw-alias-bg-module-platform)`** +
`border: .5px solid transparent`；选中态改由 §3.1 那两个新 token 承担；响应式从
`:global(html:not([data-windows-titlebar])…)` media query 换成 `@container appearance (max-width:359px)`。
⇒ **风味方块从「描边空心」变成「有底色实心」**。我们的风味选择（`CatppuccinRow`）是自绘的，不受影响，
但插件在官方外观页也会出现四个方块，视觉上会与 0.2.2 不同。建议真机截图时留意。

## 6. 不要做

1. **不要给我们的 Loader 条目开 `__unstable_enable_client_isolation: style`。**
   它把整张表包成 `@scope ([data-plugin="<包名>"]) to ([data-plugin]:not(...))`
   （`ui-renderer/src/client/styles/style-scope.ts:44-45`，且要求浏览器有 `CSSScopeRule`、禁 `@import`）。
   `@scope` 里 `html` / `body` / `:root` 只能作为**作用域根的后代**匹配 ⇒ **我们整套
   `[data-dsh-glass] body …` 会全部变死代码**。打开隔离得不偿失。
   （反向不受影响：别人开隔离，我们的未隔离样式表**照样能命中他们**——上游 README 原话
   *"an unscoped theme can still reach the plugin"* ⇒ 我们不需要为了兼容别人的隔离做任何事。）
2. **不要跟着 release note 去改 `data-ds-dark-theme` / `data-ds-theme-source`。** §4.3 已核过，没改名。
3. **不要为了「顺手补全」把 §3.1.2 里那 24 条「已经不漏色」的别名逐条手写进 `palettes.ts`**——
   它们属于生成物，手写会被下次 `gen:palettes` 覆盖（规则 2）。

## 7. 工程债（本轮顺带发现，与 0.3.0 无关）

### 7.1 `web-platform.ts` 镜像停在 0.1.7 形状，自 0.2.2 起就漂了

上游 `packages/client/web/src/platform.ts` 的 `PLATFORM_MODULES`：

| tag | 条目 |
|---|---|
| `dsh-v0.1.7-rc.1` | 9 条 |
| `dsh-v0.2.2-rc.5` / `v0.2.3-alpha.2` / `v0.3.0-alpha.1` / **`v0.3.0-rc.1`** | **11 条**（多出 `zod`、`@tanstack/react-virtual`） |

我们 `web-platform.ts` 是 **9 条**（缺 `zod` 与 `@tanstack/react-virtual`）。
⚠️ **上一份审计（`issue-0.2.2-rc.5-0.2.3-alpha.2-…md` §3）写的「我们的镜像 11 项完全一致」是错的**——
11 项是上游的数，文件本身只有 9 项；那份表把上游的清单当成了对照结论。
今天不出事（客户端只 `require` 三个基线模块，`tsdown.client.ts` 的纯度闸只拒「不在表里的值导入」），
但**将来如果有人 import `zod`，闸门会误报「不是平台模块」**。修法就是补两行 + 更新 `PLATFORM_MODULES` 注释。

### 7.2 `palettes.ts` 有一条死键

`--dsw-specific-sidebar-nav-item-hover` 在 `0.2.2-rc.5` 与 `0.3.0-rc.1` 里**都不存在**
（全库 0 命中）；它是从 0.2.0-rc.2 那个基线带下来的。重生时会被自然删掉，**不用单独处理**，
但值得在 CHANGELOG 里提一句「删掉一条死 token」。

### 7.3 Node 门槛

`@deepseek-ai/dsh@0.3.0-rc.1` 的 `engines.node` = **`^24.22.3 || >=26.13.1`**，本机是 `v24.12.0`（`EBADENGINE`
已在 `npm install` 时打印）。我们自己的 `engines.node` 是 `>=20`，**不是给 DSH 用的，别改**。
但：本机装 0.3.0 会报警；`.github/workflows/ci.yml` 用的是 `node-version: 24`（浮动），
若哪天 e2e 要钉 0.3.0 就需要 `24.22.3+`。

## 8. 仍未做（本轮**没**做的事，别当已验证）

1. **没有任何真机验证。** 0.3.0-rc.1 没装过、没起过。窗口是官方 Electron 壳，运行时烧在 asar 里换不了版本
   ⇒ 要验得走社区壳的版本库（先例：rc.5 审计 §7 的做法）。
2. **§3.1.3 的 mapping 补法与 §3.1 的重生只是方案 + 隔离环境下的试跑**，没落到 `palettes.ts`。
3. **§3.2 React 19 没重跑 typecheck**（`@types/react` 还是 18）。
4. **§3.3 的 `> *` 修复没做**，`tests/glass-seams.spec.ts` 没跑。
5. **§5.5 的六个新面板没做视觉评估**，只知道「今天不吃玻璃、也不会坏」。
6. 四风味 × 玻璃 × compat 全矩阵、mica、桌面壳均未验。

## 9. 建议动作顺序

1. **先 §3.1.3 补 mapping**（violet → `mauve`；bluish 55/90/310 → mantle/surface0/overlay1），
   再重建缓存 + `gen:palettes --pin bb6cdc3…`，用 `palettes.spec.ts` 锁住两处缺口
   （新增断言：violet 族四风味都等于 `mauve` 或其派生；Latte 的 `bluish-55` 不得是 `text`）。
2. **§3.3 改一行选择器** + `tests/glass-seams.spec.ts` 加一条「list 槽子代必须穿过 `[data-slot-item]`」。
3. **§3.2 抬 peer/types 到 19**，跑 `pnpm typecheck && pnpm typecheck:tests && pnpm build && pnpm test`。
4. **§3.4 给 `theme/change` 监听器加围栏**（与 `tolerantRegistration` 同一动机）。
5. **真机**：社区壳装 0.3.0-rc.1 起 `dsh web`，按 rc.5 审计 §7.1 的十项判据复验，另加两条新判据：
   - 外观页四风味方块之间切换，选中方块底色是否仍是 Catppuccin（§3.1.2 / §5.6）；
   - composer dock 的字（`--dsh-glass-stats` 座位）是否仍被标到（§3.3 的落点）。
6. 全部绿了再谈版本号（按 2026-11-04 的规则，下一个是 `0.7.6` 转正或 `0.7.7`，**走到 `0.7.9` 之前先问维护者**）。

## 10. 实施记录（2026-12-13，同日）

### 10.1 做了什么

| 项 | 落点 | 判据 |
|---|---|---|
| §3.1 token 覆盖 | `scripts/generate-palettes.mjs` 补 `bluish-55/90/310` 与 `violet-400/600`；缓存换成 `design-platform-0.3.0-rc.1.css` + 重解析的 `dsw-tokens.json`（82/135/13/1，与 dryrun 逐字节一致）；`node scripts/generate-palettes.mjs --pin bb6cdc38…` | `palettes.ts` 190 → **231** 条/风味（diff 169+/5−，与 §3.1 的预测一致）；`tests/palettes.spec.ts` 新增 5 条 |
| §3.3 list 槽锚点 | `src/client/glass/glass-seams.ts` 的 stats 座位加 `> [data-slot-item] > *` 臂 | `tests/glass-seams.spec.ts` +1；e2e 真 Chromium +1 |
| §3.2 React 19 | `peerDependencies.react: ^18 \|\| ^19`；devDeps `react/react-dom/@types` → 19、`@testing-library/react` → 16 | typecheck / typecheck:tests / build / 496 测试全绿 |
| §3.4 emit 聚合 | 新增 `src/client/listener-guard.ts`，包住风味恢复 + 玻璃层两处 `theme/change` | `tests/listener-guard.spec.ts` 4 条 + `reentrancy` 1 条 + `glass-layer` 1 条，三处变异各自变红 |
| §7.1 平台表镜像 | `web-platform.ts` 补 `zod` / `@tanstack/react-virtual`（9 → 11） | `tests/client-platform.spec.ts` +1 |
| §7.2 死键 | 重生自然删除 `--dsw-specific-sidebar-nav-item-hover` | 已写入 CHANGELOG |

`design-platform.css` 与 token 解析结果都取自本机 `.cache/dsh-030/`（审计当天的取证现场），
**没有重新抓上游**，所以 §3.1.2 那张「42 条缺口」表在这轮里没有被改动过。

### 10.2 三处与本文方案不同（都是实施时才发现的方向问题）

1. **`violet-600` 的混色方向反了**。§3.1.3 建议 `mix(mauve, 80, crust)`，但 Latte 的
   `crust` 是**最浅**的表面（`#dce0e8`），朝它混只会把紫色洗淡——那个方向对暗风味才成立。
   实现改成按方案分向：Latte 朝 `text`（墨端）、暗风味朝 `crust`，两档对比不变
   （实测 `#7c3dd4`，页面对比度 5.34:1 / 菜单面 4.97:1）。
2. **生成器的两处静默回退改成硬报错**（`ladderStep()` + 未知 static 家族）。
   §3.1.3 的教训是「静默回退比现状更差」，那只修数据不改机制的话，下一档上游新增还会再演一次。
   代价：将来上游加档位时 `gen:palettes` 会失败——这是想要的结果，不是回归。
3. **§3.2 没有停在「只改 peer 范围」**，而是把 devDeps 一起抬到 React 19（+ testing-library 16），
   并把 `@deepseek-ai/cordis` 抬到 `~4.2.0`。理由：只有让测试跑在**真实的** cordis 4.2 聚合
   emit 上，§3.4 那条断言才是在验「AggregateError 不会逃出去」，而不是在验一个替身。
   实测去掉守卫抛出的正是
   `AggregateError: one or more listeners of event "theme/change" failed`。

### 10.3 真机验证做到了哪一步

**没有在桌面壳里验**，而是按 §9.5 的原方案在 **0.3.0-rc.1 的 `dsh web`** 上跑
`scripts/e2e-boot-check.cjs`（临时 `DSH_HOME` + `link:` 本仓库 + 真 Chromium）：

- `DSH_BIN=<workspace>\.cache\dsh-030\inst030\node_modules\@deepseek-ai\dsh\lib\bin.js`
- 结果 **28/28 通过**，含本轮新加的三条：Mocha 下 `--dsw-alias-chart-tools` = `rgb(203, 166, 247)`；
  Latte 下 `--dsw-alias-illustration-background` = `rgb(230, 233, 239)`；
  合成的 `[data-slot="conversation.composer.dock"] > [data-slot-item] > row` 里 row 被标注、
  锚点不被标注。

**桌面壳（2026-12-13 同日补验，非本轮 e2e 的一部分）**：把仓库 `link:` 进
`~/.dsh/profiles/desktop`（宿主自带的 pnpm 11.28.5 装的——仓库里的 pnpm 10 会判 layout 不匹配
并要求清空 `node_modules`）并重启后，`cordis_inspect` 的
`client / Theme / listTokens` 在**活组合**里报出 **231 个 `--dsw-*`**（与 `palettes.ts` 的个数
逐个对上）、8 条 0.3.0 新增 token 全在、而 0.7.5 里那条死键
`--dsw-specific-sidebar-nav-item-hover` **缺席** ⇒ 桌面壳跑的确实是本仓库的 `0.7.6-beta.3`，
不是 npm 的 `0.7.5`。风味仍是 `catppuccin-mocha`（profile patch 的 `config.flavor`），
所以 `--dsw-alias-chart-tools` 的落点应是 `#cba6f7`。
⚠️ **这条证据证明的是「加载了哪一份 token 表」，不是「画出来是什么颜色」**——颜色值仍是
单测 + 0.3.0 真页 e2e 的口径；像素级观感（含 mica）没做。

> **顺手纠正本文 §3.1.2 的一处措辞（同日，截图像素取证）**：`ContextMeter` 那个圆环的弧线是
> `--dsw-alias-label-tertiary`（`ContextMeter.module.css` 的 `.fill`），**不吃 `chart-tools`**；
> `chart-tools` 只挂在分解面板的 `.colorTools` → `--meter-tint` 上。实测桌面壳里环的像素是
> `#8a8fa7` 一带（Mocha `label-tertiary` 与地面混合后的值），不是 mauve。所以「修好了」在界面上
> 的入口是**点开那个百分比**，不是看环。

⚠️ **仍然没验的**：桌面壳的像素级观感与 mica、四风味 × 玻璃 × compat 全矩阵、
§5.5 那六个新面板的观感、§5.6 外观页方块的实心化。这些仍是 §8 的口径。

> 附注：本机 desktop 版**确实**已经是 `0.3.0-rc.1`（`cordis.inspect` 的
> `Runtime.getVersion` = `0.3.0-rc.1`），但桌面壳装的是 npm 上的 `@nonamelego/dsh-catppuccin@^0.7.5`，
> 不是本仓库的 `link:`——所以在那上面采样到的是**旧 palette**，不能当本轮的验收证据。
