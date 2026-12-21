# Contributing

Thanks for helping. This repository is the quote-reply Claude Code plugin: select text in the transcript, comment on it, and send every quote with its comment as one prompt. A change to the plugin's code follows the README's [Development](README.md#development) section.

## Reporting a problem

Open an issue. Include:

- what you selected, the key or command you used, and what you typed;
- Claude Code's version (`claude --version`), the terminal, and whether the fullscreen renderer was on;
- the band above the prompt as it looked, the prompt that went out (your transcript shows it), and what you expected;
- the plugin log's rows for that moment (`$PLUGIN_LOG_DIR/quote-reply`, else `~/.local/state/quote-reply/logs`).

## Changing the code

1. Open an issue first for anything beyond a fix, so the behaviour can be agreed before the code.
2. A decision is a pure function in `plugins/quote-reply/src/` with a table test in `tests/`, watched failing before the fix; `hooks/quote-reply.tsx` only wires events to it.
3. The prompt's format lives in one function, `compose` in `src/compose.ts`; a change to it changes its golden test in the same commit.
4. Run `make check` before the pull request.

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).
