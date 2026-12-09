// @vitest-environment node
/**
 * Package-manifest contract (portable half of the 2026-11-23 adaptation audit).
 *
 * Three things in `package.json` are load-bearing for how the Host boots this
 * plugin, and each has already cost a release or a review round:
 *
 * 1. **A declaration that never parses as a version.** The storefront matches
 *    `dsh.compatibility.dshReleases` keys against exact upstream version strings,
 *    so a typo like `0.2.2rc.5` or `v0.2.2-rc.5` silently never matches.
 * 2. **`peerDependencies` carrying an `@deepseek-ai/*` range.** Upstream
 *    `evaluatePluginCompatibility` reads THAT, and an unmet range skips the whole
 *    bundle (`>=0.1.5` is false for `0.1.5-rc.3`). Compatibility lives only in
 *    `dsh.compatibility`.
 * 3. **`engines.node` tracking the Host's floor.** Ours is the build toolchain's
 *    (`>=20`); a plugin floor that followed upstream would lock out users whose
 *    Host runs fine on an older Node.
 *
 * The compatibility *window itself* is deliberately NOT asserted here: it moves
 * with upstream dist-tags, and a hardcoded window would rot into a false green.
 * See `docs/issue-0.2.2-rc.5-0.2.3-alpha.2-adaptation-audit.md` §6.1 (the window
 * check was dropped on 2026-12-09 together with the store as a target).
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'))

/** Every upstream version we promise. Mirrors the storefront's own regex. */
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/

/** Values the storefront accepts in `dshReleases`. */
const RELEASE_STATES = new Set(['compatible', 'incompatible', 'unknown'])
/** Values the storefront accepts in `dshOperations`. */
const OPERATION_STATES = new Set(['passed', 'failed', 'unknown'])
const OPERATIONS = ['install', 'start', 'uninstall', 'rollback'] as const

const compatibility = manifest.dsh?.compatibility

describe('package manifest contract', () => {
  it('exposes the compatibility block', () => {
    expect(compatibility).toBeTypeOf('object')
    expect(compatibility.dsh).toBeTypeOf('string')
    expect(compatibility.dshReleases).toBeTypeOf('object')
    expect(compatibility.dshOperations).toBeTypeOf('object')
    expect(Array.isArray(compatibility.profiles)).toBe(true)
    expect(compatibility.profiles).toContain('web')
  })

  it('spells every declared release as a parseable version', () => {
    const keys = Object.keys(compatibility.dshReleases)
    expect(keys.length).toBeGreaterThan(0)
    for (const version of keys) {
      // A `v` prefix or a missing separator is the exact class of typo that
      // makes a declaration silently unmatched.
      expect(version, `dshReleases key ${JSON.stringify(version)} must be a bare version`).toMatch(VERSION)
      expect(compatibility.dshReleases[version]).toBeOneOf([...RELEASE_STATES])
    }
  })

  it('keeps dshOperations in lockstep with dshReleases', () => {
    const releases = Object.keys(compatibility.dshReleases).sort()
    const operations = Object.keys(compatibility.dshOperations).sort()
    // A release may be declared without an operation row, but not the reverse:
    // an operation row for an undeclared version is a version nobody promised.
    expect(operations.every(version => releases.includes(version))).toBe(true)
    for (const version of operations) {
      for (const name of OPERATIONS) {
        expect(compatibility.dshOperations[version][name], `${version}.${name}`).toBeOneOf([...OPERATION_STATES])
      }
    }
  })

  it('never declares compatibility through peerDependencies (upstream reads that first)', () => {
    const dshPeers = Object.keys(manifest.peerDependencies ?? {}).filter(name => name.startsWith('@deepseek-ai/'))
    // `react` is the intended peer (the Host provides it); any `@deepseek-ai/*`
    // peer would be evaluated by `evaluatePluginCompatibility` and, when unmet,
    // skip the whole bundle.
    expect(dshPeers).toEqual([])
  })

  it('declares the Node engine for our own build, not the Host runtime', () => {
    expect(manifest.engines.node).toBe('>=20')
  })
})
