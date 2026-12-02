# issue #45 — 浅色方案下输入卡"只剩两条横线"（A 方案：给浅色玻璃面一个诚实的底色）

报告：<https://github.com/NoNameLeGo/dsh-catppuccin-theme/issues/45>（`Hran0w0`，2026-11-30）
环境：插件 `0.7.6-beta.0` + 官方桌面壳 `0.2.2-rc.5`（Windows 11）、玻璃开、**mica**（默认）
本轮复现：临时 `DSH_HOME` + 宿主 `0.2.2-rc.5`（npm 直装，`D:/AI-Temp/DSH/runtime022`）+ 本仓库 `link:`，
web 壳 + Chromium 1440×900（真样式表、真 React DOM），Latte / Mocha 各跑一遍。
修复版本：**`0.7.6-beta.1`**（2026-12-02 预发布；`[Unreleased]` 条目沿用，转正 `0.7.6` 时落版本节）。

## 症状

> 打开一个会话后，输入框上下方出现两条横向细线/浅带，空白主页（hero 状态）下没有。

复现成立，且**只在浅色方案下明显**：Latte + mica + 默认霜化 20，输入卡（`[data-composer-card]`）
实测只剩一圈"细线 + 下方一道暗带"；同一套规则在 Mocha 下读起来是正常的卡片。

| 采样点（1440×900，Latte，玻璃开，frost 20） | 实测 | 与地面差 |
|---|---|---|
| 卡上方地面 | `rgb(233,235,239)` | — |
| 卡内填充 | `rgb(235,236,240)` | **ΔRGB ≤ 2** |
| 卡顶 1px 边框 | `rgb(186,188,199)` | **Δ≈47** |
| 卡下方 10px | `rgb(219,221,225)` | **Δ≈17**（暗带） |
| 对照：stock 卡顶 0.5px 描边 | `rgb(221,223,227)` | Δ≈18 |

## 根因：浅色方案的填充是**恒等变换**

`--dsh-glass-card` = `bg-layer-1 × 52% × frost/50`，默认霜化 20 ⇒ α 只有 **20.8%**；而
`src/client/palettes.ts` 的浅色块里 **`--dsw-alias-bg-base` 与 `--dsw-alias-bg-layer-1` 是同一个
token**（都指向 `--dsw-static-neutral-bluish-00`）⇒ 填充叠在地面上**等于没有填充**：
颜色相同，只改 α 永远是同一个色。

于是卡片上能看见的只剩两样东西：`border: 1px solid var(--dsh-glass-rim-strong)`（30% label-primary，
Δ47）与 `--dsh-glass-input-shadow`（`0 1px 2px` 65% + `0 8px 24px` 80% 的 bg-mask-2，
在卡下方压出一道 Δ17 的 774×34px 暗带）。窗口越宽、卡越扁，左右两条边的圆弧越不显眼 ——
**看上去就正好是上下两条横线**。

这也解释了为什么 hero 状态"没有"：hero 的卡是居中的一块，读者把它当卡片读；而霜化、亮度这些旋钮
在浅色下**救不了它**（旋钮只动 α，不动颜色）。

## 核对报告人的两条推断

1. **dock 横带 + 卡边框**：dock 的 `::before` 确实在画（computed：填充 `color(srgb .890 .898 .913 / .74)`、
   高 38 / 上 -8 / 下 -4 / 左右 -16、mask 18px 淡入、`blur(5px)`），但它在**卡的下方**、且叠在卡的阴影里，
   只贡献"下方那条浅带"的一部分；"上方那条线"来自卡自己的 `border`，与 dock 无关。
2. **"关闭聊天框后玻璃整体消失"是盖章选择器不命中**：不成立。`data-dsh-glass` 挂在 `<html>`、
   地面画在 `body`，侧栏卡片与输入卡的规则都**不依赖 `[data-phase]`**；关掉会话回到 hero 后属性与
   规则全在（同机位截图 `11-hero-after-close.png`，本轮取证目录见文末），
   整层状态跨 `dsh web` 重启也能从持久化文档恢复。更像的解释：浅色 hero 下玻璃与 stock 几乎同色
   （同一个填充病根），主观上就是"玻璃没了"。**桌面壳里是否另有状态通路，本轮未验。**

