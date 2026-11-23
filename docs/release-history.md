# 发版历史流水（dsh-catppuccin）

> **这是 `AGENTS.md`「下次发版 SOP」里那团「⚠️ 发版版本号」长块引用的完整搬迁版**（2026-11-23 迁出）。
> 搬它的理由很实际：那块流水从 0.5.6 一路堆到 0.7.4 共 30.4 KB，把 `AGENTS.md` 顶到 **115.6 KB**，
> **超出 65,536 字节的注入预算约 5 万字节**——被截断的正好是「下次发版 SOP 步骤 1–4」「故障排查（发版失败）」
> 「其它项目约定」「与报告人协作」「本机测量资产」这些**干活要用**的小节，而流水本身只在回答
> 「这版到底发了没 / 上一版是哪个号 / 当时测试多少条」时才需要翻。
>
> **活文档（当前该跟什么）在 `AGENTS.md`**；这里是存档，按时间倒序。
> 新增记录写在 `AGENTS.md` 的当前基线里，**只有被顶替的旧基线才搬到这里**。

## 版本流水（新 → 旧）

```text
⚠️ **发版版本号**：`latest` = **`0.7.4`**（2026-11-14；tag `v0.7.4` → Publish run `43607571370` success
—— Typecheck / Build / Test / `Verify changelog entry` / `Publish to npm` 全绿，日志
`+ @nonamelego/dsh-catppuccin@0.7.4`；CI `43607571451` success；`dist-tags.latest` 约 2 分钟后翻到 `0.7.4`）
= **issue #40**（插件页 sticky 页头回到地面：座位改用宿主 0.2.2 新露的 `data-plugin-bar` / `data-natural`，
配方取 #29 的 dock —— **地面色**填充 α70% 起 + blur + 底部 12px 渐隐、取 wash 亮端；自动化任务页根部并入
body 地面声明）+ **issue #41**（第三方浮层契约：卡的 `z-index: 8` 是载荷 ⇒ 卡内浮层上限就是卡层，浮层须
`createPortal` 到 body；只落文档 + 4 条护栏，**CSS 零改动**）。
**两条 issue 均已回帖**（#40 `6879301612` / #41 `6879300396`），等报告人复验。
✅ **两条都已收尾（2026-11-18 / 2026-11-21 按 `COMPLETED` 关闭）**：#40 白带由 `0.7.5` 修复并经报告人复验；
#41 的「灰糊」真因已定为 H1（blur 本身，非半径），皮肤侧随 `0.7.5` 发（见 `docs/issue-41-…` §11–§13），
层叠 / 定位那半转 `NoiraBaka/dsh-compact-suite#2`。
⚠️ 仍未做：#40 的 Latte 像素复验（带子上下沿 20px 采样、滚动中途下沿是否还有硬切）与 4 风味 × 光斑 0/200%
同色采样；macOS / Linux 壳未验。
上一版 `latest` = **`0.7.3`**（2026-11-08；tag `v0.7.3` → Publish run `42452736868` success、
CI `42452727363` check + boot-e2e 双绿、`dist-tags.latest` 已翻 `0.7.3`、制品实测 `lib/client.js` 三条
焦点环规则齐全：`:is(input,textarea):focus-visible{outline:none}`、
`:has(>:is(input,textarea):focus-visible)`、`:focus-visible:not(input):not(textarea)`）
= **焦点环改画在搜索字段容器上**（#22 同类补丁）：宿主搜索字段是「圆角带边框容器 + 透明裸 `input`」，
旧的全局环落在 `input` 上 ⇒ 圆角胶囊里出现直角蓝框贴文字；改为 input 清环、由直系父容器承接同一套配方。
**测试 435 全绿**（24 文件）。#22 已关闭，本轮无需回帖；方案与真机读数见
`docs/issue-22-rim-regression-2026-11-07.md`「已采纳：方案 2」。
⚠️ 仍未做：`:has()` 需 Chrome 105+（现役壳 152）；macOS / Linux 壳未验。
上一版 `latest` = **`0.7.2`**（2026-11-07；tag `v0.7.2` → Publish run `42334870089` success、
CI `42334857906` check + boot-e2e 双绿、制品实测 `lib/client.js` 含 1 处 `[data-message-bubble]` 与
1 处 `[class*=bubbleWidth]`、旧的裸子串规则 `[class*='bubble']` 已 0 处、`[role=tooltip]` 不再出现在圆角组）
= **issue #39**（Latte + 云母下 tooltip 被「气泡」子串规则一起刷成浅玻璃：tooltip 自绘
`--dsw-alias-tooltip-bg`、文字硬编码 `--dsw-static-neutral-bluish-00` ⇒ 实测 **1.00:1**，关玻璃 7.06:1；
改为**点名座位** `[data-message-bubble]` + 问答气泡的「宽度包装层子元素」，tooltip 座位连圆角都不碰）。
**测试 432 全绿**（24 文件）。**已回帖**（`6701771076`），等报告人复验。
方案与三态审计（云母转录页/菜单/设置/兼容）见 `docs/issue-39-tooltip-bubble-guard.md`。
⚠️ 仍未做：四风味全矩阵的 tooltip 扫描只跑了 Latte + Mocha 两态（compat 只验 tooltip 一条）；
macOS / Linux 壳未验。
上一版 `latest` = **`0.7.1`**（2026-11-06；tag `v0.7.1` → Publish run `42167449181` success、
CI `42167449272` check + boot-e2e 双绿、registry `dist-tags.latest` 约 3 分钟内翻到 `0.7.1`、
`versions['0.7.1'].dist.attestations` 为 true、制品实测 `lib/client.js` 含 1 处
`[data-dsh-glass-compat][data-windows-titlebar]` 规则与 4 处 `writeLocalSection`）
= **issue #37**（compat + Windows 标题栏：把宿主自己的 `--dsw-specific-sidebar-fill` 还给 `frame`，
内容列左上角那个 16px 缺口不再透出地面光斑。**未采纳**报告人的「半径归零」——变量声明在 `frame`
元素自身，写在 `html` 上无效，已用 Chrome headless 实测证伪）+ **issue #38**（双端 `followDark`
回写死循环：两处手抄清单合并成 `writeLocalSection()`，映射类型逐字段、`glass` 排最后）。
**测试 429 全绿**（24 文件）。**两条 issue 均已回帖**（#37 `6677595978` / #38 `6677596659`），等报告人复验。
⚠️ 仍未做：#37 的像素前后截图（本机壳窗口 `visibilityState=hidden`，`Page.captureScreenshot` 与
`Page.startScreencast` 全部挂住，只有计算样式 + 命中测试）、macOS 壳未验。
上一版 `latest` = **`0.7.0`**（2026-11-04；tag `v0.7.0` → Publish run `41806989074` success、
CI `41806988970` check + boot-e2e 双绿、registry `dist-tags.latest` 已翻到 `0.7.0`、
`versions['0.7.0'].dist.attestations` 为 true、制品实测 `lib/client.js` 含 15 处 `followSystem`、
`lib/index.js` 含 3 处 `prefers-color-scheme`）= **issue #36**（跟随系统深/浅色：偏好留 `system` +
`overrideTokens` 两半层；「跟随系统」更名「关闭（官方主题）」）+ 前两条未发条目（rc.5 兼容声明、
迁移成功不再写 stdout）。**测试 422 全绿**（23 文件）。**已回帖**（`6627374860`，含真机
`themeSource` 恒 `system` / Latte `#eff1f5` vs Mocha `#cdd6f4` 的读数与三步复验口径）。
⚠️ 仍未做：设置面板开关的真机截图（本机打不开设置对话框，只有 jsdom 覆盖）、Linux/macOS 壳未验。
上一版 `latest` = `0.6.7`（2026-11-03；Publish run `41484214188`）= **issue #34**（座位守卫：图片预览层
还给宿主，PR #35 by `aurasuisui`，squash `e117509`）+ **issue #32 第二轮**（地面光斑范围旋钮
100–250%，默认 100%）。**测试 403 全绿**（22 文件）。
⚠️ **登记处会滞后**（不是发布失败）：0.6.7 那轮打完日志后仍报旧 `latest`、制品 tarball 404，约 10 分钟后才翻；
0.7.0 这轮只用了约 2 分钟。**判断发布成功只看 run 日志里的 `+ …@<version>`**，别据 dist-tags 重发。
上一版 `latest` = `0.6.6`（2026-11-01；Publish run `41320146274`）= `0.6.6-beta.1` **转正** +
两条上游建议同批：**issue #33**（设置面板里第三方 `position:fixed`
弹层不再被面板的 `backdrop-filter` 重新锚定 / 弹层过透 / 吸顶条圆角）、**issue #31（上游新号）**
（云母模式卡片间距滑条 4–24px，默认 12）、**issue #32**（地面光斑强度 0–200%，100% = 默认）。
**测试 398 全绿**（22 文件）。**三条 issue 均已回帖**（#33 `6559838520` / #31 `6559838906` /
#32 `6559839413`），等报告人复验。
⚠️ 仍未跑：`#32` 的 Latte 对比度标定与四风味强度截图（`GLOW_STRENGTH_MAX=200` 目前是保守值）、
`#31` 的 4/12/24 三档真机截图、真机首帧像素采样（`docs/issue-30-first-paint-flash.md` §7）、
#30 真机验收。
上一版 `latest` = **`0.6.5`**（2026-10-29；tag `v0.6.5` → Publish run `40735873824` success、
CI `40735873779` 的 check + boot-e2e 双绿、registry `dist-tags.latest` 已翻到 `0.6.5`、
`versions['0.6.5'].dist.attestations` 为 true）= 
`0.6.5-beta.0` + `0.6.6-beta.0` + `0.6.5-beta.2` 全链**转正**：**issue #30**（新 origin 首次加载把配置
重置为默认值）+ **issue #30 补充**（首屏不再先闪官方深色，Host pre-paint 注入）+ **issue #31**（快速切换
风味偶发失败：迟到的文档回声不再回滚更新的本地选择）。**测试 378 全绿**（22 文件）。
⚠️ 仍未跑：真机首帧像素采样（`docs/issue-30-first-paint-flash.md` §7）、#31 前台窗口复测、#30 真机验收。
上一版 `latest` = **`0.6.4`**（2026-10-21；Publish run `39614662496` success、日志
`+ @nonamelego/dsh-catppuccin@0.6.4` 带 provenance、tag 显式 `latest`；CI `39614583168` 的 check +
boot-e2e 双绿）= **`0.6.4-beta.0` 转正** + **框语言 ⑤ 的第二半修复**（顶栏补 `width: 100%`：
`margin-inline: auto` 把块级盒降成 fit-content，`max-width` 撑不开，真机顶栏只有 266px 而卡 856px
⇒ 修后 856 = 856）+ **首次真机验收**（官方壳 `0.2.1-rc.2`：issue #29 的 α / blur / mask / 几何逐项
实测、#19 命令面板祖先链 `backdrop-filter` 命中 0、框语言 ①②③⑦ 与 issue #27 设置分区目视过）+
**玻璃预览图重拍**（旧图顶栏正是 ⑤ 的塌陷态，且侧栏展开露了工作区名）。**测试 352 全绿**（20 文件；
现为 **353**——`572bbec` 给 ⑤ 补了一条「两份宽度上限必须一致」的漂移护栏。该提交在 `0.6.4` tag 之后，
**未随 `0.6.4` 发出，已随 `0.6.5`**；纯测试，不影响产物行为）。
仍未跑：四风味 × mica/compat 全矩阵、`signature` 回归。⑤ 的折叠分支 2026-10-21 已用「临时加
`data-sidebar-collapsed`」的方式验过 CSS 分支（1383.3 = 列 − 44、右边缘 −16 无溢出、还原一致），
但**真按钮触发折叠**仍没走过。

