# quote-reply — a Claude Code function-hooks plugin: reply to selected parts of a reply

Public repository: every tracked file ships to whoever clones it, and a merge into `main` reaches every user's next plugin update. `README.md` is the behavioural spec.

Where Vocabulary or Runtime disagrees with the code on a path, command or convention, follow the code and name each mismatch in your reply; `# Rules` binds regardless.

# Vocabulary

- marketplace: the repo root's listing, marketplace name `quote-reply`; the plugin installs as `quote-reply@professor` from Professor's marketplace, `quote-reply@quote-reply` from this one · `.claude-plugin/marketplace.json`
- plugin: everything that installs and nothing else, since the official plugin directory scans only this folder; its `tests/` is the one dev folder `claude plugin test` requires there · `plugins/quote-reply/`
- manifest: version, `userConfig` and icon · `plugins/quote-reply/.claude-plugin/plugin.json`
- hooks module: the one module `hooks.json` loads, a thin adapter over the pure functions · `plugins/quote-reply/hooks/quote-reply.tsx`
- pure functions: every decision, unit-tested — `draft`, `compose`, `band`, `options`, `command`, `plugin-log`, `version`, and `auto-update`, its I/O handed in · `plugins/quote-reply/src/`
- draft: the chips waiting and the quote waiting for its comment, one `$.state` value kept with the transcript · `plugins/quote-reply/contract.d.ts`, `plugins/quote-reply/src/draft.ts`
- chip: one quote with its comment, held in the band above the prompt · `plugins/quote-reply/src/band.ts`
- compose: the one function writing the prompt the chips send · `plugins/quote-reply/src/compose.ts`
- kit test: the function-hook test on the `claude plugin test` kit · `plugins/quote-reply/tests/quote-reply.test.tsx`
- unit tests: vitest, one file per concern · `tests/`
- plugin API: written by Claude Code, the truth for every hook's shape; grep it before using an event · `types/claude-code.d.ts`
- structure check: the leak scan and the standalone scan · `scripts/check-structure.mjs`
- release check: the version places, the README's tested-on Claude Code, the dated CHANGELOG section · `scripts/release-check.sh`
- CI: `ci.yml` the one check, `check.yml` the same `check` job on demand, `publish.yml` the release · `.github/workflows/`
- gitter: the one git writer · `.claude/agents/gitter.md`

# Runtime

## Local

