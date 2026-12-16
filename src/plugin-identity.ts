/**
 * The plugin's npm package identity, shared by both halves.
 *
 * The value must stay equal to `package.json`'s `name`: the Client keys the
 * Plugins-page detail card by it (`plugins.bundle.config` dispatches with
 * `{ entryKey: pkg.name }`), and `tests/reentrancy.spec.ts` pins it to the
 * manifest. It used to live in `src/update-check.ts`; that feature was removed
 * once DSH shipped built-in plugin update checks (`0.2.2-alpha.2`).
 */
export const PACKAGE_NAME = '@nonamelego/dsh-catppuccin'