## 修法（浅色 only）

三处 token，全部只作用于**浅色方案 + 输入卡**（`--dsh-glass-rim-strong` 与 `--dsh-glass-input-shadow`
全库只有输入卡一个消费者，`tests/glass-css.spec.ts` 的 `confines the strong step to the composer card` 钉着）：

| token | 0.7.6 | 现在（浅色） | 深色 |
|---|---|---|---|
| `--dsh-glass-card-tint` | 不存在（直接用 `bg-layer-1`） | `color-mix(bg-layer-1, #ffffff 55%)` | `var(--dsw-alias-bg-layer-1)`（不变） |
| `--dsh-glass-rim-strong` | 30% `label-primary` | **20%** | 30%（不变） |
| `--dsh-glass-input-shadow` | 65% / 80% `bg-mask-2` | **45% / 50%** | 65% / 80%（不变） |

- **白混色**用的是浅色 wash 自己的 `#ffffff`（issue #25 的 `--dsh-glass-wash-tint` 就是这个），
  所以这是一次**材质**调整，不是新色相；`layer-1` 仍是起点。
- **为什么还要动发线与阴影**：A（白混色）单独能抬的上限是可算的 —— α 20.8% 时即使混到纯白，
  合成差也只有 **Δ+5**（实测 +2 → 卡内 `237,238,241`）。Δ47 的发线和 Δ17 的暗带仍是主体，
  所以同时把它们收回到 stock 卡自己的重量级（描边 Δ18-24、阴影 3%）。这是 A 能落地的必要条件，
  不是另一件事。
- **深色为什么不跟**：Mocha/Frappé/Macchiato 的 `bg-layer-1` 比 `bg-base` 高一步（Mocha `#181825` / `#11111b`，
  卡内实测 Δ+6），卡本来就是一块板，30% 发线与 65/80% 阴影是用来框住它的。深色块的三个 token
  全部**重新声明**，所以暗色输出与 0.7.6 逐值一致。

## 验证

- `pnpm typecheck && pnpm typecheck:tests && pnpm build && pnpm test` → **462 passed**（24 files，新增 5 条）。
- 新护栏（`tests/glass-css.spec.ts` 的 `composer card on the LIGHT scheme (issue #45)`）：
  1. 浅色块的 `--dsh-glass-card-tint` 必须从主题 token 起、朝 `#ffffff` 混，且三个 card token 都从它派生
     （并仍带 `var(--dsh-glass-frost`）；
  2. 该 tint **不得**被当 `background` 直接用（它没有 alpha，会把玻璃变成实心板）；
  3. 深色块必须把 tint 钉回 `var(--dsw-alias-bg-layer-1)`；
  4. 浅色 `rim-strong` = 20%，深色 = 30%；
  5. 浅色阴影 45/50，深色 65/80。
  **变异验证**：tint 改回裸 token / 深色 rim 改成 20% / 浅色阴影改回 65% —— 三条各自变红（各 1 条失败）。
- 真机（web 壳 + 0.2.2-rc.5，Latte，mica，frost 20，active 会话）：
  卡内 Δ+2 → **Δ+4~5**，卡顶 1px Δ47 → **Δ31**，卡下 10px Δ17 → **Δ+5 相对基线**（阴影收到 5.5%/6.1%）。
  改前 / 改后同机位截图：`D:/AI-Temp/DSH/issue45/40-var-base.png`、`50-latte-active-crop.png`；
  三变体（基线 / 只做 A / A+收敛）对照：`cmp-variants.png`。
- 深色复验（切到 Mocha 后重读 computed）：`--dsh-glass-card-tint` = `#181825`（裸 layer-1）、
  `rim-strong` = `color-mix(#cdd6f4 30%, transparent)`、卡边框 `srgb(0.804 0.839 0.957 / 0.3)`、
  阴影 `0.13 / 0.16` —— 与 `0.7.6` 逐值相同。
