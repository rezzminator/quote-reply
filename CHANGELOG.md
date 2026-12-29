# Changelog

Every release of quote-reply. Versions follow [semantic versioning](https://semver.org); each release is the `main` commit tagged `quote-reply--v<version>`, with a GitHub release carrying the section below.

## [0.3.0] — 2026-12-29

### Added

- The first session turns on Claude Code's auto-update for the marketplace the plugin was installed from, once; a setting you made stays. Turn it off in `/plugin` → Marketplaces.
- On a Claude Code older than 2.1.333 the chat's start says so in one line and names the fix, `claude update`.
- The README has a section for agents, and `llms.txt` points at it: the command, the minimum version, what the plugin runs, writes and sends, how to check it and how to remove it.

### Changed

- One command installs the plugin: `claude plugin install quote-reply --marketplace rezzminator/professor`. This repository's own marketplace is now named `quote-reply` (was `professor`), so it no longer blocks the `professor` one, or the other way round. An install made from this repository's address keeps updating. A machine that added this repository as `professor` earlier is still refused when it adds the family: `claude plugin marketplace remove professor` clears it, removing those plugins and their saved options, then install again.

### Fixed

- A log writer no longer waits on a lock it already holds, which could hold every other log writer for up to 10 s.

## [0.2.0] — 2026-12-24

### Added

- `libexec/doctor` judges the plugin's log folder, error and warning rows, locks, level file sizes and the `QUOTE_REPLY_KEY` variable.

### Changed

- Development: the tests carry no time limit and judge no elapsed time, so a slow machine no longer fails them; `vitest` 5.1.2, TypeScript 7.1.2, and Node 22.12 or newer to run them.

### Fixed

- A transcript read with no session bound is logged as an info row, not a warning.

## [0.1.1] — 2026-12-22

### Added

- `quote-reply`, the first release: select text in the transcript and press `alt+r`, Option+R on a Mac (or run `/quote-reply`) to reply to that part.
- Quotes with their comments wait as chips above the prompt, each removable with ✕; Esc cancels the quote just started.
- An Enter on the empty prompt box sends every quote and comment as one composed prompt, each quote labelled with the reply it came from.
- The `key` option and the `QUOTE_REPLY_KEY` variable choose the key: `alt+` or a `ctrl+x` chord, with one lowercase letter.
