import type { On } from 'claude-code';
import { describe, expect, mock, type Engine } from 'claude-code/testing';
import { test } from './untimed';

// Run with `claude plugin test plugins/quote-reply`: `on` here sits beneath the plugin and stands for the engine.

const T0 = 1_800_000_000_000;
const ONE = { text: 'Every evening, Oskar walked the same route.\nHe carried a long brass pole.  \n', requestId: 'r1' };
const TWO = { text: 'VERDICT: The lamps are lit.', requestId: 'r2' };
const GOLDEN = 'On your last reply:\n> Every evening, Oskar walked the same route.\n> He carried a long brass pole.\nA reply to this part\n\nOn your reply 2 turns back:\n> VERDICT: The lamps are lit.\nA last one here\n\nclosing text';
/** The transcript: r2 is the reply two turns back, r1 the last one. */
const ROWS = [
  { role: 'user', text: 'start', toolUses: [], uuid: 'u0' },
  { role: 'assistant', text: TWO.text, toolUses: [], uuid: 'r2' },
  { role: 'user', text: 'more', toolUses: [], uuid: 'u1' },
  { role: 'assistant', text: 'a1', toolUses: [], uuid: 'a1' },
  { role: 'user', text: 'again', toolUses: [], uuid: 'u2' },
  { role: 'assistant', text: ONE.text, toolUses: [], uuid: 'r1' },
];
const BAND = { plugin: 'quote-reply', component: 'AbovePrompt', requestId: 'band', surface: 'terminal' } as const;
const bandProps = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6, bodyColumns: 120, scroll: { offset: 0, bodyRows: 6 }, view: {} };

/** The engine beneath the plugin: the selection, the prompt box, the transcript, and what reaches the bottom. */
function world(on: On) {
  const w = {
    selection: undefined as { text: string; requestId?: string } | undefined,
    box: '',
    prompts: [] as string[],
    toasts: [] as string[],
    fillFails: false,
    readFails: false,
    /** The first `rows-*` log row the plugin hands its writer. */
    logged: undefined as unknown as Promise<{ level: string; event: string }>,
    tail: undefined as string | undefined,
  };
  let log: (row: { level: string; event: string }) => void = () => {};
  w.logged = new Promise((resolve) => { log = resolve; });
  mock.env(on, { HOME: '/home-test' });
  mock.clock(on, { now: T0 });
  on('ui.selection', async () => ({ value: w.selection }) as never);
  on('prompt.read', async () => ({ value: { text: w.box, cursor: w.box.length } }) as never);
  on('prompt.fill', async (_$, e) => {
    if (w.fillFails) throw new Error('the box is gone');
    w.box = e.text;
    return { isFilled: true, text: w.box, cursor: w.box.length } as never;
  });
  on('session.messages', async () => {
    // The kit skips a test hook that throws: the plugin's read then rejects, nothing beneath answering it.
    if (w.readFails) throw new Error('unreadable');
    return { value: ROWS } as never;
  });
  on('session.id', async () => ({ value: 'sess-1' }));
  on('process.run', async (_$, e) => {
    for (const arg of e.argv) if (arg.startsWith('{"ts"') && arg.includes('"event":"rows-')) log(JSON.parse(arg));
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } } as never;
  });
  on('fs.stat', async () => { throw new Error('ENOENT'); });
  on('ui.toast', async (_$, e) => { w.toasts.push(e.text ?? ''); return { value: undefined } as never; });
  on('ui.invalidate', async () => ({ value: undefined }) as never);
  on('ui.log', async () => ({ value: undefined }) as never);
  on('command.register', async (_$, e) => ({ value: { command: e.name } }) as never);
  on('session.start', async (_$, e) => ({ cwd: e.cwd }));
  on('prompt.submit', async (_$, e) => { w.prompts.push(e.text); return { text: e.text }; });
  on('ui.render', { component: 'PromptHint' }, async ($, e) => {
    w.tail = (e.props as { tail?: string }).tail;
    const { Text } = $.ui.resolve(e);
    return <Text>{w.tail ?? ''}</Text>;
  });
  return w;
}

type World = ReturnType<typeof world>;

async function start($: Engine): Promise<void> {
  await $.session.start({ cwd: '/w', surface: 'terminal', isInteractive: true });
}

// The kit raises no `ui.key` (Claude Code 2.1.353's test `$` has no `ui.key`): the reply key is driven by /quote-reply,
// which runs the same `quote`, and Enter by the submit it leads to. The key hooks' own paths are proven live.
async function quoteCommand($: Engine, args = ''): Promise<unknown> {
  return $.command.run({ command: 'quote-reply', args, origin: { kind: 'composer' } as never, presentation: { isFullscreen: true, columns: 120 } as never });
}

/** The person submits the box: what the engine's prompt.submit hands on, or the plugin's answer when it held it. */
async function submit($: Engine, w: World, text: string, origin: Record<string, unknown> = { kind: 'composer' }) {
  w.box = text;
  return $.prompt.submit({ text, wait: false, origin: origin as never });
}

async function reply($: Engine, w: World, selection: { text: string; requestId?: string }, comment: string): Promise<void> {
  w.selection = selection;
  await quoteCommand($);
  await submit($, w, comment);
}

