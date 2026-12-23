# AGENTS.md

Guidance for coding agents in this repository. [README.md](README.md) is the
user-facing source of truth for behavior and installation; keep it true when
behavior changes.

`sagmans.fullwidth` (package `sagmans-pi-roam-fullwidth`) widens Pi Roam's
chat pane while keeping the reader's own messages as end-side bubbles. It
supports Pi Roam `^1.10.0`, needs Node `>=26.15.1`, and is installed from
GitHub; no npm package is published.

| Path | Purpose |
| --- | --- |
| `plugin.ts` | Pi Roam plugin entry and name maker (`sagmans.fullwidth`). |
| `web.tsx` | Web facet that imports `fullwidth.css` and draws nothing. |
| `fullwidth.css` | Full-width column, user-bubble and tool-result overrides. |
| `test/fullwidth.test.ts` | Static manifest and stylesheet contract tests. |
| `test/fullwidth.browser.test.ts` | Browser layout tests against Pi Roam's test server. |
| `test/browser.ts` | Browser test helpers. |
| `scripts/setup-hooks` | Enables the tracked Git hooks on a clone. |
| `scripts/check-release.mjs` | Verifies package, plugin, lockfile, changelog and README release metadata. |

## Checks

- Install locked dependencies with `npm install --ignore-scripts` (or
  `npm ci --ignore-scripts` on a fresh clone).
- `npm run check` runs TypeScript, Biome, `pi-roam plugin check` and the
  release metadata check (`scripts/check-release.mjs`); it needs Node 26.15.1
  or newer on `PATH`.
- `npm test` runs the static suite; browser tests are skipped unless
  `PI_ROAM_BROWSER_TESTS=1`. `npm run test:browser` starts the test server,
  drives Chrome, and writes screenshots under `${TMPDIR:-/tmp}` unless
  `PI_ROAM_SHOTS` is set. Set `CHROMIUM_BIN` when Chrome is elsewhere.
- Run `scripts/setup-hooks` once after cloning. Never use `--no-verify`.
  `pre-commit` runs staged Biome and shell lint; `pre-push` runs
  `npm run check`, `npm test`, shell lint, lockfile, audit, signature and pack
  gates plus the shared secret, dependency, SAST, complexity and duplication
  scanners.
- Commit with `git commit -s -S -m "<subject>" -m "<why>"` and follow
  `.githooks/GIT_CONVENTION.md`.

## Boundaries

- Keep the plugin stylesheet-only: `web.tsx` must only import
  `fullwidth.css`, with no components or `contribute(` calls. Off means the
  page is Pi Roam's own.
- Every element rule must keep its `:root` specificity prefix (followed by a
  space), avoid `!important`, and never mention build-specific `.chord_`
  hashes. Keep the selectors covered by `test/fullwidth.test.ts` in sync
  with `fullwidth.css`.
- Preserve full width for rows, agent activity, tool results and the composer
  while capping the reader's own bubble track at `max(50%, 16rem)`.
- Never track `.npmrc`: Pi Roam refuses a plugin source that carries one at
  its install top. Keep the local `min-release-age` guard ignored.
- Do not change the MIT-NC license or attribution.

## Releases

GitHub is the only distribution channel; do not publish to npm. Before
committing a release, keep `package.json`, `plugin.json` and
`package-lock.json` versions equal, update the README install pins, and add a
versioned entry to `CHANGELOG.md`. The release metadata check in
`npm run check` verifies these stay in sync. After pushing to `main`, create a
signed annotated tag (`git tag -s vX.Y.Z -m "..."`), verify it with
`git tag -v`, push only the tag, then publish a GitHub Release with the
changelog notes and pinned install command. Never rewrite a pushed tag.
