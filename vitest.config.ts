import { fileURLToPath } from 'node:url'
import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

/**
 * Runtime alias for the official UI atom package.
 *
 * The real entry loads its whole atom set at module scope (katex / shiki langs /
 * mdast / anser / diff), none of which this repo depends on — the browser
 * resolves that module from the host's seed table instead. The stub keeps only
 * the DOM contract the rows are tested against; the TYPE surface still comes
 * from the real package, so `pnpm typecheck` keeps our usage honest.
 * See tests/stubs/primitives.tsx.
 */
const PRIMITIVES_STUB = fileURLToPath(new URL('./tests/stubs/primitives.tsx', import.meta.url))

export default defineConfig({
  plugins: [tsconfigPaths({
    projects: [
      './tsconfig.vitest.json',
    ],
  })],
  resolve: {
    alias: {
      '@deepseek-ai/dsh-client-ui-primitives': PRIMITIVES_STUB,
    },
  },
  test: {
    include: ['tests/**/*.spec.{ts,tsx}'],
    pool: 'forks',
    // 默认 10s 在本机满载时不够用：`tests/tui-themes.spec.ts` 的 `afterAll` 清临时目录
    // 偶发超时会把整轮 `pnpm test` 的退出码弄成非零（用例本身全绿，见 CHANGELOG 0.5.9「其他」）。
    hookTimeout: 60_000,
    // 覆盖率门禁（2026-12-10）。范围刻意只圈两个模块：`src/state.ts` 的 schema /
    // 迁移，与 `src/client/state-sync.ts` 的「本地改 → 防抖 → 写文档 → 回声采纳」收敛。
    // 历史上的 issue #31 / #38 都是「测试全绿、真机错」——缺陷恰好落在没有事件穿过的
    // 分支上（见 AGENTS.md「已实现 ≠ 接线正确」），全仓库一刀切阈值只会逼出一堆
    // 无意义的断言，所以只对这两处设线。
    coverage: {
      provider: 'v8',
      include: ['src/state.ts', 'src/client/state-sync.ts'],
      reporter: ['text'],
      // 实测（2026-12-10 全量跑）：state.ts 100/100/100/100，state-sync.ts
      // 97.72/94/97.05/98.64。阈值取在实测下面一点点：够拦住「新增一条收敛分支
      // 却不写用例」这种退步，又不会因为删掉一个小工具函数就误红。
      thresholds: { statements: 96, branches: 92, functions: 95, lines: 97 },
    },
  },
})