上一版 `latest` = **`0.6.3`**（2026-10-19；Publish run `39143921957` success、日志
`+ @nonamelego/dsh-catppuccin@0.6.3` 带 provenance、tag 显式 `latest`；CI `39143719780` 的 check +
boot-e2e 双绿）= `0.6.3-beta.0/.1/.2/.3` 全链**转正** + **issue #27**（设置收敛到独立分区、控件换官方
原子件）+ **issue #28**（输入卡下方状态栏补背板）+ **上游 DSH 0.2.1 适配**（settings seam 的 `mode`
被上游删除，插件一度改设置不落盘）。**测试 336 全绿**（20/20 文件）。兼容下限同时抬到 DSH
`0.1.7-rc.1`（`engines.dsh` 与商城元数据同步；`dshReleases` 已清掉低于下限的三条）。
上一版 `latest` = **`0.6.2`**（2026-10-13；Publish run `38373767687` success 30 s、日志
`+ @nonamelego/dsh-catppuccin@0.6.2` 带 provenance；CI `38373498824` check + boot-e2e 双绿 1 m 37 s）
= `0.6.2-beta.0/.1/.2` 全链**转正** + **issue #22 第三轮 ①②③**（选中行色统一 / 一级弹层去实线框 /
供应商胶囊去描边；CDP 四风味 + 玻璃关 + compat 复测）+ issue #22 追评（rim-strong）与「拆融合」+
issue #23 注册容错。**测试 289 全绿**（20/20 文件）。原计划的 `0.6.2-beta.3` 未单独发布、内容并入本版。
上一版 `latest` = **`0.6.1`**（2026-10-08；Publish run `37651773918` success、日志
`+ @nonamelego/dsh-catppuccin@0.6.1` 带 provenance；CI `37651749540` 的 check + boot-e2e 双绿）
= `0.6.1-beta.0` **转正** + **修复 issue #21**（玻璃层三处裸 `header` 元素选择器误命中插件页的页面头，
收窄为 `[data-phase] header`；CDP 真页实测：工具条对卡片的上/下距 **11px / 29px → 0 / 20**，
即恢复上游 stock，且会话顶栏几何不变）。**测试 269 全绿**（267 + 本次新增 2 条护栏）。
上一版 `latest` = **`0.6.0`**（2026-10-04；与 `0.5.10-beta.1` **零代码差异**，
Publish run `37181444425` success 33 s、日志 `+ @nonamelego/dsh-catppuccin@0.6.0` 带 provenance；
CI `37181444159` check + boot-e2e 双绿 1 m 49 s）= 插件详情页加上设置区 + 插件卡片图标 + 「检查更新」
按宿主分流 + README 修缮与四风味预览关玻璃重拍（完整条目见 CHANGELOG 的 `## [0.6.0]` 节）。
**`beta` = `0.6.6-beta.1`**（2026-11-01；Publish run `41317223773` success、CI `41317223588` success、
registry `dist-tags.beta` 已翻到 `0.6.6-beta.1`，`latest` 仍是 `0.6.5`）= **issue #33**：设置面板里第三方
插件（`dsh-plugin-tool-management`）的 `position:fixed` 弹层被面板的 `backdrop-filter` 重新锚定
（菜单整体平移一个面板原点 → 打不开 / 乱跑）+ 弹层过透（42% 无 blur）+ 吸顶工具条是圆角面板里的
直角色板 + 入场动画 `transform` 留了 240ms 空窗。真机 CDP 逐项实测，测试 **384 全绿**（22 文件）。
取证：`docs/issue-33-fixed-popover-containing-block.md`。
⚠️ 版本号选 `0.6.6-beta.1` 而不是 `0.6.6-beta.0`：后者是 2026-10-27 并行会话误发的号（内容已归位到
`0.6.5`），再发 `-beta.0` 会与它撞车。
⚠️ 未做：compat 的 `[data-sidebar-right-panel]` blur（同族缺陷，元素某些状态 `width:0`，需单独量）；
issue #33 报告人未复验。