/** A Text's string, nested Texts joined. */
function text(node: unknown): string {
  if (typeof node === 'string') return node;
  if (typeof node !== 'object' || node === null) return '';
  return ((node as { children?: unknown[] }).children ?? []).map(text).join('');
}

/** The tail quote-reply adds to the prompt's hint line, as the engine beneath receives it; undefined when it adds none. */
async function hint($: Engine, w: World): Promise<string | undefined> {
  w.tail = 'unset';
  const ui = await $.ui.mount({ plugin: 'quote-reply', component: 'PromptHint', requestId: 'hint', surface: 'terminal', props: { isDraft: false, isWorking: false, hint: 'mode' } as never } as never);
  await ui.drawn();
  await ui.unmount();
  return w.tail;
}

/** The band's text, one string a row: a chip's row ends with its `[✕]`. */
async function band($: Engine): Promise<string[]> {
  const ui = await $.ui.mount({ ...BAND, props: bandProps as never });
  const rows: string[] = [];
  const walk = (node: unknown, row: string[] | undefined): void => {
    if (typeof node !== 'object' || node === null) return;
    const el = node as { type?: string; props?: { label?: string; flexDirection?: string }; children?: unknown[] };
    const children = el.children ?? [];
    if (el.type === 'Text') { const t = text(el); if (row) row.push(t); else rows.push(t); return; }
    if (el.type === 'Button') { row?.push(`[${el.props?.label ?? ''}]`); return; }
    if (el.type === 'Box' && el.props?.flexDirection === 'row') { const r: string[] = []; for (const c of children) walk(c, r); rows.push(r.join('')); return; }
    for (const c of children) walk(c, row);
  };
  walk(await ui.drawn(), undefined);
  await ui.unmount();
  return rows;
}

describe('quote-reply', () => {
  test('select, comment, hold, twice, then Enter sends one prompt equal to the golden', async ($, on) => {
    const w = world(on);
    await start($);
    await reply($, w, ONE, 'A reply to this part');
    await reply($, w, TWO, 'A last one here');
    expect([w.prompts, w.box, await band($), await hint($, w)]).toEqual([[], '', ['▌ 1 ❝Every evening, Oskar walked the same route. He c…❞ → A reply to this part  [✕]', '▌ 2 ❝VERDICT: The lamps are lit.❞ → A last one here  [✕]'], '2 replies ready · Enter sends them']);
    await submit($, w, 'closing text');
    expect([w.prompts, await band($), await hint($, w)]).toEqual([[GOLDEN], [], undefined]);
  });

  test('/quote-reply with nothing selected toasts and changes nothing; the pending quote shows above the prompt', async ($, on) => {
    const w = world(on);
    await start($);
    await quoteCommand($);
    expect([w.toasts, await band($)]).toEqual([['Select text in the chat first'], []]);
    w.selection = TWO;
    await quoteCommand($);
    expect([await band($), await hint($, w)]).toEqual([['┃ VERDICT: The lamps are lit.'], '↳ Enter keeps your reply · Esc cancels']);
    expect([await quoteCommand($, 'clear'), await band($)]).toEqual([{ text: 'Every quote dropped.', isTextDisplayOnly: true }, []]);
    expect(await quoteCommand($, 'all')).toEqual({ text: 'Usage: /quote-reply quotes the text selected in the chat; /quote-reply clear drops every quote waiting.', isTextDisplayOnly: true });
  });

  test('✕ removes that chip', async ($, on) => {
    const w = world(on);
    await start($);
    await reply($, w, ONE, 'first');
    await reply($, w, TWO, 'second');
    const ui = await $.ui.mount({ ...BAND, props: bandProps as never });
    await ui.drawn();
    await $.ui.press({ plugin: 'quote-reply', key: 'remove0' });
    await ui.unmount();
    expect([await band($), await hint($, w)]).toEqual([['▌ 1 ❝VERDICT: The lamps are lit.❞ → second  [✕]'], '1 reply ready · Enter sends it']);
  });

  test('a slash command and a prompt not from the composer pass untouched, chips kept', async ($, on) => {
    const w = world(on);
    await start($);
    await reply($, w, ONE, 'kept');
    await $.prompt.submit({ text: '/model', wait: false, origin: { kind: 'composer' } as never, command: { name: 'model', args: '' } as never });
    await submit($, w, 'from a plugin', { kind: 'plugin', name: 'other' });
    expect([w.prompts, await band($)]).toEqual([['/model', 'from a plugin'], ['▌ 1 ❝Every evening, Oskar walked the same route. He c…❞ → kept  [✕]']]);
  });

  test('a thrown hook passes the prompt on unchanged, the pending quote kept', async ($, on) => {
    const w = world(on);
    await start($);
    w.selection = ONE;
    await quoteCommand($);
    w.fillFails = true;
    await submit($, w, 'typed past the key');
    expect([w.prompts, await band($), await hint($, w)]).toEqual([['typed past the key'], ['┃ Every evening, Oskar walked the same route. He carried a long brass pole.'], '↳ Enter keeps your reply · Esc cancels']);
  });

  test('a transcript read that throws logs rows-unreadable at warning', async ($, on) => {
    const w = world(on);
    w.readFails = true;
    await start($);
    const row = await w.logged;
    expect([row.level, row.event]).toEqual(['warning', 'rows-unreadable']);
  });
});
