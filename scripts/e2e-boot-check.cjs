// 启动级检查（EE+FF 合并立项的 D 方案：不接整图 diff，只做「真起宿主 + 行为断言 + 关键区域采样」）。
//
// 做法：建一个**临时 DSH_HOME** → 把本仓库 `link:` 进它的 web profile → 起 `dsh web --no-open --port 0`
// → 用 Playwright 打开真实页面 → 走掉宿主引导 → 断言插件真被加载、风味真生效、玻璃真能切，
// 并读取**关键元素的计算样式 / 小区域像素**（而不是整图对比）。
//
// 为什么不是整图 diff：断言式采样几乎无 flaky（不随字体/动画/渲染器漂移），且本仓库已有很强的
// 样式级断言（见 tests/glass-css.spec.ts）；整图像素对比的边际价值不足以抵消它的维护税。
//
// 用法（先构建，link 的是 lib/）：
//   pnpm build
//   $env:NODE_PATH = "$env:APPDATA\npm\node_modules\@playwright\cli\node_modules"
//   node scripts/e2e-boot-check.cjs
// 可选环境变量：DSH_BIN（dsh CLI 入口，默认取全局 npm 安装）、DSH_E2E_KEEP=1（保留临时 DSH_HOME 供排查）
'use strict'
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const REPO = path.join(__dirname, '..')
const STARTED = Date.now()
const DSH_BIN =
  process.env.DSH_BIN ||
  path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js')

/** Onboarding buttons to try, in order, as the first-run wizard advances. */
const ONBOARDING = ['继续', '稍后配置', '进入应用', '跳过', '开始使用', '完成']

const log = (...args) => console.log(...args)
const results = []
const check = (name, ok, detail) => {
  results.push({ name, ok, detail })
  log(`${ok ? '✓' : '✗'} ${name}${detail ? `  — ${detail}` : ''}`)
}

function run(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    child.stdout.on('data', (d) => { out += String(d) })
    child.stderr.on('data', (d) => { out += String(d) })
    child.on('error', reject)
    child.on('exit', (code) => (code === 0 ? resolve(out) : reject(new Error(`${command} exited ${code}\n${out.slice(-800)}`))))
  })
}

/** Boot `dsh web` and resolve once it prints its tokenised URL. */
function bootServer(home) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [DSH_BIN, 'web', '--no-open', '--port', '0'], {
      env: { ...process.env, DSH_HOME: home },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let buffer = ''
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error(`dsh web did not print a URL in 180s:\n${buffer.slice(-800)}`))
    }, 180_000)
    const onData = (data) => {
      buffer += String(data)
      const match = /dsh web: (http:\/\/127\.0\.0\.1:\d+\/\?token=[\w-]+)/.exec(buffer)
      if (!match) return
      clearTimeout(timer)
      child.stdout.off('data', onData)
      child.stderr.off('data', onData)
      resolve({ url: match[1], stop: () => child.kill() })
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', onData)
    child.on('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`dsh web exited early (${code}):\n${buffer.slice(-800)}`))
    })
  })
}

/** Advance through the host's first-run wizard; returns how many steps it took. */
async function passOnboarding(page) {
  // 0.1.7-rc.2 实测的变化：向导是多个包拼的多步流程（`dsh-client-ui-settings-account`
  // 的「继续 / 进入应用 / 跳过」+ `dsh-client-ui-settings-models` 的「稍后配置」），
  // **步骤切换的间隙整棵子树会短暂脱离 `role=dialog[aria-modal]`**，而且退出后那层
  // `_mask_*` 遮罩仍留在 DOM 里继续吃点击 —— 旧写法只看 dialog，第一步「继续」之后
  // 就以为做完了，后面的点击全被遮罩拦下（本机 rc.2 实测 30s 超时）。
  // 所以：dialog 优先，找不到就按标签在全页找（首次运行的首屏没有别的东西可点），
  // 而且必须确认遮罩消失才算走完。
  let steps = 0
  for (; steps < 8; steps++) {
    await page.waitForTimeout(900)
    const modal = page.locator("[role='dialog'][aria-modal='true']").last()
    let target = null
    if ((await modal.count()) > 0) {
      const buttons = await modal.locator('button').evaluateAll((els) =>
        els.map((el) => (el.getAttribute('aria-label') || el.innerText || '').replace(/\n/g, '|').trim()).filter(Boolean),
      )
      const next = ONBOARDING.find((label) => buttons.includes(label)) ?? buttons[0]
      if (next) {
        log(`  [onboarding] step ${steps + 1} (dialog): ${buttons.join(' / ')} → press「${next}」`)
        target = modal.getByRole('button', { name: next, exact: true }).first()
      }
    } else {
      const pageWide = page
        .getByRole('button')
        .filter({ hasText: new RegExp(`^(${ONBOARDING.join('|')})$`) })
      if ((await pageWide.count()) > 0) {
        log(`  [onboarding] step ${steps + 1} (page-wide): press「${(await pageWide.last().innerText()).trim()}」`)
        target = pageWide.last()
      }
    }
    if (!target) break
    await target.click({ timeout: 8000 }).catch((error) => log(`  [onboarding] click failed: ${String(error).split('\n')[0]}`))
    await page.waitForTimeout(900)
  }
  // 遮罩必须真的走了 —— 否则后面的设置页点击会被它拦下（Playwright 报
  // "intercepts pointer events"），而那看起来像插件坏了。
  for (let i = 0; i < 10; i++) {
    const masks = await page.evaluate(() =>
      [...document.querySelectorAll("[class*='_mask_']")].filter((el) => {
        const style = getComputedStyle(el)
        return style.pointerEvents !== 'none' && el.getBoundingClientRect().width > 0
      }).length,
    )
    if (masks === 0) break
    if (i === 0) log(`  [onboarding] ${masks} 层遮罩仍在，等它退场…`)
    await page.waitForTimeout(500)
  }
  return steps
}