- 启动级 e2e（`scripts/e2e-boot-check.cjs`，真宿主 `0.2.0-rc.2` + 真 Chromium）：**25/25 通过**，
  其中与本单相邻的两条是 `[data-composer-card]::before → blur(5px)`（覆盖内容的面仍保留 blur）
  与 compat 下 `uV2eYG_card → 1px … / 0.24` 的 hairline（compat 走的是自己的 12px 材质，不读这个 token）。

## 二轮实测（全表面 / 霜化全量程 / 三态对照）

同一个页面里注入"0.7.6 的三个旧 token"当基线，再撤掉注入 = 现状，逐面读 computed + 采样像素：

| 面 | 0.7.6 | 现在 | 差 |
|---|---|---|---|
| 输入卡（`--dsh-glass-card`） | `0.937,0.945,0.961 / .208` | `0.972,0.975,0.982 / .208` | 合成 **+2**（像素 235→237） |
| 侧栏板 | 同上 | 同上 | **+2**（239→241） |
| 顶栏卡 | 同上 | 同上 | **+2**（242→244） |
| 菜单表面（`--dsh-glass-card-raised`） | `… / .256` | 同 α、更白 | 合成 **+2~3** |
| 气泡 / tooltip | 不走这个 token | 不变 | **0** |
| 深色（Mocha）**全部** | — | — | **逐值不变**（tint `#181825`、rim 30%、阴影 0.13/0.16） |

霜化全量程（hero，Latte，卡内 vs 地面）：frost **0 → Δ0**（只剩描边）、**20 → Δ+5**、**100 → Δ+12**。
即 tint 在默认霜化下只有 +2~5（α 20.8% 的物理上限），霜化越高越值钱。

三态（stock / 0.7.6 / 现在）对照，同一机位、同一裁剪：

| | stock | 0.7.6 | 现在 |
|---|---|---|---|
| 卡顶 1px 与地面差 | Δ18~24（0.5px 描边） | **Δ42** | **Δ29** |
| 卡内 vs 地面 | Δ0 | Δ+2 | **Δ+4** |
| 卡下 10px 相对同行外侧 | −2 | **−9**（那道灰带） | **−5** |

**决定（2026-12-01，维护者"按建议来"）**：保留 tint 55% / rim 20% / shadow 45-50%。
理由：rim 29 已落在 stock 描边的量级（再降就比 stock 还淡、卡边缘糊掉），阴影带 −5 也贴住 stock 的 −2；
**不加**浅色 alpha 下限——stock 自己也是无板卡，报告人抱怨的是"线"不是"缺板"，加下限会破坏 frost=0 的
"几乎全透"语义。已知代价只有一条：**frost=0 时卡只剩 20% 描边**（0.7.6 是 30%）；若真机觉得 clear
预设太淡，把浅色 rim 提到 24%（Δ≈35）是唯一代价最小的折中。

## 取证资产

本轮临时目录 `D:/AI-Temp/DSH/`（**仓库外**，随时可删）：

- `runtime022/` —— npm 直装的宿主 `0.2.2-rc.5`（`node …/dsh/lib/bin.js` 可起任意 profile）；
- `issue45/home/` —— 临时 `DSH_HOME`（已 link 本仓库，`plugin add` 装过一次就不再需要联网）；
- `issue45/*.cjs` —— 复现/采样脚本（`repro` / `ab-active` / `variant-probe` / `verify-final` / `mocha-check`）；
- `issue45/40-var-*.png`、`cmp-variants.png`、`50-latte-active-crop.png`、`11-hero-after-close.png` —— 截图。


## 遗留

- **桌面壳（mica 原生窗口）未验**：本轮全部在 web 壳上跑；composer 的几何与 CSS 相同，
  但 `data-windows-titlebar` / 原生标题栏取色那条通路没法在这里测。
- **报告人的风味未知**：issue 里没写。若他用的是深色风味，这个修法不会改变他的观感，
  需要他回一句"风味 + 截图"才能定位现象 2。
- 🌡️ 白混色的比例（55%）与 rim 20% 是**按实测挑的**，不是色板值；若维护者觉得 Latte 下卡片偏亮 / 偏淡，
  两个数字都可调，护栏只钉"浅色带 tint、深色钉回"的结构。
