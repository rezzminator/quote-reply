import type { SessionMessage } from 'claude-code';
import { describe, expect, it } from 'vitest';
import { compose, labelText, rowsFailure, turnsBack } from '../plugins/quote-reply/src/compose';

const GOLDEN = 'On your last reply:\n> Every evening, Oskar walked the same route.\n> He carried a long brass pole.\nA reply to this part\n\nOn your reply 2 turns back:\n> VERDICT: The lamps are lit.\nA last one here\n\nclosing text';
const one = { quote: 'Every evening, Oskar walked the same route.\nHe carried a long brass pole.', comment: 'A reply to this part', requestId: 'r1' };
const two = { quote: 'VERDICT: The lamps are lit.', comment: 'A last one here', requestId: 'r2' };
const labels = (id: string | undefined) => ({ r1: labelText(0), r2: labelText(2) } as Record<string, string>)[id ?? ''];

describe('compose', () => {
  it.each([
    ['the sample', [one, two], 'closing text', GOLDEN],
    ['an empty comment leaves label + quote', [{ ...two, comment: '' }], 'closing text', 'On your reply 2 turns back:\n> VERDICT: The lamps are lit.\n\nclosing text'],
    ['no closing text ends after the last block', [one, two], '  ', 'On your last reply:\n> Every evening, Oskar walked the same route.\n> He carried a long brass pole.\nA reply to this part\n\nOn your reply 2 turns back:\n> VERDICT: The lamps are lit.\nA last one here'],
    ['a multi-line quote with a blank line', [{ quote: '\nfirst  \n\nthird\n\n', comment: 'c' }], '', '> first\n>\n> third\nc'],
    ['no label for a row that does not resolve', [{ ...one, requestId: 'r9' }, { quote: 'x', comment: 'y' }], 'end', '> Every evening, Oskar walked the same route.\n> He carried a long brass pole.\nA reply to this part\n\n> x\ny\n\nend'],
  ])('%s', (_name, replies, closing, expected) => {
    expect(compose(replies, closing, labels)).toBe(expected);
  });
});

describe('labels', () => {
  it.each([[0, 'On your last reply:'], [1, 'On your reply 1 turn back:'], [2, 'On your reply 2 turns back:']])('%i turns back reads %j', (n, text) => {
    expect(labelText(n)).toBe(text);
  });

  const m = (role: 'user' | 'assistant', uuid: string, toolResults?: SessionMessage['toolResults']): SessionMessage => ({ role, text: '', toolUses: [], uuid, ...(toolResults === undefined ? {} : { toolResults }) });
  const toolResult = [{ tool_use_id: 't', text: '', isError: false }] as unknown as SessionMessage['toolResults'];
  const rows = [m('user', 'u1'), m('assistant', 'a1'), m('user', 'u2'), m('assistant', 'a2'), m('user', 'tr', toolResult), m('assistant', 'a3'), m('user', 'u3'), m('assistant', 'a4'), m('user', 'u4')];
  it.each([
    ['the last reply', 'a4', 0],
    ['a tool loop is one turn', 'a2', 1],
    ['the turn before it', 'a1', 2],
    ['a row inside a turn counts the turns ending after it', 'a3', 1],
    ['a user row', 'u2', undefined],
    ['a row not in the transcript', 'zz', undefined],
    ['no row', undefined, undefined],
  ])('%s: %j is %j turns back', (_name, id, n) => {
    expect(turnsBack(rows, id)).toBe(n);
  });
});

// The hook kit cannot hand the plugin a chosen error, so the two causes are told apart here.
describe('rowsFailure', () => {
  it.each([
    ['$.session.messages is not available in this mode: no session is bound in this process (the REPL has not mounted and no headless session is built); catch it and carry on', 'info', 'rows-no-session'],
    ['EACCES: the transcript file is unreadable', 'warning', 'rows-unreadable'],
    ['', 'warning', 'rows-unreadable'],
  ])('%j is %s %s', (cause, level, event) => {
    expect(rowsFailure(cause)).toEqual({ level, event });
  });
});