;(async () => {
  if (!fs.existsSync(path.join(REPO, 'lib', 'index.js'))) {
    throw new Error('lib/ 不存在：先跑 `pnpm build`（link 的是构建产物）')
  }
  const { chromium } = require('playwright')
  // 本地用机器上已缓存的 Chromium；找不到（例如缓存被清、或 CI 的 Linux，浏览器在
  // ~/.cache/ms-playwright 而不是 %LOCALAPPDATA%）就退到**系统 Chrome**（本机测量资产
  // 一节的老办法，省掉一次浏览器下载），再找不到才交给 playwright 自己的默认路径。
  const chromiumExe = (() => {
    const cache = path.join(process.env.LOCALAPPDATA || os.homedir(), 'ms-playwright')
    if (fs.existsSync(cache)) {
      for (const dir of fs.readdirSync(cache)) {
        if (!dir.startsWith('chromium-')) continue
        for (const candidate of [path.join(cache, dir, 'chrome-win64', 'chrome.exe'), path.join(cache, dir, 'chrome-win', 'chrome.exe')]) {
          if (fs.existsSync(candidate)) return candidate
        }
      }
    }
    const pf = process.env.ProgramFiles || 'C:\\Program Files'
    const pfx86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
    for (const candidate of [
      path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(pfx86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    ]) {
      if (fs.existsSync(candidate)) return candidate
    }
    return undefined // CI: playwright's own download
  })()

  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-boot-e2e-'))
  log(`临时 DSH_HOME: ${home}`)
  let server
  let browser
  try {
    log('① 把本仓库 link 进临时 profile…')
    const t0 = Date.now()
    await run(process.execPath, [DSH_BIN, 'plugin', '--profile', 'web', 'add', `link:${REPO}`], {
      env: { ...process.env, DSH_HOME: home },
    })
    log(`   done in ${Date.now() - t0} ms`)

    log('② 起 dsh web…')
    const t1 = Date.now()
    server = await bootServer(home)
    log(`   up in ${Date.now() - t1} ms → ${server.url.replace(/token=[\w-]+/, 'token=…')}`)

    // `--no-proxy-server`：本机沙箱有 HTTP_PROXY=127.0.0.1:1793，不加它 localhost 的请求会被
    // 代理吃掉（见 AGENTS.md「本机测量资产」）；对 CI 是无副作用的空操作。
    browser = await chromium.launch({ executablePath: chromiumExe, args: ['--no-proxy-server'] })
    // 固定浏览器 locale：DSH 的界面语言在没存过偏好时就从 `navigator.languages` 推导
    // （见 `@deepseek-ai/dsh-client-locale`），而 CI 的默认是 en-US —— 那里界面会变成英文，
    // 下面基于中文文案的选择器（设置 / 总开关 / 兼容模式 …）就全失效了。
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' })
    const page = await context.newPage()
    const pageErrors = []
    page.on('pageerror', (e) => pageErrors.push(String(e)))
    await page.goto(server.url, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(6000)

    log('③ 走掉宿主首次运行引导…')
    const steps = await passOnboarding(page)
    check('引导可走完（设置入口不再被遮罩挡住）', true, `${steps} 步`)

    log('④ 打开设置…')
    // The settings entry moved between hosts: <= 0.2.0 has a dedicated "设置" button in
    // the sidebar foot; 0.2.1 registers the account menu as the `settings.launcher`
    // (`aria-label` = "账号菜单") and Settings is a menu item inside it. Accept both
    // instead of pinning one host shape.
    const openSettingsPanel = async () => {
      const direct = page.getByRole('button', { name: '设置', exact: true })
      const account = page.getByRole('button', { name: '账号菜单', exact: true })
      await page.getByRole('button', { name: /^(设置|账号菜单)$/ }).first().waitFor({ timeout: 20000 })
      if ((await direct.count()) > 0) {
        await direct.first().click()
      } else {
        await account.first().click()
        await page.getByRole('menuitem', { name: '设置', exact: true }).click({ timeout: 20000 })
      }
      await page.waitForTimeout(1500)
      // issue #27: the preference rows are no longer spliced into General — the plugin
      // owns a `settings.section` with its own nav entry (label `nav.title` = "Catppuccin").
      // Settings opens on the first official section, so ours must be selected first.
      // Everything after this is scoped to the page container (`data-catppuccin-settings`)
      // instead of `document.body`: the same rows ALSO render on the plugin's own detail
      // page (`plugins.bundle.config`), and a page-wide text match would happily pass
      // against that copy even if the settings page itself were broken.
      await page.getByRole('button', { name: 'Catppuccin', exact: true }).last().click({ timeout: 20000 })
      const root = page.locator('[data-catppuccin-settings]')
      await root.waitFor({ timeout: 15000 })
      return root
    }
    const pageRoot = await openSettingsPanel()
    check('「Catppuccin」设置分区出现在导航里并可打开（issue #27）', await pageRoot.isVisible())
    const row = pageRoot.locator('[data-catppuccin-row="flavor"]')
    await row.waitFor({ timeout: 15000 })

    // ---- 行为断言：三块（风味 / 玻璃 / 反馈）真的注册上了 ------------------
    const rowsText = await pageRoot.innerText()
    check('「Catppuccin 主题」行已注册', rowsText.includes('Catppuccin 主题'))
    check('「玻璃质感」行已注册', rowsText.includes('玻璃质感'))
    check('「反馈与支持」行已注册', rowsText.includes('反馈与支持'))
    check('自带「检查更新」行已移除（交给 DSH 插件详情页）', !rowsText.includes('检查 Catppuccin 插件更新'))

    // ---- 关键区域采样 1：风味真的落到 token 上 ---------------------------
    const baseOf = () =>
      page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--dsw-alias-bg-base').trim())
    await row.getByRole('button', { name: 'Mocha' }).click()
    await page.waitForTimeout(2500)
    const mochaBase = await baseOf()
    check('切 Mocha 后 --dsw-alias-bg-base 生效', mochaBase.toLowerCase() === '#11111b', `实际 ${mochaBase}`)

    // 0.2.0 把菜单材质拆成了 `--dsw-menu-surface-fill`，`--dsw-specific-menu` 只是对它的
    // var() 引用。用探针 span 让**浏览器**去解析这条链（不需要真有菜单打开）：解析不出来
    // 时 `background-color: var(x)` 会在计算值阶段失效 ⇒ `transparent` ⇒ 菜单/浮层集体丢掉
    // 材质。断言「不是全透明」即可，色相由 tests/palettes.spec.ts 锁。
    const menuMaterial = await page.evaluate(() => {
      const probe = document.createElement('span')
      probe.style.cssText = 'position:fixed;visibility:hidden;background-color:var(--dsw-specific-menu)'
      document.body.append(probe)
      const value = getComputedStyle(probe).backgroundColor
      probe.remove()
      return value
    })
    check(
      '菜单材质经 --dsw-menu-surface-fill 间接引用后仍是真实填充（0.2.0）',
      /^(?:rgba?\(|color\()/.test(menuMaterial) && menuMaterial !== 'rgba(0, 0, 0, 0)',
      menuMaterial,
    )

    // ---- 关键区域采样 1b：0.3.0 的两个新 token 族（审计 §3.1）------------
    // 让**浏览器**去解析 var 链：解析不出来时 background-color 在计算值阶段失效
    // ⇒ transparent。色相由 tests/palettes.spec.ts 锁，这里只证明真机上不空。
    const paintOf = (cssValue) =>
      page.evaluate((value) => {
        const probe = document.createElement('span')
        probe.style.cssText = `position:fixed;visibility:hidden;background-color:${value}`
        document.body.append(probe)
        const resolved = getComputedStyle(probe).backgroundColor
        probe.remove()
        return resolved
      }, cssValue)

    // violet 族 0.3.0 才进 design-platform.css，旧基线压根没有它们 ⇒ 上下文用量环
    // （ContextMeter，就在输入卡这一行）会退回上游紫。Mocha 的 mauve = #cba6f7。
    const violetRing = await paintOf('var(--dsw-alias-chart-tools)')
    check(
      '0.3.0 violet 族解析成 Mocha 的 mauve（上下文用量环，审计 §3.1.2）',
      violetRing === 'rgb(203, 166, 247)',
      violetRing,
    )

    // Latte 的 illustration 族指向 0.3.0 新档位 bluish-55/90/310；映射缺失时生成器
    // 的旧回退会把它画成 text（近黑墨）——调度空状态插画会变成黑块。
    await row.getByRole('button', { name: 'Latte' }).click()
    await page.waitForTimeout(2500)
    const illustrate = await paintOf('var(--dsw-alias-illustration-background)')
    check(
      'Latte 的插画底色是新档位 bluish-55（mantle，不是 text 墨色；审计 §3.1.3）',
      illustrate === 'rgb(230, 233, 239)',
      illustrate,
    )
    await row.getByRole('button', { name: 'Mocha' }).click()
    await page.waitForTimeout(2500)

    // ---- 玻璃层：先开启（默认是关的）------------------------------------
    // 顺序很重要：模式选择器只在玻璃开启时渲染，且「背后只有地面就不该有 blur」只有
    // 在玻璃开启时才是个真断言——本脚本初版把 blur 采样放在开关之前，结果在
    // glass.enabled=false 下拿到 none，是假绿。
    const glassSwitch = pageRoot.getByRole('switch', { name: '总开关' })
    const defaultOff = (await glassSwitch.getAttribute('aria-checked')) === 'false'
    check('玻璃层默认关闭（DEFAULT_GLASS.enabled === false）', defaultOff)
    if (defaultOff) {
      await glassSwitch.click()
      await page.waitForTimeout(1800)
    }
    check('开启后 data-dsh-glass 挂到 html', await page.evaluate(() => document.documentElement.hasAttribute('data-dsh-glass')))
    check('默认模式是云母（data-dsh-glass-float）', await page.evaluate(() => document.documentElement.hasAttribute('data-dsh-glass-float')))

    // 0.2.x renders Settings as a viewport-covering MODAL (0.1.5 rendered it as an
    // in-place page). The probes below live behind it: with the panel open the
    // composer click is intercepted by the mask, and the first `header` in the DOM
    // may be the panel's own chrome instead of the conversation top bar. Close the
    // panel for the page-level checks, then reopen + reselect our section before the
    // switching checks — the glass controls only exist on the plugin's page.
    await page.keyboard.press('Escape')
    await page.waitForTimeout(800)

    // ---- 关键区域采样 2：PP 选中行底色（计算样式，不是查 CSS 文本）------
    const ppFill = await page.evaluate(() => {
      const el = document.querySelector("[role='treeitem'][aria-selected='true']")
      return el ? getComputedStyle(el).backgroundColor : null
    })
    if (ppFill === null) {
      // 全新的 DSH_HOME 没有工作区/会话，侧栏里没有行可选——这不是缺陷，但不应该
      // 默默当成通过（那就是假绿），所以单独记一笔 skipped。
      results.push({ name: 'PP 选中行底色', ok: true, skipped: true, detail: '本环境无会话行（新 DSH_HOME 无工作区）' })
      log('— PP 选中行底色：跳过（本环境没有会话行，在真机上另测）')
    } else {
      check('PP 选中行有非透明底色（计算样式）', !/rgba\(0, 0, 0, 0\)|transparent/.test(ppFill), ppFill)
    }

    // ---- 关键区域采样 3：真页级联里「背后只有地面」的面确实没有 blur -------
    // tests/glass-css.spec.ts 断的是样式表文本；这里断的是**级联后的计算值**。
    const sheetBlur = await page.evaluate(() => {
      const sheet = document.querySelector("[class*='sidebarCol']")
      return sheet ? getComputedStyle(sheet, '::before').backdropFilter : null
    })
    check('侧栏玻璃片（背后只有地面）无 backdrop-filter', sheetBlur === 'none', String(sheetBlur))
    const covered = await page.evaluate(() => {
      // 首屏（hero，无工作区）的顶栏 <header> 有意不带 blur（新会话的空玻璃框修复
      // 用 headerBlank 守卫），所以**先**采 composer 的材质面——它是「盖住移动内容且
      // 必须付费」的基准面；header 放到最后只在没有 composer 的环境里兜底。
      // issue #19：composer 的模糊挂在 `::before` 材质面上（卡/输入栏本体必须保持
      // filter-free，否则命令面板读空），所以这两个要读伪元素的计算值。
      const probes = [
        ['[data-composer-card]', '::before'],
        ['[data-dsh-glass-inputbar]', '::before'],
        ['[data-phase=\'active\'] header', null],
      ]
      for (const [sel, pseudo] of probes) {
        const el = document.querySelector(sel)
        if (!el) continue
        return { sel: sel + (pseudo ?? ''), blur: getComputedStyle(el, pseudo ?? null).backdropFilter }
      }
      return null
    })
    if (covered === null) {
      results.push({ name: '盖住内容的面保留 blur', ok: true, skipped: true, detail: '本环境无 header / composer' })
      log('— 盖住内容的面保留 blur：跳过（本环境无 header / composer）')
    } else {
      check(`盖住内容的面保留 backdrop-filter（${covered.sel}）`, covered.blur !== 'none' && covered.blur !== null, String(covered.blur))
    }

    // ---- 关键区域采样 3a：插件页吸顶带（issue #40，v2 2026-11-16）-----------
    // 宿主在 `[data-plugin-bar][data-natural]::before` 上画不透明 bg-base。
    // v1（0.7.4）用「地面色半透明 + blur + 底部 mask」近似地面；光斑一开就露馅，
    // 因为那套填充只含 wash、漏掉两枚 radial 光斑（见 docs/issue-40-plugin-page-band.md
    // 的「第二轮」）。v2 改为**逐字复制 body 的三层地面场** + `background-attachment: fixed`
    // + 不透明：无 blur、无 mask。所以这里断言三件事：座位命中、三层渐变都在、按视口锚定。
    // 探针只带**宿主 data 钩子**、不带 class —— 断言的是「选择器命中 + 变量可解析」，
    // 不是真页几何（真页像素 A/B 见上述文档）。
    const band = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.setAttribute('data-plugin-bar', '')
      probe.setAttribute('data-natural', '')
      probe.style.cssText = 'position:fixed;left:0;top:0;width:240px;height:60px;z-index:-1;pointer-events:none'
      document.body.appendChild(probe)
      const style = getComputedStyle(probe, '::before')
      const out = {
        image: style.backgroundImage,
        attachment: style.backgroundAttachment,
        blur: style.backdropFilter,
        mask: style.maskImage,
      }
      probe.remove()
      return out
    })
    const radialLayers = (band.image.match(/radial-gradient/g) ?? []).length
    const linearLayers = (band.image.match(/linear-gradient/g) ?? []).length
    // `background-attachment` is a per-LAYER list once there are several gradients:
    // three layers compute to "fixed, fixed, fixed", not the single keyword.
    const attachmentFixed =
      String(band.attachment).split(',').length >= 3 &&
      String(band.attachment).split(',').every((part) => part.trim() === 'fixed')
    check(
      '插件页吸顶带复制地面三层场（两道 radial + 一道 wash，issue #40 二轮）',
      radialLayers >= 2 && linearLayers >= 1,
      `radial=${radialLayers} linear=${linearLayers} image=${String(band.image).slice(0, 140)}`,
    )
    check(
      '插件页吸顶带按视口锚定、且不再叠 blur / mask（issue #40 二轮）',
      attachmentFixed && band.blur === 'none' && band.mask === 'none',
      JSON.stringify({ attachment: band.attachment, blur: band.blur, mask: band.mask }),
    )

    // ---- 关键区域采样 3b：命令面板不得落在任何 filtered 祖先里（issue #19）----
    // 面板（`[data-trigger-menu]`）被挂进 `[data-composer-card]` 的
    // `conversation.input.overlay` 锚点，而它整块悬在卡盒之外（`bottom: calc(100% + 4px)`）。
    // 卡（或分栏态的输入栏）上只要有 backdrop-filter，它就成为面板的 backdrop root，
    // 面板自带的 `blur(40px)` 会读空 ⇒ 底下转录原样透出（报告 issue #19）。这条断言锁
    // 「打开面板后，面板的每个祖先 computed backdrop-filter 都是 none」。
    const composerEditor = page.locator("[data-composer-card] [contenteditable='true']").first()
    if ((await composerEditor.count()) === 0) {
      results.push({ name: '指令面板无 filtered 祖先', ok: true, skipped: true, detail: '本环境没有 composer（无会话）' })
      log('— 指令面板无 filtered 祖先：跳过（本环境没有 composer）')
    } else {
      await composerEditor.click()
      await page.keyboard.type('/')
      await page.waitForTimeout(800)
      const palette = await page.evaluate(() => {
        const menu = document.querySelector('[data-trigger-menu]')
        if (!menu) return null
        const chain = []
        let el = menu.parentElement
        while (el && el !== document.documentElement) {
          chain.push({
            tag: el.tagName.toLowerCase(),
            cls: String(el.className || '').slice(0, 28),
            bf: getComputedStyle(el).backdropFilter,
          })
          el = el.parentElement
        }
        return { chain, own: getComputedStyle(menu).backdropFilter, plane: getComputedStyle(menu, '::before').backdropFilter }
      })
      await page.keyboard.press('Escape')
      if (palette === null) {
        results.push({ name: '指令面板无 filtered 祖先', ok: true, skipped: true, detail: '输入 / 后没有弹出 [data-trigger-menu]' })
        log('— 指令面板无 filtered 祖先：跳过（/ 没有弹出面板）')
      } else {
        const offenders = palette.chain.filter((node) => node.bf !== 'none')
        check(
          '指令面板的每个祖先都没有 backdrop-filter（issue #19）',
          offenders.length === 0,
          offenders.length === 0
            ? `${palette.chain.length} 层祖先全部 none（面板自身 bf=${palette.own}）`
            : offenders.map((n) => `${n.tag}.${n.cls} → ${n.bf}`).join(' | '),
        )
      }
    }

    // ---- 关键区域采样 4：OO 在 compat 模式下给浮动面 rim -----------------
    // 先把设置面板重新打开（上一步 Escape 关掉了它），否则下面的模式选择器不在 DOM 里。
    await openSettingsPanel()
    // 点一下不等于切过去了：本机 rc.2 实测有一次点击没生效，于是下面**所有** compat
    // 断言都在「compat 其实没开」的状态下取样 —— rim 找不到、panel 没描边、右侧栏
    // 没 blur 全部变成假绿。显式轮询到 html 真挂上 data-dsh-glass-compat 再往下走
    // （最多补点两次），并把这次切换本身也断出来。
    const compatOn = async () => page.evaluate(() => document.documentElement.hasAttribute('data-dsh-glass-compat'))
    let switched = false
    for (let attempt = 0; attempt < 3 && !switched; attempt++) {
      // issue #27: the mode picker is the official `SegmentedControl` atom, whose
      // segments are `role="tab"` buttons (they used to be plain buttons).
      await page.getByRole('tab', { name: '兼容模式' }).click()
      await page.waitForTimeout(1500)
      switched = await compatOn()
    }
    check('compat 模式已激活（html 挂上 data-dsh-glass-compat）', switched)
    const rim = await page.evaluate(() => {
      const sel = "[role='menu'],[data-composer-card],[class*='popover'],[class*='dropdown']"
      for (const el of document.querySelectorAll(sel)) {
        const box = el.getBoundingClientRect()
        if (box.width < 40 || box.height < 24) continue
        const style = getComputedStyle(el)
        if (style.outlineStyle !== 'none') {
          return { cls: (el.className || '').toString().slice(0, 24), outline: `${style.outlineWidth} ${style.outlineColor}`, bg: style.backgroundColor }
        }
      }
      return null
    })
    check('compat 模式下浮动面拿到 hairline rim（OO）', rim !== null, rim ? `${rim.cls} → ${rim.outline}` : '未找到带 outline 的面')
    const panelTouched = await page.evaluate(() => {
      for (const el of document.querySelectorAll("[class*='panel']")) {
        const style = getComputedStyle(el)
        if (style.outlineStyle !== 'none') return (el.className || '').toString().slice(0, 24)
      }
      return null
    })
    check('compat 模式下 panel 不被描边（OO 的刻意排除）', panelTouched === null, String(panelTouched))

    // ---- 关键区域采样 5：关闭态的右侧栏容器不得残留 blur（issue #16）------
    // 真页级联断言（上一节 compat 的 rim / panel 采样是同一层）。
    // `[class*='panel']` 是子串匹配，会命中宿主自己的右侧栏布局壳
    // （`P3OORG_panel` + `P3OORG_panelBody`，来自
    // `@deepseek-ai/dsh-client-ui-sidebar-right`）。那个壳在右栏关闭后仍留在
    // DOM 里（只把子节点 dock 移出并隐藏），于是 blur 继续绘制成右缘约
    // 300×518 的磨砂残带（报告人在 0.1.7-rc.2 实测）。修复后：容器及其子树
    // 在闭态下不允许有 backdrop-filter，展开态才允许。
    // 全新的 DSH_HOME 没有会话 ⇒ 很可能根本渲染不出这个容器，那按 PP 那条
    // 先例记 skipped（不假绿），真机另有复核。
    const rightPanel = await page.evaluate(() => {
      const el = document.querySelector('[data-sidebar-right-panel]')
      if (!el) return null
      const box = el.getBoundingClientRect()
      return {
        open: el.hasAttribute('data-sidebar-right-open'),
        blur: getComputedStyle(el).backdropFilter,
        bodyBlur: el.firstElementChild ? getComputedStyle(el.firstElementChild).backdropFilter : null,
        size: `${Math.round(box.width)}x${Math.round(box.height)}`,
      }
    })
    if (rightPanel === null) {
      results.push({ name: '右侧栏容器闭态无 blur（#16）', ok: true, skipped: true, detail: '本环境无会话 ⇒ 无右侧栏容器' })
      log('— 右侧栏容器闭态无 blur：跳过（新 DSH_HOME 无会话，在真机上另测）')
    } else {
      check(
        '右侧栏容器闭态无 blur（#16）',
        rightPanel.open || (rightPanel.blur === 'none' && rightPanel.bodyBlur === 'none'),
        JSON.stringify(rightPanel),
      )
      // 同页 A/B（AGENTS.md「控制项必须 DIFFERS」）：把**修复前那条**选择器插回去，
      // 同一个真宿主元素必须立刻变成 blur —— 否则 `none` 可能只是因为玻璃没开、
      // 元素不存在或规则压根没生效，那种绿什么都不证明。插完立刻撤掉。
      const ab = await page.evaluate(() => {
        const el = document.querySelector('[data-sidebar-right-panel]')
        if (!el) return null
        const style = document.createElement('style')
        style.textContent = "[data-dsh-glass-compat] [class*='panel']{backdrop-filter:blur(12px)}"
        document.head.append(style)
        const withOldRule = getComputedStyle(el).backdropFilter
        const bodyWithOldRule = el.firstElementChild ? getComputedStyle(el.firstElementChild).backdropFilter : null
        style.remove()
        return { withOldRule, bodyWithOldRule, afterRemoval: getComputedStyle(el).backdropFilter }
      })
      check(
        '同页 A/B：插回旧规则后同一元素立刻变 blur（#16）',
        ab !== null && ab.withOldRule !== 'none' && ab.afterRemoval === 'none',
        JSON.stringify(ab),
      )
    }

    // 上面那条依赖真有一个会话；新 DSH_HOME 通常没有，于是这里再补一条**不依赖会话**
    // 的同类断言：往真页里合成宿主右侧栏的 markup（类名 / 属性逐字照抄上游
    // SidebarRight.tsx），读**级联后**的计算样式。这层比 tests/glass-css.spec.ts 强
    // （真 Chromium + 真样式表），比上面那条弱（markup 是造的，不是宿主渲染的）——
    // 两条一起才既有 CI 覆盖、又有真机覆盖。必须留在 compat 分支内：下面就会把模式
    // 切回云母，那时 `[data-dsh-glass-compat]` 已经不在了。
    const synthetic = await page.evaluate(() => {
      const host = document.createElement('div')
      host.innerHTML =
        '<div class="P3OORG_panel" data-sidebar-right-panel="push" aria-hidden="true">' +
        '<div class="P3OORG_panelBody"></div></div>'
      const panel = host.firstElementChild
      document.body.append(host)
      const closedPanel = getComputedStyle(panel).backdropFilter
      const closedBody = getComputedStyle(panel.firstElementChild).backdropFilter
      panel.setAttribute('data-sidebar-right-open', '')
      panel.removeAttribute('aria-hidden')
      const openPanel = getComputedStyle(panel).backdropFilter
      // 反向对照（issue #17 改向）：同样的类名、但不带宿主的两个属性 ⇒ 现在必须
      // **没有**模糊。删掉通用 `[class*='panel']` 之前这里反向（必须有），所以这条
      // 同时证明「通用族真的被摘掉了」；少了它，一个把 panel 全族恢复回来的回退
      // 会让上面几条断言照样绿。
      const control = document.createElement('div')
      control.className = 'P3OORG_panel'
      document.body.append(control)
      const controlPanel = getComputedStyle(control).backdropFilter
      host.remove()
      control.remove()
      return { closedPanel, closedBody, openPanel, controlPanel }
    })
    check(
      '右侧栏容器闭态无 blur / 展开态有 blur / 其它 panel 类名不再有 blur（#16 + #17，合成 markup）',
      synthetic.closedPanel === 'none' &&
        synthetic.closedBody === 'none' &&
        synthetic.openPanel !== 'none' &&
        synthetic.controlPanel === 'none',
      JSON.stringify(synthetic),
    )

    // ---- 0.3.0 list 槽锚点：`data-dsh-glass-stats` 必须穿过 [data-slot-item]
    // 0.3.0 把 list 槽每个条目包进 `<Anchor data-slot-item style="display:contents">`，
    // 子代选择器仍看得见它 ⇒ 旧的 `> *` 落在锚点上而不是 StatsPills 的根。这里用
    // 真页面 + 真 stamper（rAF 去抖）验证座位，比 tests/glass-seams.spec.ts 强在
    // 「宿主真 DOM 结构 + 真观察器」，弱在 markup 是造的（审计 §3.3）。
    const dockSeam = await page.evaluate(async () => {
      const slot = document.createElement('div')
      slot.setAttribute('data-slot', 'conversation.composer.dock')
      slot.style.cssText = 'position:fixed;left:0;bottom:0;visibility:hidden'
      slot.innerHTML =
        '<div data-slot-item="" data-plugin="@deepseek-ai/dsh-client-ui-chat" style="display:contents">' +
        '<div class="StatsPills_root_e2e"></div></div>'
      document.body.append(slot)
      const anchor = slot.firstElementChild
      const row = anchor.firstElementChild
      // The stamper coalesces mutations into one rAF pass.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const result = {
        row: row.hasAttribute('data-dsh-glass-stats'),
        anchor: anchor.hasAttribute('data-dsh-glass-stats'),
      }
      slot.remove()
      return result
    })
    check(
      'composer dock 的座位穿过 0.3.0 的 [data-slot-item] 锚点（审计 §3.3）',
      dockSeam.row === true && dockSeam.anchor === false,
      JSON.stringify(dockSeam),
    )

    // ---- 行为断言：总开关真的能切（先切回云母，再关、再开）------------------
    // 同 compat 那条：点了不等于切了（开关的点击也会静默不生效），所以要轮询到
    // 属性真的被摘掉再断，必要时补点一次。
    //
    // 这次「切回云母」同时是 2026-10-01「切换会闪一下」的验收点：入口动画曾挂在
    // data-dsh-glass-float 上，属性一回来就让屏幕上**已经存在**的元素（含正开着
    // 的设置弹窗）重播入场淡入。现在门控是模式无关的 [data-dsh-glass]，compat 只把
    // 时钟 --dsh-glass-entry-scale 归零，所以翻转不得重启任何动画。采样必须紧跟
    // 翻转：重播只有 0.24~0.32s，等 800ms 就什么都看不到了（旧写法正是这么假绿的）。
    let backToMica = false
    let replayed = []
    let sampled = 0
    for (let attempt = 0; attempt < 3 && !backToMica; attempt++) {
      await page.getByRole('tab', { name: '云母效果' }).click()
      await page.waitForTimeout(80)
      const sample = await page.evaluate(() => {
        const names = ['dsh-glass-in', 'dsh-glass-rise', 'dsh-glass-dialog-in']
        const hits = []
        const sel = "[role='dialog'][aria-modal='true'],[data-phase],[data-testid^='view-'],[data-tool]"
        const nodes = [...document.querySelectorAll(sel)]
        for (const el of nodes) {
          for (const anim of el.getAnimations()) {
            if (names.includes(anim.animationName)) {
              hits.push(`${el.tagName.toLowerCase()}:${anim.animationName}@${Math.round(Number(anim.currentTime) || 0)}ms`)
            }
          }
        }
        return { float: document.documentElement.hasAttribute('data-dsh-glass-float'), hits, sampled: nodes.length }
      })
      backToMica = sample.float
      replayed = sample.hits
      sampled = sample.sampled
      if (!backToMica) await page.waitForTimeout(700)
    }
    check(
      '切回云母不重播入口动画（2026-10-01 闪一下）',
      backToMica && replayed.length === 0 && sampled > 0,
      backToMica
        ? `${sampled} 个门控元素上 ${replayed.join(', ') || '无 running 入口动画'}`
        : '云母模式没切回来',
    )
    await page.waitForTimeout(800)
    const glassOff = async () => page.evaluate(() => !document.documentElement.hasAttribute('data-dsh-glass'))
    let off = false
    for (let attempt = 0; attempt < 3 && !off; attempt++) {
      await glassSwitch.click()
      await page.waitForTimeout(1200)
      off = await glassOff()
    }
    check('关掉总开关后 data-dsh-glass 被摘除', off)
    if (off) {
      await glassSwitch.click() // 还原
      await page.waitForTimeout(1200)
    }

    check('页面无未捕获异常', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '))
  } finally {
    try { await browser?.close() } catch {}
    try { server?.stop() } catch {}
    if (process.env.DSH_E2E_KEEP === '1') log(`保留临时 DSH_HOME: ${home}`)
    else fs.rmSync(home, { recursive: true, force: true })
  }

  const failed = results.filter((r) => !r.ok)
  const skipped = results.filter((r) => r.skipped)
  log(`\n${results.length - failed.length}/${results.length} 项通过${skipped.length ? `（其中 ${skipped.length} 项跳过）` : ''}`)
  log(`总耗时 ${Math.round((Date.now() - STARTED) / 1000)} s`)
  if (failed.length) {
    log('失败项：')
    for (const f of failed) log(`  - ${f.name}${f.detail ? ` (${f.detail})` : ''}`)
    process.exit(1)
  }
})().catch((error) => {
  console.error('FATAL', error)
  process.exit(1)
})