上一版 `beta` = **`0.6.5-beta.2`**（0.6.5 转正后未被覆盖）；再上一版 `beta` = **`0.6.4-beta.0`**（2026-10-19；
Publish run `39248943503` success、日志
`+ @nonamelego/dsh-catppuccin@0.6.4-beta.0` 带 provenance、tag 显式 `beta`；CI `39248943583`
check + boot-e2e 双绿）= **issue #29 状态栏背板改磨砂幕布**（同色 α70~84% + blur + 顶部 18px mask
淡入，几何沿用 #28；`docs/issue-29-dock-glass-veil.md`）+ 框语言审计 P1~P3（四条框规则统一 /
顶栏与轨迹面板跟随输入卡宽度 / 设置项加真值样本与「看一眼主界面」出口）。**测试 352 全绿**（20 文件）。
当时的「真机 CDP 像素探针未跑」已在 2026-10-21 补跑，数字见 `docs/issue-29-dock-glass-veil.md` §5.1。
上一版 `beta` = **`0.6.3-beta.3`**（2026-10-18；Publish run `39109687611` success 33 s、日志
`+ @nonamelego/dsh-catppuccin@0.6.3-beta.3` 带 provenance；CI `39109564288` check + boot-e2e
双绿，boot **22/22 项通过（3 项跳过）**）= **issue #27 设置独立分区**（`settings.section` 导航项
「Catppuccin」+ 控件换官方 primitives，删掉 4 条 general 行）+ **issue #28 dock 背板**（卡外
状态栏不再被滚动正文穿透）+ **上游 DSH 0.2.1 适配**（settings 快照删掉 `mode`，原判据恒假 ⇒
改设置不落盘；现为「`ready` 且非显式 `memory`」）+ **兼容下限抬到 `0.1.7-rc.1`**（设置页消费
primitives 的 `SegmentedControl`，该导出自 0.1.7-alpha.1 才有；`engines.dsh` 与
`dsh.compatibility.dsh` 同步）+ boot-e2e 适配设置分区 / 0.2.x 模态面板 / `role=tab` 分段并把
宿主从 `0.1.5-rc.1` 升到 `0.2.1-rc.2`。**测试 336 全绿**（20 文件）。
上一版 `beta` = **`0.6.3-beta.2`**（2026-10-16，commit `78def86`；Publish run `38898451200` success、
CI `38898451227` check + boot-e2e 双绿）= 桌面壳主区放开（centerCol 不再是不透明板）+ 原生标题栏
改吃侧栏面 + 产物块锚点 P0 + 「继续执行目标」通知卡玻璃座位；未单独落节，内容并入 CHANGELOG 的
`0.6.3` 条目。
上一版 `beta` = **`0.6.3-beta.1`**（2026-10-16；Publish run `38869618718` success ~40 s、日志
`+ @nonamelego/dsh-catppuccin@0.6.3-beta.1` 带 provenance；CI `38869601455` check 29 s + boot-e2e
1 m 21 s 双绿、boot 21/21 项通过）= **产物块（官方 `dsh-client-ui-deliverables`）改用与侧栏同一张
`--dsh-glass-card` 面**（卡头/文件行/交付文件卡全落同一 token，rim-soft、14px、分隔线换主题发线；
仅 mica，不加 blur；实测 #141420 / Latte #edeff3 ≈ 侧栏 #151520 / #eff0f4）+ **地面光斑转开关
（issue #26，默认关）** + **侧栏 rim 降档（issue #26 追办 ②）** + 接线护栏（durable section 每个字段
必须进写操作）+ 构建加固（样式表解析失败即构建失败）+ 新会话空玻璃框修复（`headerBlank` 守卫）+
思考卡玻璃座位。**测试 311 全绿**（307 → 311：产物块 4 条护栏，**8 组变异全部验证会红**）。
两个实现陷阱写进了代码注释：上游暗色覆盖 `body[data-ds-dark-theme] .…_card` 是 (0,2,1)，
选择器必须锚在 `body` 上；交付文件卡自带 `background: var(--deliverable-fill)`，只改变量不够。
上一版 `beta` = **`0.6.3-beta.0`**（2026-10-15；Publish run `38737646305` success、日志
`+ @nonamelego/dsh-catppuccin@0.6.3-beta.0` 带 provenance；CI `38737619544` check + boot-e2e 双绿）
= **地面氛围层（issue #25，方案 L2）**：纯色地面 → 同色系 wash + 两枚静态柔光斑（全部取自已映射
token、四风味自动跟随；亮度拉满整体塌缩回纯白 / 纯黑）+ **issue #24 修复**（删除会话根入场动画，
切换会话不再闪；`918f18b`）。CDP 实测：光斑中心 ΔRGB = 25（Mocha）/ 19（Latte）、无光斑区 Δ = 0。
**测试 292 全绿**（289 → 292；新增 ground ambience 3 条，变异验证过）。实施与两处实测偏差见
`docs/issue-25-ambient-ground.md` §10。
上一版 `beta` = **`0.6.2-beta.2`**（2026-10-13；Publish run `38287525195` success 32 s、日志
`+ @nonamelego/dsh-catppuccin@0.6.2-beta.2` 带 provenance；CI `38287240048` check + boot-e2e 全绿，
**测试 289 全绿**（281 → 289））= 输入区「拆融合」（玻璃卡只包输入区、统计行回卡外）+ 主输入面双重
影 + 标准预设默认模糊度 2 → 5px + **issue #23 注册容错**（与语言包共存不再炸 boot）+
issue #22 追评（主输入面 rim-strong 档）+ 反馈行文案点身份。首轮 CI `38286922335` 抓到一处漏改断言
（glass-layer.spec 的 shipped default 仍为 2），修复后全绿。
上一版 `beta` = **`0.6.2-beta.1`**（2026-10-11；Publish run `38122408831` success、日志
`+ @nonamelego/dsh-catppuccin@0.6.2-beta.1` 带 provenance；CI `38122409040` check 24 s + boot-e2e 1 m 19 s 双绿）
= 「反馈与支持」行（LinksRow）+ **issue #22 三修**（模型弹层换座到 MenuSurface 材质面 / 侧栏右侧蓝线移除 /
选中态去 1px 内环；顺带复活分组标题胶囊），真页 CDP 验证（reporter 同款 Latte + mica + blur 12 + frost 45）。
**测试 281 全绿**（274 + LinksRow 2 + glass-css 新增 5）。
上一版 `beta` = **`0.6.2-beta.0`**（2026-10-10；Publish run `38039861018` success 40 s、日志
`+ @nonamelego/dsh-catppuccin@0.6.2-beta.0` 带 provenance；CI `38039848400` check 24 s + boot-e2e 1 m 29 s 双绿）
= 2026-10-10 全量审查（`docs/code-review-2026-10-10.md`，无 Blocker/Critical）后的 **P1 三修**：
R3 更新检查客户端 fetch 补 15 s 超时、R1 `setTheme` 包装卸载守卫、R2 boot 窗口防回滚；
**测试 274 全绿**（269 + 5 条，三组经变异验证）。再上一版 `beta` = **`0.6.1-beta.0`**（2026-10-07；
Publish run `37621692087` success 45 s、CI `37621692252` 全绿 1 m 41 s）= 玻璃模式下选中会话行的
定位器重设计。
当前 dist-tags = `latest: 0.6.5` / `beta: 0.6.5-beta.2`（2026-10-29 复核，`curl
https://registry.npmjs.org/-/package/@nonamelego%2Fdsh-catppuccin/dist-tags`；**权威信号始终是 run
日志里的 `+ …@<version>`**，dist-tags 端点这次 1 分钟内就翻新、上一轮却要 3 分钟——别拿它当发布成功的判据）。
`0.6.6-beta.0`（2026-10-27）= **issue #30 补充**——首屏不再先闪官方深色：Host 经
`webserver/index-inject` 把当前持久化风味的整张 `--dsw-*` 表注入 index（`html body` 选择器 + body script
对齐 `data-ds-dark-theme`），Client 在风味真正生效时摘除。方案与实测见
`docs/issue-30-first-paint-flash.md`。Publish run `40481414068` success、日志
`+ @nonamelego/dsh-catppuccin@0.6.6-beta.0`、显式 `tag beta`；CI `40481413311`（check + boot-e2e）双绿；
**测试 373 全绿**（22 文件）。⚠️ 真机首帧像素采样**未跑**（文档 §7）。
`0.6.5-beta.0`（2026-10-27）= **issue #30**——新 origin 首次加载把配置重置为出厂默认的修复
（`replayLocalChanges` 只回放真正动过的字段；arming 只在有增量时；玻璃订阅只在持久化字段变化时才排写入），
方案与三组变异见 `docs/issue-30-boot-pending-push.md`。Publish run `40477610164` success、日志
`+ @nonamelego/dsh-catppuccin@0.6.5-beta.0` 带 provenance、显式 `tag beta`；CI `40477609960`
（check + boot-e2e）双绿；**测试 360 全绿**（20 文件）。⚠️ 真机验收**未跑**（本机限制，步骤在文档 §9）。
**`0.6.0`（正式版）= 插件详情页加上设置区 + 插件卡片图标 + 「检查更新」按宿主分流 + README 修缮与
四风味预览关玻璃重拍**——四条完整条目见 CHANGELOG 的 `## [0.6.0] - 2026-10-04` 节。⚠️ 真机 e2e **未跑**
（本机 Playwright 不可用，属环境限制；详情页设置区可由维护者在官方壳内自测）。
上一版 `latest` = **`0.5.9`**（2026-10-02）。
上一版 `beta` = **`0.5.10-beta.1`**（2026-10-04；Publish run `37179583576` success，日志
`+ @nonamelego/dsh-catppuccin@0.5.10-beta.1` 带 provenance；CI `37179583423` check + boot-e2e 双绿；
dist-tags 约 45 s 内生效）= 插件详情页加上设置区（预发布按仓库惯例不单独落节，转正后落成 `## [0.6.0]`）：
新增 `src/client/detail-card.tsx` + `plugins.bundle.config` 插槽注册（key = **npm 包名**），把「设置 → 通用」
那三条行也挂到插件自己的详情页上；数据层零改动（两个入口共用 `CATPPUCCIN_ENTRY_ID` 那份 section）。
机制取证与护栏见「## 插件详情页的设置区」一节。**测试 267 全绿**，三条变异实测会红（key 换成条目 id /
去掉 `whileServed` / 卡片里删掉更新行）。⚠️ 真机 e2e **未跑**（本机 Playwright 不可用，属环境限制）。
上一版 `beta` = **`0.5.10-beta.0`**（2026-10-03）= 插件卡片图标 + 「检查更新」按宿主分流：
前者给仓库根加 `icon.png`（`package.json` 的 `icon` + 进 `files`；Host 读包元数据内联成 data URI，
卡片容器 48×48 + 内部 `<img>` 36×36 + `object-fit:contain`）；后者新增 `classifyShell()` 把宿主判成
`web` / `community-desktop` / `official-desktop`，官方桌面版不再给**无处可跑**的
`dsh plugin --profile desktop …`，改给 `包名@渠道` + 「插件界面里先删除再重新安装」。**测试 260 全绿**，
三条分流支路均变异验证过。⚠️ 真机 e2e **未跑**（本机 Playwright 不可用，属环境限制）。
上一版 `beta` = **`0.5.9-beta.1`**（0.5.9 的最后一个预发布，2026-10-01）。
**`0.5.9`（2026-10-02，当时的 latest）= 上游 0.2.0 线适配 + 玻璃模式切换两条修复 + 命令面板毛玻璃**：前两项随 `0.5.9-beta.0`
（补 18 个漏映射 token 至 190/190 全覆盖、兼容声明跟进 0.2.0、Windows 标题栏顶部渐隐、「切云母/兼容会闪一下」
与「切得快时第二次被回滚」），第三项随 `0.5.9-beta.1`（issue #19：composer 的材质搬到 `::before` 材质面，
让 `[data-trigger-menu]` 脱离 backdrop root，实测面板区 stdev 31.58 → 0.00）。**转正时与 `0.5.9-beta.1` 零代码差异**，
唯一新增改动是 `vitest.config.ts` 的 `hookTimeout: 60_000`（本机满载时 `tests/tui-themes.spec.ts` 的 `afterAll`
清临时目录会超默认 10s，把整轮 `pnpm test` 的退出码弄成非零）。⚠️ **issue #19 那条的真机 e2e 未跑**
（`docs/issue-19-palette-blur.md` §10 列了三条待补）；维护者自测口径 = 敲 `/` 看面板毛玻璃 + 分栏态（右侧栏打开）
再敲一次看输入栏内有无位移。上一版 `beta` = **`0.5.7-beta.0`**（2026-09-24 下半场，内容为 `0.5.7` 的真子集：
**官方桌面壳改用 Electron 运行时识别**——`process.versions.electron`，因为上游明确「`DSH_DESKTOP_NODE_EXECUTABLE`
仅为包安装注入」；+5 断言 / 231 用例，单元与 e2e 两条路径都做了变异验证，另附一批文档与仓库卫生修正）。
**`0.5.8`（2026-09-28，上一版 latest）= issue #17 的三族子串选择器退场**：`[class*='panel']` 与 `[role='tooltip']`
从 compat 的三条规则里移除，`[class*='card']` 收窄到 `[data-composer-card]`（离线扫描 `0.1.7-rc.2` 全套客户端包
957 个文件里的 **20 个 `*_card` 类名**：18 个自绘 `background` ⇒ blur 被自己的底色盖住、我们的填充等于替换设计 token；
2 个无任何 `background` 声明 ⇒ 规则是唯一把它们画出来的东西，正是报告人的灰纹与孤线）。**未采纳**「加 `compatExclude`
配置项」（真正贵的不是配置面：两套 settings schema 出自同一张 `catppuccinSchemaFields()`，加字段是**一次**编辑，
成本落在 `stateToMutateOps` / `settingsSectionsEqual` / `sanitizeState` / Host schema / 设置行 UI 这几处；贵在
**排除语义**——2026-10-27 实测：`!important + initial` 式排除会把宿主自己的底色一起抹成透明，`@layer` 式排除会让
材质在所有宿主声明过 `background` 的地方集体失效，两者都做不到「回到宿主原值」，只能新开一条按元素重算/注入的通道）
与「行级尺寸豁免」（纯 CSS 没有高度判据；改走运行时等于在幂等 stamper 里每帧强制布局）。真机 e2e 在 `0.1.7-rc.2` 上
**19/19**。顺带在**上游 + 本插件范围内**查明没有「通用自定义 CSS」入口（两版本全套包 + 前端 bundle + profile patch
全 0 命中；⚠️ **范围只到这里**，别读成「这台机器上没有」，见下条），README 因此改用「只读取证脚本 + 外部注入 + 提 issue」三步。
**`0.5.7` 在此之上加了 issue #16**：compat 模式不再给 DSH 原生右侧栏的**布局壳**加模糊——`[class*='panel']` 的子串匹配命中 `P3OORG_panel` / `P3OORG_panelBody`（透明布局壳：`absolute + pointer-events:none`、无 `background`，关闭右栏后仍留在 DOM，blur 于是继续绘制成右缘约 300×518 的磨砂残带）；改为排除该容器**整棵子树**（按 `data-sidebar-right-panel`）并用 `data-sidebar-right-open` 回填展开态 ⇒ 打开观感不变。真机 e2e 在 `0.1.7-rc.2` 上 **19/19**（含同页 A/B），影响面审计的差集正好是那两个容器、反向为 **0**。同批还修了 e2e harness 三处会产**假绿**的坑（向导步骤切换脱离 `role=dialog` 且残留 `_mask_*` 吃点击、mode 与总开关的点击静默不生效、浏览器 fallback 到系统 Chrome + `--no-proxy-server`）。
上一版 `0.5.6`（2026-09-24 发布：**issue #15 —— DSH 0.1.7 的 settings seam 双通道适配**：客户端 `inject` 去掉 `settingsScope` 硬依赖、两个 seam 各一次软注入由 `DurableScope` 适配、Host 新增 volatile `Config` 并保留 `installSection` 分支、`.volatile()` 加 schemastery 3.18 能力守卫、迁移延迟重试；+23 断言 / 215 用例全绿。**已在本机真机验证通过**——维护者把 DSH Desktop 升到 DSH `0.1.7-rc.1` 后，用该运行时启动 `web` profile 逐项过关（无 pending / 四条设置行 / 点 Mocha 后 patch 落盘 / 重启后从文档 hydrate 回 Mocha），过程与结论见 `docs/issue-15-settings-seam-0.1.7.md` §0.1）；同批还修了两处只在这一批之后才暴露的缺陷——真机跑出来的 `scheduleLegacyMigration` 并发竞态（三次机会之间只挡了 `settled`，第二个尝试在第一个写提交前读到同一 revision，撞栅栏后被记成 `legacy state migration failed`，而迁移其实成功了）与 `web-platform.ts` 平台模块表的漂移，两者都有断言钉住（去掉守卫即变红）。`beta` = **`0.5.6-beta.2`**（0.5.6 的最后一个预发布，内容为其真子集）。上一版 beta.1（2026-09-23）是上游 0.1.7 适配复核（带 alpha 的静态色不再被抹成实心、菜单半透明只在宿主声明 `--dsw-menu-backdrop-filter` 时启用、新增的 `--dsw-alias-link` 暗色达到 AA、文档预览浅色标签不再糊在深底、右侧栏玻璃钩子改指 `data-sidebar-right-panel`；+15 条断言 / 191 用例，5 条经变异验证会红）。beta.0（2026-09-22）是审计 F1~F9 那批修复（跨窗口旋钮同步、读侧陈旧写保护补真、预设组键盘可达、跨窗口关闭风味落地、草稿行 key、重试通道、override 垃圾键收敛等），**它已在两个本地 profile 上装过（`web` 与 `desktop` 均为 `0.5.6-beta.0`**，desktop 用 `~/.dsh/profiles/node_modules/pnpm` 的 11.8.0 装，pnpm 会自动把该版本加进 `minimumReleaseAgeExclude`）；**beta.1 未实测**（beta.2 与 `0.5.6` 已在真机实测通过）。（当时的版本判断是「修复走 `0.5.x`，新特性走 `0.6.0`」——**已被 2026-11-04 的版本号规则取代**，见 §0；预发布仍用 `-beta.n` 后缀。）发版前先在 CHANGELOG.md 的 `## [Unreleased]` 节写好条目、发版时落成 `## [<version>] - <日期>`（publish.yml 校验正式版必须已有对应条目；该节缺失时 `pnpm changelog:gen -- --write` 会自动补建；**预发布按仓库惯例留在 `[Unreleased]` 里，只把该链路的比较基线指到新 tag**）。发布后顺手把这句话的版本号改掉——它已经落后过两次（还写着 0.5.1 时已经发到 0.5.2/0.5.3，写 0.5.3 时已经发到 0.5.4）。
```

## 从流水里抽出的仍然有效的规则

> 这几条原先埋在长块引用中间，与发版历史混在一起。它们**不是历史**，是当前仍然要遵守的约束，
> 所以 2026-11-23 搬迁时被单独提出来：规则留在 `AGENTS.md` 的对应小节，这里放一份出处说明。

⚠️ **2026-11-06（issue #38）补：上面那张「加字段要动的清单」现在是 5 处**，漏的第 5 处是
**采纳文档时的缓存写回**（`src/client/index.ts` 的 `writeLocalSection`）。漏它的后果不是「设置不生效」，而是
**双 origin 的写回死循环**：文档被采纳却不进缓存 ⇒ 每次发布都判定「本地 ≠ 文档」⇒ 把自己的旧值推回去，
两端每秒互推一次、`cordis.patch.yml` 被反复重写。#38 之前这张清单是手抄的，现在由映射类型兜住（新字段不写就编译不过）。
⚠️ **2026-09-29 报告人更正（issue #17 末条评论）**：上面这条结论的**扫描范围只有 DSH 上游 + 本插件**，别读成「这台机器上没有样式入口」——
**第三方插件可以自带**：`dsh-better-sidebar@0.21.1` 就有 `customCss` 配置项，gate 在它自己的 `titleBarScheme === 'custom'` 上
（`const customCss = scheme === "custom" ? snapshot.prefs.customCss : ""`），以 `data-dsh-custom-css` 注入，写在 profile patch 里该插件条目的
`config:` 下。当时我们在 issue 里据此断言「你们本地的 `customCss` 应该是自制的」是**错的**（已由报告人纠正）。
