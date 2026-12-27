import type { EngineInterface, Register, SessionMessage } from 'claude-code';
import type { QuoteReplyDraft } from '../contract';
import { autoUpdateStart, type AutoUpdateIo } from '../src/auto-update';
import { bandRows, hintTail, pendingRows } from '../src/band';
import { COMMAND_SPEC, commandParse, USAGE } from '../src/command';
import { compose, labelText, rowsFailure, turnsBack } from '../src/compose';
import { DRAFT_EMPTY, draftEnter, draftEscape, draftKey, draftRead, draftRemove, draftSubmit } from '../src/draft';
import { KEY_CHORDS, KEY_LETTERS, keyIsReply, MAC_OPTION, resolveOptions, type KeyPress, type Options } from '../src/options';
import { levelRow, onScreen, pluginLogDir, PluginLogQueue, type FlushResult, type PluginLogIo, type PluginLogLevel } from '../src/plugin-log';
import { VERSION } from '../src/version';

// Thin adapter: every decision lives in src/. The draft (the chips waiting and the quote waiting for its comment) is
// one $.state value kept with the transcript, so a resume and a hot reload bring it back and a new session or /clear
// starts empty. `st.draft` mirrors it, so a key hook decides without a read inside its 50 ms.
// The reply key and /quote-reply quote the selection; Enter holds a comment as a chip, or, with an empty box, fills
// the composed prompt in and lets the same Enter submit it as the person's own; a typed prompt carries the chips out.

const COMMAND = COMMAND_SPEC.name;
/** How far back a quoted row is looked for when its label is written. */
const LABEL_ROWS = 1000;

type Log = { queue: PluginLogQueue; session?: string };
type State = {
  options: Options;
  draft: QuoteReplyDraft;
  /** The main conversation's newest rows, read at the start and at each turn's end: the labels' source. */
  rows: SessionMessage[];
  /** The comment Enter made a chip while its key went on past the wait: the submit that key leads to is held. */
  held?: string;
  /** The draft's writes, in order. */
  writeWork: Promise<void>;
  logWork: Promise<void>;
  log?: Log;
  logFailed: boolean;
};

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// ---- logging: the plugin's own log (src/plugin-log.ts), off the hook's path ----------------------------------------

function pluginLogScreen($: EngineInterface, line: string): void {
  try { $.ui.log(line); }
  catch { /* The screen itself is unavailable; do not fail hook work. */ }
}

function pluginLogIo($: EngineInterface): PluginLogIo {
  return {
    run: async (argv, cwd) => {
      try { return await $.process.run(argv, cwd === undefined ? { timeoutMs: 15_000 } : { cwd, timeoutMs: 15_000 }); }
      catch (error) { throw new Error(`$.process.run failed: ${message(error)}`); }
    },
    read: (path) => $.fs.read(path),
    stat: (path) => $.fs.stat(path),
  };
}

async function flushQueue($: EngineInterface, queue: PluginLogQueue): Promise<FlushResult> {
  const result = await queue.flush(pluginLogIo($));
  if (result.screen !== undefined) pluginLogScreen($, result.screen);
  return result;
}

async function queuePluginLog(st: State, $: EngineInterface, level: PluginLogLevel, event: string, msg: string, where: string, detail?: Record<string, unknown>): Promise<void> {
  if (st.log === undefined) {
    const root = await $.env.get('PLUGIN_LOG_DIR');
    const home = await $.env.get('HOME');
    let session: string | undefined;
    try { session = await $.session.id(); }
    catch (error) { $.ui.log(`quote-reply: plugin log session id unreadable: ${message(error)}`, { to: 'debug' }); }
    st.log = { queue: new PluginLogQueue(pluginLogDir(root, home, 'quote-reply'), 'quote-reply', VERSION), ...(session === undefined ? {} : { session }) };
  }
  const log = st.log;
  log.queue.add(levelRow({ plugin: 'quote-reply', version: VERSION, level, event, msg, where: `hooks/quote-reply.tsx#${where}`, ...(log.session === undefined ? {} : { session: log.session }), ...(detail === undefined ? {} : { detail }) }, await $.clock.now()));
  st.logFailed = false;
  void flushQueue($, log.queue);
}

function plog(st: State, $: EngineInterface, level: PluginLogLevel, event: string, msg: string, where: string, detail?: Record<string, unknown>): void {
  st.logWork = st.logWork.then(() => queuePluginLog(st, $, level, event, msg, where, detail)).catch((error: unknown) => {
    if (!st.logFailed) pluginLogScreen($, `quote-reply: plugin log initialization/row failed: ${message(error)}`);
    st.logFailed = true;
  });
}

