# 上游契约与测量资产（dsh-catppuccin）

> **这份文档是 `AGENTS.md` 五节的完整搬迁版**（2026-11-23 迁出）。原因是注入预算：
> `AGENTS.md` 一度 115.6 KB，**远超 65,536 字节上限**，被截断的恰好是「发版 SOP 步骤 1–4」
> 「故障排查」「其它项目约定」「与报告人协作」这些**每次干活都要用**的小节。而下面这五节
> 属于「动手前查一次」的参考资料——放在这里，需要时读，不必常驻上下文。
>
> **什么时候该翻这份文档**：
> - 改玻璃 / 设置 / 持久化之前 → 「上游形态」「官方桌面壳契约」
> - 动 `package.json` 的 `icon` 或往 `files` 加东西 → 「插件卡片图标契约」
> - 动 `plugins.bundle.config` 插槽或详情页 → 「插件详情页的设置区」
> - 上游发版后复算商城兼容窗口 → 「DSH STORE 上架状态与契约」
> - 要在这台机器上做真机 A/B 或像素测量 → 「本机测量资产」
>
> `AGENTS.md` 里保留了每节的摘要与硬约束，**改这几块时两边一起改**。

---

## 上游形态与维护核心（2026-09-22 定）

**维护核心 = 官方的 web + desktop。** 官方上游是 monorepo
[`deepseek-ai/deepseek-harness`](https://github.com/deepseek-ai/deepseek-harness)：

| 上游位置 | 是什么 | 与本插件的关系 |
|---|---|---|
| `apps/web` | Web GUI（`dsh web` / `web` profile） | **核心**：`--dsw-*` token 体系与玻璃层的适配对象 |
| `apps/desktop` + `apps/desktop-host` | 官方 Electron 桌面壳（`private: true`；**已作为客户端发行**，2026-10-02 本机装机版 = `@deepseek-ai/dsh-desktop@0.2.0-rc.2`，**2026-10-17 起已升到 `0.2.1-rc.2`**，仍在开发迭代），启动 `$DSH_HOME/profiles/desktop` | **核心**：装/升走**应用内插件界面**（见下「两个壳两条路」），**不是** `--profile desktop` 那条命令 |
| `apps/cli` → npm `@deepseek-ai/dsh` | CLI：profile 启动 / `dsh plugin` 转发 pnpm | 安装与更新检查的宿主；⚠️ **对 `desktop` 这个 profile 名会硬拒**（见下） |
| （社区）`anywhere-labs/dsh-desktop`（原名 `deepseek-harness-desktop`） | 第三方桌面壳，**同一个 `profiles/desktop` 路径**；yarn workspace 含 `dsh-plugin-desktop` / `dsh-desktop-next` / `dsh-community-market`（内置插件市场）等 | 兼容保留，非核心；装/升**走应用内 DSH 终端的命令**（见下） |

**两个桌面壳都不是「另一个 DSH」**（2026-09-24 核对，别按印象写）：

|  | 官方壳（`apps/desktop-host`） | 社区壳（`anywhere-labs/dsh-desktop`） |
|---|---|---|
| 自带的 DSH 版本 | 与官方 monorepo 同步（`app.asar` 内 `dsh/package.json` = `@deepseek-ai/dsh-desktop-runtime`，2026-09-30 实测 **0.2.0-rc.2**；这个 app 自 0.1.7-alpha.1 起存在，**未发 npm**） | 无自带版本，启动**用户自己装的** `@deepseek-ai/dsh` |
| Web 端口 | 固定 `--port 19387`（`src/index.ts` 写死） | 默认 `43120`（`DESKTOP_DEFAULT_WEB_PORT`），仅绑定冲突时顺序 +1（≤32 次）；2026-08-21 起「prefer a stable loopback port」 |
| 识别信号 | ⚠️ **profile 进程里没有专用信号**（2026-09-24 证伪，见下）：`DSH_DESKTOP_NODE_EXECUTABLE` 只注入给包安装子进程；可用替代信号 `process.versions.electron` | `desktopProfiles` 服务；**`dsh-desktop-next` 重写版同时也会设 `DSH_DESKTOP_NODE_EXECUTABLE`** |

⇒ 结论：**settings seam 的适配与「哪个壳」无关**，只取决于该壳启动的那份 DSH 提供哪个服务（官方壳自带 0.2.x 运行时 → `configForms`；
社区壳跟随用户所装版本）。两路识别信号则同时覆盖两个壳，且官方壳那条路在 `dsh-desktop-next` 上也成立。

### 官方桌面壳的插件相关契约（2026-09-30 在 0.2.0-rc.2 上复核，全文见 `docs/desktop-0.2.0-adaptation-audit.md`）

> **2026-10-17 在 0.2.1-rc.2 上复核（`docs/desktop-0.2.1-adaptation-audit.md`）**：下表逐条仍成立
> （窗口材质、标题栏取色 token、`dsh-app://` origin、`ELECTRON_RUN_AS_NODE` 识别、外链转发都未变）。
> 0.2.1 新增的只有两条**契约级**变化，改设置/发布前必看：
> ① **settings 快照不再带 `mode`**（上游删掉了「按页面本地性选存储」的分支，`memory` 模式不存在了）
> —— 判可用性只能写成「`status === 'ready'` 且**没有**显式 `memory`」，写回 `mode === 'host'` 会让
> 持久化在 0.2.1 上**静默关闭**；② **插件兼容判定正在从 `peerDependencies` 迁到 `engines.dsh`**
> （有 `engines.dsh` 就只认它、忽略 peer；缺失才回落 peer），我们目前靠回落「永远兼容」。

本机官方壳自带 `@deepseek-ai/dsh-desktop-runtime`（写这份表时是 `0.2.0-rc.2`，**2026-10-17 已升到
`0.2.1-rc.2`**；下表是 0.2.0.rc.2 时的快照，2.1 上逐条复核仍成立），它与插件耦合的面就这几条，
改动玻璃/设置/持久化前先对一遍：

| 契约 | 位置（0.2.0-rc.2） | 插件侧 |
|---|---|---|
| 页面 origin 是自定义协议 `dsh-app://app/`，Web host 仍在 `http://127.0.0.1:19387`（**写死**） | `lib/main.js` 的 `SCHEME`；`dsh-desktop-host/lib/index.js` 的 `runProfile({ args: ['--no-open','--port','19387'] })` | 不依赖 origin 做持久化（走 host 侧文档） |
| Host 由 **Electron 以 node 模式**起（`ELECTRON_RUN_AS_NODE=1`，`DSH_DESKTOP_NODE_EXECUTABLE` 仍只给包安装子进程） | `lib/main.js` `DesktopHostProcess.start()` → `desktopNodeEnvironment(this.node, void 0, …)` | `isElectronRuntime()`（`process.versions.electron`）仍是唯一 profile 进程信号 |
| Windows：preload 给 `<html>` 挂 `data-windows-titlebar` + `--dsh-windows-titlebar-height: 40px`，`ui-layout` 据此在所有列上方预留标题栏 | `apps/desktop/src/preload-windows.ts` / `windows-layout.ts` | 顶部渐隐在该标记下 `display:none`（`glass.module.css`）——那条里没有滚动内容，模糊是恒等读取 |
| Windows 标题栏取色：preload 插探针读 `--dsw-specific-sidebar-fill`（填充）与 `--dsw-alias-label-primary`（符号），经 1×1 canvas 折算成 `rgba()` 交 `setTitleBarOverlay` | 同上 | 两个 token 必须解析成不透明色（`tests/palettes.spec.ts` 的护栏用例）；2026-09-30 真机实测发到主进程的是 `rgba(24,24,37,1)` / `rgba(205,214,244,1)`，窗口 `y≥32` 像素正好 `#181825` |
| Windows 标题栏菜单（应用/编辑）用 shadow DOM 挂在 `[data-shell-overlay]` 之后，消费 4 个 `--dsw-alias-*` token + `--dsw-font-family` | `apps/desktop/src/preload-menu.ts` | 全在映射表内；插件不碰 `[data-shell-overlay]` |
| `html[data-ds-theme-source]` → 主进程 `nativeTheme.themeSource`（原生 chrome / Platform 登录页 / macOS vibrancy 跟随） | `apps/desktop/src/preload-theme.ts` | 插件用 `theme.setTheme()` 强制亮暗，实测桌面下 `themeSource=dark` 与风味一致 |
| macOS：`html[data-platform='darwin'] body` 把 `--dsw-specific-menu` 覆写成 94% 不透明；主窗口 `vibrancy: sidebar` | `design-platform.css` 的 darwin 块；`lib/main.js` `createWindow()` | ⚠️ **未适配**：我们无条件覆写该 token，macOS 上的近不透明变体丢失；本机无法验证 |
| **外链一律交系统浏览器**：主窗口 `setWindowOpenHandler` 对 `http(s)` 协议调 `shell.openExternal`（壳内 deny）；`will-navigate` 拦下非 `dsh-app:` 且非同源的导航，`http(s)` 同样转发 `shell.openExternal` | `app.asar` 的 main（2026-10-11 逐条 grep 取证，共三处 handler：工作区 view / guest / 主窗口） | `LinksRow`（反馈/star 行）的 `target="_blank"` 链接在官方壳里 = 打开系统默认浏览器；**不带 target 也不会把 UI 导航走**（同样被 `will-navigate` 转发），但带上是显式契约 |

> 桌面壳专属 token `--dsw-desktop-window-tint` 只被欢迎窗口（`renderer/welcome.html`）消费，那份窗口自带整套字面量 token
> ⇒ **不需要插件映射**（2026-09-30 由出厂包逐文件扫描确认）。
> 另：`cordis_inspect_query` 的 client Service **目录不是全集**（`configForms` 就不在里面，但 0.2.0 里一堆官方包在用它）
> ⇒ 别拿目录当「服务不存在」的证据。
>
> **⚠️ 桌面版装/升插件：两个壳两条路，互不通用（2026-10-02 复核 + 维护者实测）**
> - **官方壳（Electron）**：**安装** = 应用内**插件界面**填包名 `@nonamelego/dsh-catppuccin`；
>   **升级** = 在插件界面里**先删除、再重新填一遍同一个包名安装**（v0.2.0 既无升级入口也无版本选择器，
>   上游 UI 自己的话是「插件安装后暂不支持自动更新：升级需先卸载再安装新版」）。
> - **社区壳（`anywhere-labs/dsh-desktop`，仓库已从 `deepseek-harness-desktop` 改名）**：
>   **安装/升级都走命令**——应用内 **Open DSH Terminal** 里 `dsh plugin --profile desktop add|update @nonamelego/dsh-catppuccin`
>   （壳在终端里生成私有 `dsh`/`pnpm`/`node` shim，PATH 只对该终端生效）；图形侧还有内置的
>   Community Market（只有「安装/卸载」，没有升级）。
> - **系统 PATH 上的普通 `dsh` 两个壳都管不了 `desktop`**：`@deepseek-ai/dsh/lib/bin.js` 的
>   `parseDshArgs(argv, version, manageDesktopProfile = false)` 在 `manageDesktopProfile` 为 false 时调
>   `rejectElectronProfile()` → `error: profile "desktop" is managed exclusively by the Electron application`
>   （按名字硬拒、大小写不敏感）。实测：`node <0.2.0-rc.2>/lib/bin.js plugin --profile desktop list` 报上面这句，
>   `--profile web list` 正常。**只有桌面壳自己的 CLI 入口会传 `manageDesktopProfile: true`**
>   （官方壳 = `resources/runtime/cli/bin/dsh.cmd` → `dsh-desktop-host/lib/cli.js` 的 `runDesktopCli()`，
>   同时把自带的 pnpm 11.7.0 作为 `packageManager` 传下去）。⚠️ **但维护者实测两个壳的路径互不通用**，
>   所以 README 里**不要**给官方壳写 CLI 指令、也不要给社区壳写「删掉重装」。
> - **壳的判别（2026-10-03 定，取代早先「插件分辨不出是哪个壳」那句）**：`classifyShell()`
>   （`src/profile-detect.ts`）把宿主分成 `web` / `community-desktop` / `official-desktop`——
>   **先判两条社区信号，剩下的 Electron 运行时就当官方**：
>
>   | 信号（在 profile / host 进程里） | 官方壳 | 社区壳 Stable/Beta | 社区壳 Next | 纯 node |
>   |---|---|---|---|---|
>   | `DSH_DESKTOP_NODE_EXECUTABLE`（host env） | ❌ | ❌ | ✅ | ❌ |
>   | `desktopProfiles` 服务（`current.name`） | ❌ | ✅ | ❌ | ❌ |
>   | `process.versions.electron` | ✅ | ✅ | ✅ | ❌ |
>   | **⇒ 判定** | `official-desktop` | `community-desktop` | `community-desktop` | `web` |
>
>   官方侧证据（2026-10-03，`resources/app.asar` 直接 grep）：该变量在壳内**只有 3 处命中，且全部在
>   `packageManager.env` 里**——即交给 **pnpm 包安装 / CLI 子进程**的那份 env
>   （`runCli({ manageDesktopProfile: true, packageManager: { env } })`）——host 子进程走的是
>   `desktopNodeEnvironment(this.node, void 0, this.environment)`，`bin === undefined` 取
>   `{...壳 env, ELECTRON_RUN_AS_NODE: '1'}`，**不设**那个 marker；`desktopProfiles` 在官方 0.2.0-rc.2
>   出厂包集合里 **0 命中**。社区侧：`dsh-desktop-next/src/host/index.ts` 给 host 设
>   `DSH_DESKTOP_NODE_EXECUTABLE`，`dsh-plugin-desktop/src/profile-service.ts` 注册 `desktopProfiles`。
>   顺序是判据的一部分：社区信号先判，否则跑新版 Electron 的社区壳会被官方分支吃掉。
> - **升级文案按壳分流**（设置页「检查更新」）：`web` / `community-desktop` 给 CLI 命令
>   （`updateCommandFor()` → payload 的 `updateCommand`）；`official-desktop` **不给命令**，
>   改给 `pkg@tag` 包名（`pluginSpecFor()` → payload 的 `updateSpec`）+ 「插件界面里先删除、再重装」
>   的指引（= README「桌面版」那条官方升级路径）。理由：官方壳用户**没有可达的终端入口**
>   （`resources/runtime/cli/bin/dsh.cmd` 代码上允许 `manageDesktopProfile: true`，但壳 UI 不给终端）。
>   护栏：`tests/profile-detect.spec.ts`（6 条判定）、`tests/e2e/update-check.e2e.spec.ts`（三种壳各一条
>   真路由断言，含 `updateCommand`/`updateSpec` 的互斥）、`tests/rows.spec.tsx`（三种壳的渲染文案与按钮名）。
>   三条支路都做过变异验证（删 desktopProfiles 分支 / Electron 恒返回 web / 客户端忽略 `official-desktop`）⇒ 会红。
> - ⚠️ 缓存陷阱：e2e 里那三条壳断言**共用一个 cache bucket**，必须按 mock 时钟**递增**推进
>   （30 / 60 / 90 分钟）。推同样的量会正好落在上一条自己 stamp 的未来时间点上，静默复用它的裁决 ⇒
>   即使把分支删掉断言也绿（2026-09-24 实测到这个假绿，2026-10-03 把顺序写进注释）。
> - 回答用户「升到最新版了吗」之前，先问清是哪个壳 + 走的哪条路。

**⚠️ 别再写「Desktop 每次启动用随机端口」**：两个壳都是固定端口，localStorage 的 origin 跨重启稳定。持久存储的理由是
「localStorage 是 per-browser / per-origin，DSH home 才是机器级真源」（多浏览器、清站点数据、第二个实例落到 43121 这类
情形），不是「每次启动都空」。这条错误叙述在注释/README 里存活了三个版本，2026-09-24 更正。

**桌面识别：社区壳那一路有效，官方壳那一路 2026-09-24 被证伪**（`src/profile-detect.ts`）：

- 社区壳：`ctx.get('desktopProfiles')` 服务（`src/update-check/host.ts` 探测）——**仍然有效**；
- ~~官方壳：环境变量 `DSH_DESKTOP_NODE_EXECUTABLE`~~ **❌ 不成立**。上游架构说明原话：「Host 继承调用者的 PATH，
  不加入 Desktop 私有的 `bin` 目录，因此 PTC 和 agent shell 不会通过该目录解析内部启动器。**`DSH_DESKTOP_NODE_EXECUTABLE`
  仅为包安装注入。**」（`.agents/notes/implemented/architecture/2026-09-11-desktop-electron-node-runtime.zh.md`）。
  代码印证：`apps/desktop/src/host-process.ts` 用 `desktopNodeEnvironment(this.node, undefined, …)` 起 host，
  而 `bin === undefined` 时**不设**该变量（`apps/desktop/src/node-environment.ts`）；`apps/desktop-host/src/index.ts`
  只在 `runProfile({ packageManager: { env: { … } } })` 里给它——那是**包安装子进程**的环境，不是 profile 进程的。
  ⇒ **官方桌面壳下 `isDesktopShellEnv()` 恒为 false**（更新行退化成纯 web 文案；profile 名仍对，靠扫 `profiles/` 目录命中 `desktop`）。
  **已实测的替代信号**：Electron 以 node 模式跑时 `process.versions.electron` 有值（本机实测 `37.10.3`），纯 node 下是 `undefined`。
  现有两路断言锁的是**旧假设**，改判据时要一并改：`tests/profile-detect.spec.ts`（纯函数）+
  `tests/e2e/update-check.e2e.spec.ts`（真路由，曾变异验证会红）。

**推论**：新增依赖上游形状的判断时，上游的 `apps/*` 是唯一事实来源——用 `gh api repos/deepseek-ai/deepseek-harness/contents/<path>`
直接读源码（`desktopProfiles` 这类服务名就是这么做出来的对照），别按印象写。


## 插件卡片图标契约（Plugins 页，2026-10-02 在 0.2.0-rc.2 上取证）

Plugins 页每个 bundle 卡片的图标来自 **Host 读取的包元数据**，不是客户端自带资源——没声明就回落成默认图案。
判定链全部落在 `@deepseek-ai/dsh-app-boot`（`lib/index.js` 的 `package-meta.js` 区段 → `iconOf()`）：

| 环节 | 位置 | 规则 |
|---|---|---|
| 声明 | `package.json` 的 **`icon`** 字段 | 必须是**相对路径**（绝对路径或带 `scheme:` 一律 throw），且必须留在 manifest 目录内 |
| 格式 | 同上 | 扩展名白名单：`.svg` `.png` `.jpg` `.jpeg` `.webp` |
| 体量 | `MAX_ICON_BYTES` | 原始字节 **≤ 256 KiB**（超了 throw，不是降级渲染） |
| 读取 | `iconOf()` | `readFileSync` → `data:<mime>;base64,…` 内联；**不缩放、不裁切、不改色** |
| 渲染 | `dsh-client-ui-plugin-manager` 的 `.cardIcon` | 容器 **48×48**、`.5px solid var(--dsw-alias-border-l3)`、`border-radius: var(--dsw-radius-lg)`（16px）；内部 `<img class="packageImage">` 是 **36×36 + `object-fit:contain`** |

- **`files` 必须带上图标文件**：Host 读的是**安装后**的包目录，漏进 `files` 就是「仓库里有、tarball 里没有」。
- 取值路径：`metaOf(name, base)` → `pluginPackages` 服务（`dsh-app-boot` 注册）；客户端只消费 `pkg.meta.icon`。
- **别指望圆角是圆形的**：容器恒为「圆角方 + 描边」。透明四角的 PNG ⇒ 读感是「方框里悬着一枚圆」（36px，距框边 6px）；
  想要「方形满幅」得让**资源本身**是满幅方形——`dsh-context` 的 `icon.svg` 就是 1024×1024 满幅图形，所以它看起来是实色方块。
- 护栏：`tests/plugin-icon.spec.ts` 逐条镜像上面五条（相对路径 / 白名单扩展名 / ≤256 KiB / `files` 收录 / PNG 魔数）。
  两条变异（从 `files` 移除、扩展名改 `.bmp`）都实测会红。
- 选型对照脚本：`.debug/icon-preview/gen.mjs`（按**真实 `cardIcon` 取值**渲染候选牌面 + 3× 放大图）。**不入库**。


## 插件详情页的设置区（`plugins.bundle.config`，2026-10-04 在 0.2.0-rc.2 上取证）

插件自身详情页（点开插件卡片那页）中间那块「标签 + 下拉」的设置区**不是自动表单，是插槽**——**谁注册谁显示**，
不注册整块不渲染（我们此前的状态）。机制全部在 `dsh-client-ui-plugin-manager` 内：

| 环节 | 事实 |
|---|---|
| 渲染点 | `PackageDetail`（组合包页）：`renderSlot("plugins.bundle.config", { view: "page" }, { entryKey: pkg.name })`，**仅当** config ledger 的 `bundles` 集合里有该包名；下面才是 `RowsSection`（「包含的组件」） |
| 另两个兄弟插槽 | `plugins.item`（官方插件卡片 + summary/page，官方 `ui-settings-agent-loop` / `-shell` 走这条）与 `plugins.row.config`（key = `` `${bundle}#${rowId}` ``） |
| **key 是什么** | **bundle 的 npm 包名**（`entryKey: pkg.name`）。本插件 = `@nonamelego/dsh-catppuccin`（= `update-check.ts` 的 `PACKAGE_NAME`），**不是** profile 条目 id `dsh-catppuccin` |
| 注册式样 | `configForms.whileServed([ns], () => slots.inject('plugins.bundle.config', () => slots.register({ name, key, locale, inject }, Card)))`；`whileServed` 保证命名空间不再被服务时**撤掉**区块，而不是留一个空块 |
| 插槽组件拿到什么 | 页面把 `form`（= `configForms.get(entryId)` 控制器）作为 prop 传进来（`plugins.item` 明确带 `form`；本插件自绘，走自己的 `DurableScope`，不依赖该 prop） |
| `slots.inject` 语义 | 等**插槽被声明**（`subscribeDeclaration` + `declarationEpoch`）；未声明就永不触发，**不抛错也不挂起** ⇒ 没有 Plugin manager 的宿主上天然静默 |
| ⚠️ `autoGenerate` 是惰性的 | Host 的 `describe()` 只把 `autoGenerate`（`presentations.get(fiber)?.auto ?? true`）写进 descriptor，**不过滤** `namespaces`；客户端唯一消费点是该页的 `formFor(id)`，它只查 `ns` 在不在。⇒ **去掉 `configure({ auto: false })` 不会让详情页长出表单**（上游文档原话：默认开启，供按 schema 生成页面的客户端使用，目前没有已发布的客户端这样做） |
| 参照实现 | 本机 `~/.dsh/profiles/desktop/node_modules/dsh-context/lib/client.js`（`plugins.bundle.config`，key = 自己的包名）与壳内 `ui-settings-agent-loop`（`plugins.item`） |

- 本插件落地：`src/client/detail-card.tsx`（复用四条行组件，含 2026-10-11 新增的纯静态「反馈与支持」行 `LinksRow`）+ `src/client/index.ts` 末尾的注册；**数据层零改动**（两个入口共用
  `CATPPUCCIN_ENTRY_ID` 那一份 durable section）。SlotMap 成员在 `detail-card.tsx` 内**本地声明**——我们只依赖 `dsh-client-ui-slots` 的类型，并不依赖 `dsh-client-ui-plugin-manager` 这个包（devDep 已升到 `0.2.1-rc.2`，但那个包仍不在依赖里）；
  将来若把它加进依赖，同形状会合并、异形状会编译报错（那就是删掉本地声明的信号）。
- 护栏：`tests/reentrancy.spec.ts` 的「Plugins-page card」一组 5 条（key = `PACKAGE_NAME`、`whileServed` 的 gate、无 `whileServed` 的宿主、旧 seam 上不注册、key 等于 manifest `name`）
  + `tests/rows.spec.tsx` 的组成断言（四条行 + schema 表单渲染不出的那些控件）。
- 相关配置（Host 侧，别混）：`src/index.ts` 仍 `configure({ auto: false })` —— 它表达的是「本插件自带 UI」，与详情页区块是否出现无关。


## DSH STORE 上架状态与契约（2026-09-24 核实，issue #1106）

商城（[`AI-Scarlett/DSH-Store`](https://github.com/AI-Scarlett/DSH-Store)）里我们的条目 `id = dsh-catppuccin` 是
**`status: blocked` + `updatePolicy: external-only`**：商城不提供安装按钮，但**保留 GitHub 手动安装入口和风险原因**，
已有用户仍可 `dsh plugin add`。每 8 小时自动复检一次，会跟随默认分支的新 Commit 自动刷新版本与元数据。

- **自动批准（`source-verified`）对本插件结构性不可达**，别再去试。`registry/automation-policy.json` 的
  `automaticApproval` 要求：无 `preinstall/install/postinstall/prepare`、无 `dependencies`、显式 `files`、
  声明 DSH 与 Node 兼容，**且**运行时代码里 `files/network/commands/credentials/protectedDsh/nativeOrExecutableArtifacts`
  信号**全为零**。扫描面 = 仓库里除 `node_modules|vendor|test|tests|docs|examples|fixtures|benchmarks|coverage|.github`
  之外的所有 `.ts/.tsx/.js/.mjs/.cjs/.json/.yml/.sh/.py`（**`scripts/` 也算运行时源码**；`*.map` 不算）。
  ⇒ 我们读 `$DSH_HOME`、写 `~/.dsh-tui/themes/`、fetch npm registry，**必然红灯**。
- **兼容窗口的算法**（`src/dsh-release-policy.mjs`+`dsh-release-policy.js`）：取 dist-tag 里**除 `next` 外**的最高
  支持版本作 target，再取 ≤ target 的最高三版。**窗口会随上游 dist-tag 移动，不是常量**：
  - 2026-09-24 实测 `{0.1.7-alpha.1, 0.1.7-alpha.2, 0.1.7-rc.1}`（当时 target = `alpha` 的 `0.1.7-alpha.2`）；
  - **2026-09-30 实测 `{0.1.7-rc.2, 0.2.0-rc.1, 0.2.0-rc.2}`**（target = `latest` 的 `0.2.0-rc.2`；`next` 也是 0.2.0-rc.2、
    `alpha` 反而退到 0.1.7-alpha.2）——**声明没跟上的那两天，窗口内 `compatible` 命中为 0**，所以每次上游发版后
    用 `.debug/dsh-store/verify-manifest.mjs` 复算一遍，别只看记忆里的窗口。
  - **2026-10-14 复算 `{0.2.1-alpha.1, 0.2.1-alpha.2, 0.2.1-alpha.3}`（target `0.2.1-alpha.3`）⇒ 窗口内命中
    `compatible` = 0**—— `package.json` 声明里最高的两条仍是 `0.1.7-rc.1` / `0.2.0-rc.2`，都没进新窗口。
    这不影响已安装用户（商城条目本来就是 `blocked` + `external-only`），但**要让商城窗口里重新出现一条 `compatible`
    命中，得先实测上游新版再把结果写进声明**；没测过就不要为了凑窗口凭空标 `compatible`。
  规则：**窗口内 ≥1 条 `compatible` 即可**；`approved` 条目三者全非 `compatible` 会转 `unlisted`。
- **声明写在 `package.json` 的 `dsh.compatibility`**（`dsh` 范围字符串 + `dshReleases` 逐版本 + `dshOperations` 逐版本
  `install/start/uninstall/rollback`，值 `passed|failed|unknown`）。这是 **store 专有**字段：上游
  `@deepseek-ai/dsh-package-manifest` 的 `DshManifest` 里没有 `compatibility`，上游也不解析它。
  ⚠️ **绝不能用 `peerDependencies` 里的 `@deepseek-ai/dsh` 范围声明兼容**：上游 `dsh-app-boot` 的
  `evaluatePluginCompatibility` 会据此判定，不满足就**跳过整个 bundle**（`>=0.1.5` 对 `0.1.5-rc.3` 为假）。
- 复现工具：`.debug/dsh-store/`（对方策略源码副本 + `probe-exact.mjs` 逐文件跑信号 + `probe-window.mjs` 算窗口 +
  `verify-manifest.mjs` 用对方函数校验本仓库 manifest）。**不入库**。
- 顺带发现：商城条目名/分类是错的（「用量统计看板（DSH Catppuccin）」/ `experimental`，应为 themes），
  他们的本地化把 stats line 误读成了用量看板。
- 若要真正上架：提交 `lib/` 构建产物（去掉 `prepare`）+ 去 DSH-Store 提 PR 申请 `user-reviewed`（人工通道），
  并接受对方「高权限项目可能仍需保持 guarded」的判定。


## 插件样式安装契约（`0.2.3-alpha.1` 起改写，2026-11-23 实测）

> 只有动 `tsdown.client.ts` / `web-platform.ts` / 自建 client bundle 时才需要读这一节。

上游把「客户端插件的样式怎么进页面」从**插件自己注入 `<style>`** 换成了**框架按 `meta().stylesheets` 统一安装**。
判据（全量客户端代码，rc.3 vs alpha.2）：

| 判据 | ≤ `0.2.2-rc.5` | ≥ `0.2.3-alpha.1` |
|---|---|---|
| `data-plugin-css` / `dataset.pluginCss` | **199** 处 | **0** 处 |
| `meta().stylesheets` | 1 处 | **74** 处 |
| loader 的 `claimStyles` / `untaggedStyles` / `removeOwnedStyles` | 有（跑完 factory 后认领新出现、无标记的 `<style>`） | **全部删除** |
| 谁来装 | loader 认领 + 插件自注入 | `dsh-client-ui-renderer` 的 `DocumentStyles`：遍历 `activeRecords()`，只读 `record.meta().stylesheets`，创建 `style[data-plugin][data-path]` 并按依赖序 `insertBefore` 排序 |

**我们的产物仍是老写法（`tag.dataset.pluginCss = tagId`），在 alpha.2 上依然生效。** 三条实测支撑：

1. `DocumentStyles.refresh()` 只删 `this.records` 里**自己创建的**元素；全量 alpha.2 代码里
   `style[data-plugin]` / `data-plugin-css` 选择器**零命中** ⇒ 没有任何清理器会扫掉我们的标签。
2. loader 的 `register()` 对 `registration.meta === undefined` 直接放行，`stylesOf()` 返回空表，不报错不警告。
3. CSS module 哈希算法没变（三版上游 preset 都是 `cssModules: { pattern: '[hash]_[local]' }`）——
   我们 `ENwVOG_row` 与宿主 `wSkVaW_composerSeat` 同形。

⇒ **是「能跑但用的是旧契约」，不是「坏了」。** 迁到 `meta().stylesheets` 的收益是宿主按依赖序安装 +
卸载自动回收（我们本来就没做卸载回收，行为等同）。**等 `0.2.3` 进 `latest` 再迁，别在 alpha 上改构建产物。**

⚠️ 别把「类名格式变化」读成「我们的类名变了」：上游 `0.2.3-alpha.1` 的发布说明确实写了
「CSS Modules 类名格式变化」，但实测**哈希 pattern 未变**、我们依赖的座位类名（`composerSeat` / `sidebarCol` /
`dock` / `tabLabel` / `bubbleWidth` / `overlayAnchor` / `searchButton` 及 `P3OORG` 家族）**逐项在位**。
变了的是「谁来安装样式」。审计全文见 `docs/issue-0.2.2-rc.5-0.2.3-alpha.2-adaptation-audit.md` §5。


## 本机测量资产（真页 A/B 与面积账）

### 真机验证某个具体 DSH 版本（2026-09-24 打通，issue #15 用过）

社区桌面壳（`D:\PROGRAM\DSH`）**不自带 DSH**：它按版本把运行时下到
`%APPDATA%\DSH\data\versions\<ver>\node_modules\@deepseek-ai\`（该目录**自带整套 0.1.7 包 + schemastery 3.18.4**），
`%APPDATA%\DSH\data\config.json` 的 `versions` 列出已装版本。所以「验证 0.1.7」不需要动全局 CLI（那里还是 0.1.5-rc.2）：

```bash
V="C:/Users/<you>/AppData/Roaming/DSH/data/versions/0.1.7-rc.1/node_modules/@deepseek-ai/dsh/lib/bin.js"
node "$V" --version                                              # 0.1.7-rc.1
node "$V" plugin --profile web add @nonamelego/dsh-catppuccin@beta
node "$V" --profile web --no-open --port 19411                   # 前台跑，token 在 stdout 的 URL 里
```

- **host 侧**：插件 host 半区日志只走 stdout（`console.info/warn`），直接在启动日志里 grep。
- **client 侧**（`pending (waiting for service: …)` 这类）**只在浏览器控制台**，stdout 看不到 ⇒ 必须起页面。
- 起页面：Playwright + **系统 Chrome**（`C:/Program Files/Google/Chrome/Application/chrome.exe`，无需下载浏览器），
  `NODE_PATH="$APPDATA/npm/node_modules/@playwright/cli/node_modules"`，**必须加 `args:['--no-proxy-server']`**
  ——本机沙箱有 `HTTP_PROXY=127.0.0.1:1793`，localhost 请求会被代理吃掉（报 502/连接被拒）。
- ⚠️ **别用 `(node ... &)` 起宿主**：Bash 调用结束时进程会被清掉，日志为空。要长期存活就用后台任务方式起（前台 node 包在后台任务里）。
- 落盘位置（0.1.7 新 seam）＝ `$DSH_HOME/profiles/<profile>/cordis.patch.yml` 里该条目的 `config:`
  ——改一个旋钮后 `grep -A13 'id: dsh-catppuccin'` 就能确认写通。

- **官方桌面壳也能直接驱动（2026-10-21 打通，⑤ / #29 的真机测量就是这么做出来的）**：
  `env -u ELECTRON_RUN_AS_NODE -u NODE_OPTIONS "D:/PROGRAM/DeepSeek Harness/DeepSeek Harness.exe" --remote-debugging-port=9222`
  ⇒ `curl --noproxy '*' http://127.0.0.1:9222/json/list` 拿到 `dsh-app://app/` 的 `webSocketDebuggerUrl`，
  再用 `Runtime.evaluate` 在真页面里跑探针。⚠️ **坑**：agent shell 常带着 `ELECTRON_RUN_AS_NODE=1`
  （WorkBuddy 自己的 Electron 运行时会把该变量传下去），不清掉 exe 会被当 node 跑，报
  `bad option: --remote-debugging-port` 并立即退出 —— `docs/issue-24-switch-flicker.md` 曾据此误判
  「壳从工具上下文拉不起来」。现成资产：`.debug/frame-audit/cdp-run.cjs`（Node 22 内置 fetch + WebSocket，
  无依赖，用法 `node cdp-run.cjs <探针.js>`）+ `probe-header-width.js` / `probe-drag-recompute.js`。
  桌面壳的 `desktop` profile 已 `link:` 本仓库 ⇒ 改完 `pnpm build` 重启壳即生效，不需要改 `cordis.patch.yml`。

- **配置真源**（版本相关，issue #15 起）：**≤ 0.1.6-alpha.2** 是 `~/.dsh/settings.yaml` 的 `catppuccin:` 段（插件 `installSection` 注册的命名空间）；**≥ 0.1.7-alpha.1** 改成 profile patch `$DSH_HOME/profiles/<profile>/cordis.patch.yml` 里 `dsh-catppuccin` 条目的 `config:`，即插件 volatile `Config` 表单，Client 用 `ctx.configForms.get('dsh-catppuccin')` 读写——表单 ns **就是 profile 条目 id**，与 `cordis.patch.yml` 的 insert id 是硬契约（`CATPPUCCIN_ENTRY_ID`，有断言钉住）。两套 seam 由 `src/client/state-sync.ts` 的通道适配层同时支持，**任何一侧都不能写进硬依赖 `inject`**（写进去会在另一侧永久 pending，这就是 #15 的现象）。`~/.dsh/catppuccin-state.json` 自 0.5.0 起只是**一次性迁移源、此后不再跟踪**（2026-09-24 复核：该文件与 `settings.yaml.imported` 的 `glass.brightness` **都是 `50`**，与 `DEFAULT_GLASS.brightness` 一致——早先记的「真值 100」自 9-21 起已不成立；引用旧文件仍会误导，因为它不含 `updateChannel` / `shikiStyle` 等后加字段）——引用旧文件会把玻璃参数写错。方案与实测判定见 `docs/issue-15-settings-seam-0.1.7.md`。
- **起 GUI**：`node <npm>/node_modules/@deepseek-ai/dsh/lib/bin.js web --no-open`（**token 在 `dsh web` 的 stdout**——`%TEMP%\dsh-web.log` 会过期，引用它会让浏览器/探针打开一个 401 空白页；`dsh web` 默认会弹浏览器，加 `--no-open`）。
- **探针目录**（**未入库**；原在 `D:\Vibe-Coding\.cache\glass-blur-probes\`，**2026-09-24 复核：已随缓存清理丢失**，需要再做测量时按下列用途重建）：`area.cjs`（面积账：4px 栅格取**可见面积并集** + compat 选择器模拟）、`uniform.cjs`（判定「填充变了」还是「文字重栅格化」）、`diag2.cjs`（稳定性 / 合成栈 / 注入是否生效）、`bubble.cjs`、`real.cjs`、`probe12.cjs`、`probe-ground.cjs`、`gpuverify.cjs`（负结果）。入库的同类证据只剩 `.debug/compat-probe.mjs`（交叉版本 seam 探针，8 组判定）与 `.debug/probe-017.cjs`（真机 0.1.7 探针）。
- **跑法**：`NODE_PATH="$APPDATA/npm/node_modules/@playwright/cli/node_modules" node <x>.cjs <token>`——必须 `.cjs` / `require`（`NODE_PATH` 只对 CJS 生效），Chromium 显式给 `executablePath = %LOCALAPPDATA%\ms-playwright\chromium-1228\chrome-win64\chrome.exe`。
- **三条硬要求**：① **噪声底线先收敛**（轮询到两张连续截图完全一致再测；首轮 UNSTABLE 时的数字不可引用，本轮首轮 2.79% 就这么来的）；② **A/B 双向显式注入**并核对 `getComputedStyle` 实际值（本机装的可能还是旧版，只注入一侧等于测空气）；③ **控制项必须 DIFFERS**（把地面换成高对比条纹，差异必须巨大），否则全零的 A/B 什么都没证明。
- **已知无效方向，别再花时间**：**「占用率」不能靠 trace 的时间自证**——headful + CDP trace（`devtools.timeline,cc,gpu`）在 6s 滚动负载下 blur 开/关的 composite 时间差落在噪声里（3178 vs 3254 ms，同配置漂移 50 ms），负载已把合成管线压满；报告人测的占用率在本机不可复现。（另：`Tracing.start` 后必须 `Tracing.end`，否则 `tracingComplete` 不触发、下一次 start 会报 "already been started"。）

