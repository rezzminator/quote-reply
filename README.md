<div align="center">

# quote-reply

**Claude Code plugin: claude.ai's "reply to this part", in Claude Code. Select text in the transcript, press `alt+r`, type a comment, and send every quote with its comment as one prompt**

[![version](https://img.shields.io/badge/version-0.3.0-blue)](CHANGELOG.md) [![license: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE) [![Built with Professor](https://img.shields.io/badge/Built%20with-Professor-8A2BE2)](https://github.com/rezzminator/professor)

[Use](#use-it) · [Install](#install) · [Options](#options) · [Limits](#known-limits) · [Contributing](CONTRIBUTING.md)

</div>

## Use it

1. Select text in the transcript with the mouse.
2. Press `alt+r` (Option+R on a Mac), or run `/quote-reply`.
3. Type a comment and press Enter. The quote and the comment become a chip above the prompt instead of being sent.
4. Repeat for more parts.
5. Press Enter on the empty prompt box. Every quote goes out with its comment as one prompt, as your own message.

While a quote is pending, it sits right above the input box, wrapped to at most three rows, so it stays in view while you type:

```text
┃ Every evening, Oskar walked the same route through the old town.
```

and the prompt's hint line ends with `↳ Enter keeps your reply · Esc cancels`.

Each kept reply is a chip in the band above the prompt:

```text
▌ 1 ❝Every evening, Oskar walked the same route throu…❞ → Who is Oskar?  [ ✕ ]
```

and the hint line then ends with `1 reply ready · Enter sends it`.

- Click ✕ to remove a chip.
- Esc cancels the quote just started. With nothing pending, Esc does what it always does.
- Pressing the key again with text in the box keeps the previous quote, with that text as its comment.
- With no selection the key shows the toast `Select text in the chat first`.

The plugin needs Claude Code's fullscreen interface (`"tui": "fullscreen"` in settings): the mouse selection is read from it.

## What Claude receives

Each quote is labelled with the reply it came from (`On your last reply:`, `On your reply {n} turns back:`) when that reply is found in the transcript; otherwise the quote stands without a label. Text typed in the box at the final Enter goes last. A real message, as Claude received it:

```text
On your last reply:
> Every evening, Oskar walked the same route.
> He carried a long brass pole.
A reply to this part

On your reply 2 turns back:
> VERDICT: The lamps are lit.
A last one here

closing text
```

## Install

```sh
claude plugin install quote-reply --marketplace rezzminator/professor
```

Or inside Claude Code: `/plugin install quote-reply --marketplace rezzminator/professor`. Then start a new chat, or type `/reload-plugins`. It keeps itself up to date.

- Needs Claude Code 2.1.333 or later.
- Update by hand: `claude plugin update quote-reply@professor`. Remove: `claude plugin uninstall quote-reply@professor`.
- Sends nothing.
- The install may end with `userConfig options not yet set`: nothing to do, every option has a default.

To try a checkout, load it with `claude --plugin-dir plugins/quote-reply`.

## Options

Set the option in `/plugin` → quote-reply → options, or with the environment variable, which wins:

| Option | Variable | Default | What it does |
| --- | --- | --- | --- |
| `key` | `QUOTE_REPLY_KEY` | `alt+r` | The key that starts a quote: `alt+` or a `ctrl+x` chord, with one lowercase letter. |

A blank variable counts as unset; any other value is logged and the default applies. `ctrl+x r` is not usable: Claude Code 2.1.353 never hands it to plugins.

On a Mac whose terminal does not send Option as Alt (the default in VS Code and Terminal), Option and a letter types a character, such as `®` for Option+R: the plugin takes that character as the key, so `alt+r` works there unchanged, and typing `®` itself at the prompt starts a quote instead. The characters are the US layout's; on another layout, turn on Option as Alt (Meta) in the terminal.

## Known limits

In 0.1.0:

- Quoted spans are not highlighted in the reply.
- Selecting text also copies it to the clipboard; that is the terminal's doing.

## For agents

- Install: `claude plugin install quote-reply --marketplace rezzminator/professor`. It ends with `✔ Successfully installed plugin: quote-reply@professor (scope: user)`. Every option is optional.
- Version: `claude --version` must print 2.1.333 or later; `claude update` fixes an older one.
- Runs: a module inside Claude Code, with short `/bin/sh` commands for its files. Nothing of it keeps running once the chat ends.
- Writes: `~/.local/state/quote-reply/` (logs and the auto-update mark). Once, in `~/.claude/settings.json`, it turns on Claude Code's auto-update for the marketplace it came from (with `FORCE_AUTOUPDATE_PLUGINS=1` when Claude Code's own updater is off; switch it off in `/plugin` → Marketplaces).
- Sends: nothing.
- Check: `claude plugin list` shows `quote-reply@professor` with `Status: ✔ enabled`; `/quote-reply` in a chat, with nothing selected, shows a notice how to use it.
- Remove: `claude plugin uninstall quote-reply@professor`. `~/.local/state/quote-reply/` stays until you delete it.
- `Cannot add marketplace "professor"` or `Marketplace "professor" is already added from a different source`: another repository was added under that name. `claude plugin marketplace remove professor` removes it, its plugins and their saved options; then run the install command again for each plugin.

## Development

It is tested on
Claude Code 2.1.353, the version CI pins: `CLAUDE_CODE_VERSION` in
[`.github/workflows/ci.yml`](./.github/workflows/ci.yml).

```sh
npm install
make check
```

Work lands on `develop`; `main` holds only releases. Read [CONTRIBUTING.md](CONTRIBUTING.md) before a pull request.

## 🎓 Built with Professor

This plugin is built and maintained with [Professor](https://github.com/rezzminator/professor), the discipline layer for Claude Code.

## License

[MIT](LICENSE).