- Bare binary: on this host `claude` on `PATH` is pfm's launcher, so every gate and live probe puts the bare Claude Code binary first: `PATH=/tmp/professor/quote-reply/bin:$PATH`, that folder holding a `claude` link to it.
- Full check, from the repo root: `PATH=/tmp/professor/quote-reply/bin:$PATH make check` runs `npm ci`, `npm test` (vitest over `tests/`, then `claude plugin test plugins/quote-reply`), `npm run typecheck`, `npm run validate:plugin` (`claude plugin validate --strict`), `npm run check:structure`, under mise `node@22` with `CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1`. Without `claude` on `PATH` a step prints `NOT RUN: missing claude` and exits 3, never a pass.
- One concern: `mise exec node@22 -- npx vitest run tests/{concern}.test.ts`.
- `make release-check` runs `check`, then `release` (`scripts/release-check.sh` against the version on `origin`'s `main`, `0.0.0` when unreadable, and the CHANGELOG section yielding notes); run it after `git fetch origin main`.
- Live check: `CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1 claude --plugin-dir plugins/quote-reply` on the bare binary, any installed copy disabled for that run.
- Logs: `$PLUGIN_LOG_DIR/quote-reply`, else `~/.local/state/quote-reply/logs`.

## CI

- `.github/workflows/ci.yml` runs on a pull request into `main` only: `make check` on `ubuntu-latest` and `macos-15`, and `make release`; its `ci` job passes only when every job succeeded. No workflow runs on a push.
- `gh workflow run check.yml --ref {branch}` runs the `check` job on demand and gates nothing.
- `.github/workflows/publish.yml` runs on the merge into `main`: tags the merge commit `quote-reply--v{X.Y.Z}` and publishes the GitHub release from that version's CHANGELOG section.

# Rules

## Sacred ground

- **Every commit on `develop` or a work branch is pushed at once, unasked; no tag or release without the owner's ask in that turn**: a green gate, a pushed commit or a finished task is not one.
- **`main` is release-only**: it moves only by merging the `develop → main` pull request, with a merge commit, never a squash, after `ci` passes; never a direct push.
- **Nothing identifying ships**: no machine-absolute path, personal data or private project name in a tracked file, commit message or pull request body · guard `scripts/check-structure.mjs`
- **Never start a chat through pfm's launcher**: a probe through it moves the owner's live Herdr chats; the bare binary under § Local only.

## Git

- Git writes go through gitter.
- Every change lands on `develop`, by a commit or a pull request; never force-push or delete `develop`.

## Code

- A new behaviour lands in `plugins/quote-reply/src/` as a pure function with its test in `tests/` watched failing first; the hooks module only wires events to it.
- The prompt's format changes only in `compose`, and its test changes in the same commit.
- The draft is written only by the literal `$.state.set({ plugin: 'quote-reply', key: 'draft' }, …, { lasts: 'transcript' })` in the hooks module: the host keeps no value written any other way.
- `$` is passed only to functions declared at the top level of the hooks module, always spelled `$.noun.event(...)`, and `$.env` names are string literals: Claude Code checks this statically and otherwise loads the module with zero hooks. `npm run validate:plugin` catches it.
- Every option is also a variable `QUOTE_REPLY_{OPTION}`: variable > option (`pluginConfigs`, `/config`) > default; unset or blank is absent; a bad value is named in the log and the default applies. A new option adds its `ENV` entry (`plugins/quote-reply/src/options.ts`), its literal `$.env.get` in the hooks module, its `userConfig` key, its README row and its case in `tests/options.test.ts`.
- Standalone: no Professor path, agent or wording in the plugin's code or a file it writes; credit only in the README and manifest. `npm run check:structure` fails `professor` or `pfm` in `plugins/quote-reply/{hooks,src}/`.
- The plugin sends nothing anywhere: no install count, no telemetry.
- At the first session start in a config directory the plugin turns on Claude Code's auto-update for its marketplace in `settings.json`, once: an `autoUpdate` the user set, before or after, stays · `plugins/quote-reply/src/auto-update.ts`

## Branches and releases

- `main` holds only releases; the merge commit keeps both branches on one history.
- A change's notes go under `## [Unreleased]` in `CHANGELOG.md` until a release renames that heading.
- A version bump moves `plugins/quote-reply/.claude-plugin/plugin.json`, `package.json`, `package-lock.json`, `plugins/quote-reply/src/version.ts` and the README badge together; `scripts/release-check.sh` and `tests/version.test.ts` prove it.
- The Claude Code version the README says the plugin is tested on is `CLAUDE_CODE_VERSION` in `.github/workflows/ci.yml`, kept equal in `.github/workflows/check.yml`; `scripts/release-check.sh` fails a README that differs.
- A release, in order:
  1. On `develop`: bump the version per the version-bump rule above and rename `## [Unreleased]` to `## [X.Y.Z] — {YYYY-MM-DD}`; every merge into `main` publishes, so a pre-release suffix becomes the real version here.
  2. `make release-check` passes, after `git fetch origin main`.
  3. Open the `develop → main` pull request; its `ci.yml` runs the same make targets, and `release` requires the version past `main`'s and a CHANGELOG section yielding notes.
  4. Merge once `ci` is green. The merge is the release: `publish.yml` tags it and publishes the GitHub release; no tag is pushed by hand.
- Semantic versioning: a fix is a patch; a new option or behaviour is a minor; a renamed or removed option or argument is a major, and its CHANGELOG entry says how to migrate.