/** A failure: its row, and its line on screen for an error row only. */
function fault(st: State, $: EngineInterface, level: PluginLogLevel, event: string, where: string, error: unknown, text: string): void {
  plog(st, $, level, event, text, where, { error: message(error) });
  try { $.ui.log(text, onScreen(level) ? undefined : { to: 'debug' }); }
  catch { /* The screen itself is unavailable. */ }
}

// ---- the draft and its surroundings -----------------------------------------------------------------------------------

async function loadOptions(st: State, $: EngineInterface, config: Readonly<Record<string, unknown>>): Promise<void> {
  st.options = resolveOptions(config, { QUOTE_REPLY_KEY: await $.env.get('QUOTE_REPLY_KEY') });
  if (st.options.errors.length > 0) {
    plog(st, $, 'warning', 'bad-options', st.options.errors.join('; '), 'loadOptions');
    $.ui.log(`quote-reply: ${st.options.errors.join('; ')}; the default applies`, { to: 'debug' });
  }
}

/**
 * Makes `next` the draft: the mirror at once and the band redrawn, the stored value in order behind earlier writes.
 * The host keeps only a value its module writes with a literal `$.state.set({ plugin, key }, value, { lasts })`.
 */
function draftWrite(st: State, $: EngineInterface, next: QuoteReplyDraft, where: string): Promise<void> {
  st.draft = next;
  try { $.ui.invalidate('ui.render'); }
  catch (error) { fault(st, $, 'warning', 'band-stale', where, error, `quote-reply: the band may show the quotes as they were: ${message(error)}`); }
  st.writeWork = st.writeWork.then(async () => {
    await $.state.set({ plugin: 'quote-reply', key: 'draft' }, next, { lasts: 'transcript' });
  }).catch((error: unknown) => {
    fault(st, $, 'error', 'draft-write-failed', where, error, `quote-reply: keeping the quotes with the chat failed; they stay until this session ends: ${message(error)}`);
  });
  return st.writeWork;
}

/** The draft stored with the conversation bound now; unreadable, the band starts empty and says so. */
async function draftLoad(st: State, $: EngineInterface, where: string): Promise<void> {
  try { st.draft = draftRead((await $.state.get({ plugin: 'quote-reply', key: 'draft' })).value); }
  catch (error) {
    st.draft = DRAFT_EMPTY;
    fault(st, $, 'error', 'draft-unreadable', where, error, `quote-reply: reading the quotes kept with this chat failed; none show: ${message(error)}`);
  }
  try { $.ui.invalidate('ui.render'); }
  catch (error) { fault(st, $, 'warning', 'band-stale', where, error, `quote-reply: the band may show the quotes as they were: ${message(error)}`); }
}

async function rowsRefresh(st: State, $: EngineInterface, where: string): Promise<void> {
  try {
    const read = await $.session.messages({ last: LABEL_ROWS });
    if (Array.isArray(read)) st.rows = read;
    else plog(st, $, 'warning', 'rows-denied', `reading the transcript was refused (${JSON.stringify(read)}); quotes go out with labels from the last read`, where);
  } catch (error) {
    const { level, event } = rowsFailure(message(error));
    fault(st, $, level, event, where, error, `quote-reply: reading the transcript failed; quotes go out without their label: ${message(error)}`);
  }
}

function composeNow(st: State, replies: QuoteReplyDraft['replies'], closing: string): string {
  return compose(replies, closing, (requestId) => {
    const n = turnsBack(st.rows, requestId);
    return n === undefined ? undefined : labelText(n);
  });
}

/** The reply key and bare /quote-reply: the selection becomes the pending quote. `box` is the prompt box's text. */
async function quote(st: State, $: EngineInterface, box: string, where: string): Promise<void> {
  const out = draftKey(st.draft, await $.ui.selection(), box);
  if (out.toast !== undefined) $.ui.toast(out.toast);
  if (out.isBoxCleared) await $.prompt.fill({ text: '', mode: 'replace' });
  if (out.next !== st.draft) void draftWrite(st, $, out.next, where);
}

/** The reply key: true when `press` is the configured key and the selection became the pending quote. */
async function replyKey(st: State, $: EngineInterface, press: KeyPress): Promise<boolean> {
  if (!keyIsReply(st.options.key, press)) return false;
  await quote(st, $, (await $.prompt.read()).text, 'ui.key');
  return true;
}

function replyKeyFailed(st: State, $: EngineInterface, error: { kind: string; message?: string }): Record<string, never> {
  fault(st, $, 'warning', 'key-failed', 'ui.key', error.message, `quote-reply: the reply key failed (${error.kind}: ${error.message ?? 'no cause given'}); the quotes are unchanged`);
  return {};
}

