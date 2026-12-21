# Changelog

Every release of quote-reply. Versions follow [semantic versioning](https://semver.org); each release is the `main` commit tagged `quote-reply--v<version>`, with a GitHub release carrying the section below.

## [Unreleased]

### Added

- `quote-reply` 0.1.0: select text in the transcript and press `alt+r`, Option+R on a Mac (or run `/quote-reply`) to reply to that part.
- Quotes with their comments wait as chips above the prompt, each removable with ✕; Esc cancels the quote just started.
- An Enter on the empty prompt box sends every quote and comment as one composed prompt, each quote labelled with the reply it came from.
- The `key` option and the `QUOTE_REPLY_KEY` variable choose the key: `alt+` or a `ctrl+x` chord, with one lowercase letter.