async function commandRegister(st: State, $: EngineInterface): Promise<void> {
  try { await $.command.register(COMMAND_SPEC); }
  catch (error) { fault(st, $, 'error', 'command-register-failed', 'commandRegister', error, `quote-reply: registering /quote-reply failed, it may not run; the reply key still works: ${message(error)}`); }
}

function bandRemove(st: State, $: EngineInterface, index: number): void {
  void draftWrite(st, $, draftRemove(st.draft, index), 'bandRemove');
}

// The marketplace auto-update's engine, built here so no `$` crosses an import; $.env.get takes only a literal name.
function autoUpdateIo($: EngineInterface): AutoUpdateIo {
  return {
    env: { xdgStateHome: () => $.env.get('XDG_STATE_HOME'), home: () => $.env.get('HOME'), configDir: () => $.env.get('CLAUDE_CONFIG_DIR'), disableAutoupdater: () => $.env.get('DISABLE_AUTOUPDATER') },
    exists: (path) => $.fs.exists(path),
    read: (path) => $.fs.read(path),
    run: (argv, timeoutMs, stdin) => $.process.run(argv, stdin === undefined ? { timeoutMs } : { timeoutMs, stdin }),
  };
}

export const register: Register = (on, config) => {
  const st: State = { options: resolveOptions({}), draft: DRAFT_EMPTY, rows: [], writeWork: Promise.resolve(), logWork: Promise.resolve(), logFailed: false };

  on('session.start', async ($, e, next) => {
    autoUpdateStart(autoUpdateIo($), (level, event, msg, where, detail) => plog(st, $, level, event, msg, where, detail));
    try { await loadOptions(st, $, config); }
    catch (error) { fault(st, $, 'error', 'options-unreadable', 'session.start', error, `quote-reply: reading the reply key failed, ${st.options.key} applies: ${message(error)}`); }
    await commandRegister(st, $);
    await draftLoad(st, $, 'session.start');
    await rowsRefresh(st, $, 'session.start');
    return next(e);
  });

  // /clear, /resume, /branch and /rewind swap the conversation in this process with no session.start: the draft and
  // the rows are read again for the conversation now bound, after this one's writes have landed.
  on('session.load', async ($, e, next) => {
    await st.writeWork;
    const bound = await next(e);
    if (bound.id !== undefined) {
      await draftLoad(st, $, 'session.load');
      await rowsRefresh(st, $, 'session.load');
    }
    return bound;
  });

  // A kept draft coming back (a resume inside the process, a rewind) is written by the engine: the mirror follows it.
  // The module's own writes set the mirror first, so only the engine's are read here.
  on('state.set', { plugin: 'quote-reply', key: 'draft' }, async ($, e, next) => {
    const set = await next(e);
    if (next.origin.plugin === 'engine') {
      st.draft = draftRead(e.value);
      $.ui.invalidate('ui.render');
    }
    return set;
  });

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) await rowsRefresh(st, $, 'turn.complete');
    return next(e);
  });

  // Every key the option can name is listed, so the hooks never hear another key; only the configured one is taken.
  // Letters with Alt get their own hook so a plain typed letter raises no wait.
  on('ui.key', { component: 'Prompt', key: [...KEY_CHORDS, ...Object.values(MAC_OPTION)] }, async ($, e, next) => ((await replyKey(st, $, e)) ? {} : next(e)))
    .catch(($, e, next) => replyKeyFailed(st, $, next.error));
  on('ui.key', { component: 'Prompt', key: [...KEY_LETTERS], meta: true }, async ($, e, next) => ((await replyKey(st, $, e)) ? {} : next(e)))
    .catch(($, e, next) => replyKeyFailed(st, $, next.error));

  // Enter holds a comment while a quote is pending; with an empty box and chips waiting it fills the composed prompt
  // in and lets the same Enter submit it. A key hook has 50 ms, `$` calls included: one read, then at most one fill.
  on('ui.key', { component: 'Prompt', key: 'return' }, async ($, e, next) => {
    st.held = undefined;
    if (e.action !== 'chat:submit' || (st.draft.pending === null && st.draft.replies.length === 0)) return next(e);
    const box = (await $.prompt.read()).text;
    const out = draftEnter(st.draft, box);
    if (out.action === 'pass') return next(e);
    if (next.signal?.aborted) {
      plog(st, $, 'info', 'enter-late', 'reading the box at Enter outlasted the key\'s wait; Enter went on and the submit decides', 'ui.key');
      return next(e);
    }
    if (out.action === 'hold') {
      // The chip first: should the wait run out while the box empties, Enter goes on and its submit finds the comment held.
      void draftWrite(st, $, out.next, 'ui.key');
      st.held = box;
      await $.prompt.fill({ text: '', mode: 'replace' });
      if (next.signal?.aborted) plog(st, $, 'info', 'enter-late', 'emptying the box at Enter outlasted the key\'s wait; its submit is held', 'ui.key');
      else st.held = undefined;
      return {};
    }
    await $.prompt.fill({ text: composeNow(st, out.replies, ''), mode: 'replace' });
    void draftWrite(st, $, out.next, 'ui.key');
    return next(e);
  }).catch(($, e, next) => {
    fault(st, $, 'warning', 'enter-failed', 'ui.key', next.error.message, `quote-reply: Enter failed (${next.error.kind}: ${next.error.message ?? 'no cause given'}); it went on untouched`);
    return next(e);
  });

  on('ui.key', { component: 'Prompt', key: 'escape' }, ($, e, next) => {
    const out = draftEscape(st.draft);
    if (!out.isTaken) return next(e);
    void draftWrite(st, $, out.next, 'escape');
    return {};
  });

  on('prompt.submit', async ($, e, next) => {
    const out = draftSubmit(st.draft, { text: e.text, isCommand: e.command !== undefined, originKind: e.origin.kind, isMeta: e.isMeta === true }, st.held);
    st.held = undefined;
    if (out.action === 'pass') return next(e);
    if (out.action === 'hold') {
      // Enter reached the submit with a quote pending: the text is its comment; nothing is sent.
      await $.prompt.fill({ text: '', mode: 'replace' });
      if (out.next !== st.draft) void draftWrite(st, $, out.next, 'prompt.submit');
      return { text: e.text };
    }
    await rowsRefresh(st, $, 'prompt.submit');
    const sent = await next({ ...e, text: composeNow(st, out.replies, out.closing) });
    if (sent.drop === undefined) await draftWrite(st, $, out.next, 'prompt.submit');
    return sent;
  }).catch(($, e, next) => {
    fault(st, $, 'error', 'submit-failed', 'prompt.submit', next.error.message, `quote-reply: sending the quotes failed (${next.error.kind}: ${next.error.message ?? 'no cause given'}); the prompt went as typed and the quotes wait`);
    return next(e);
  });

  on('command.run', { command: COMMAND }, async ($, e) => {
    const asked = commandParse(e.args);
    if (asked === 'usage') return { text: USAGE, isTextDisplayOnly: true };
    if (asked === 'clear') {
      await draftWrite(st, $, DRAFT_EMPTY, 'command.run');
      return { text: 'Every quote dropped.', isTextDisplayOnly: true };
    }
    await quote(st, $, '', 'command.run');
    return {};
  }).catch(($, e, next) => {
    fault(st, $, 'error', 'command-failed', 'command.run', next.error.message, `quote-reply: /quote-reply failed (${next.error.kind}: ${next.error.message ?? 'no cause given'})`);
    return { text: 'quote-reply: the command failed; the quotes are unchanged.', isTextDisplayOnly: true };
  });

  on('session.end', async ($, e, next) => {
    await st.writeWork;
    await st.logWork;
    if (st.log !== undefined) await flushQueue($, st.log.queue);
    st.log = undefined;
    return next(e);
  });

  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.props.hasSurvey) return next(e);
    const rows = bandRows(st.draft, e.props.bodyColumns) ?? [];
    const pending = pendingRows(st.draft, e.props.bodyColumns) ?? [];
    if (rows.length === 0 && pending.length === 0) return next(e);
    const { Box, Button, Text } = $.ui.resolve(e);
    return (
      <Box flexDirection="column">
        {rows.map((chip, i) => (
          <Box key={`chip${i}`} flexDirection="row">
            <Text wrap="truncate">
              <Text color="claude">{chip.n}</Text>
              <Text italic color="subtle">{chip.quote}</Text>
              <Text>{chip.comment}</Text>
            </Text>
            <Text>{'  '}</Text>
            <Button key={`remove${i}`} label="✕" onPress={() => bandRemove(st, $, i)} />
          </Box>
        ))}
        {pending.map((line, i) => (
          <Box key={`pending${i}`} flexDirection="row">
            <Text wrap="truncate">
              <Text color="claude">┃ </Text>
              <Text italic>{line}</Text>
            </Text>
          </Box>
        ))}
      </Box>
    );
  });

  on('ui.render', { component: 'PromptHint' }, ($, e, next) => {
    const tail = hintTail(st.draft);
    if (tail === undefined || e.props.isShellMode === true) return next(e);
    return next({ ...e, props: { ...e.props, tail: e.props.tail === undefined ? tail : `${e.props.tail} · ${tail}` } });
  });
};
