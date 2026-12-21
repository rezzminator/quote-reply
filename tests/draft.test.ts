import { describe, expect, it } from 'vitest';
import type { QuoteReplyDraft } from '../plugins/quote-reply/contract';
import { draftEnter, draftEscape, draftKey, draftRead, draftRemove, draftSubmit, DRAFT_EMPTY, quoteClean } from '../plugins/quote-reply/src/draft';

const A = { quote: 'Every evening, Oskar walked the same route.', requestId: 'row-a' };
const B = { quote: 'VERDICT: The lamps are lit.', requestId: 'row-b' };
const chipA = { ...A, comment: 'A reply to this part' };
const draft = (replies: QuoteReplyDraft['replies'], pending: QuoteReplyDraft['pending']): QuoteReplyDraft => ({ replies, pending });
const sel = (q: { quote: string; requestId?: string }) => ({ text: q.quote, ...(q.requestId === undefined ? {} : { requestId: q.requestId }) });
const typed = (text: string) => ({ text, isCommand: false, originKind: 'composer', isMeta: false });

describe('draft: the flow of each key, Enter, submit, Escape and ✕', () => {
  it.each([
    ['key with nothing selected: a toast, no change', () => draftKey(draft([chipA], null), undefined, 'x'), { next: draft([chipA], null), toast: 'Select text in the chat first', isBoxCleared: false }],
    ['key with a blank selection: a toast, no change', () => draftKey(DRAFT_EMPTY, { text: ' \n ' }, ''), { next: DRAFT_EMPTY, toast: 'Select text in the chat first', isBoxCleared: false }],
    ['key with no quote pending: the selection becomes pending, the box kept', () => draftKey(DRAFT_EMPTY, sel(A), 'typed'), { next: draft([], A), isBoxCleared: false }],
    ['key while pending, box non-empty: chip with the box as comment, box cleared, new pending', () => draftKey(draft([], A), sel(B), '  A reply to this part \n'), { next: draft([chipA], B), isBoxCleared: true }],
    ['key while pending, box empty: the new selection replaces the pending', () => draftKey(draft([], A), sel(B), '  '), { next: draft([], B), isBoxCleared: false }],
    ['key with the pending selection again: no-op', () => draftKey(draft([], A), sel(A), 'typed'), { next: draft([], A), isBoxCleared: false }],
    ['key with the same text in another row: replaces', () => draftKey(draft([], A), { text: A.quote }, ''), { next: draft([], { quote: A.quote }), isBoxCleared: false }],
    ['Enter while pending, box non-empty: chip, nothing sent', () => draftEnter(draft([], A), 'A reply to this part'), { action: 'hold', next: draft([chipA], null) }],
    ['Enter while pending, box empty: chip with an empty comment', () => draftEnter(draft([], A), ''), { action: 'hold', next: draft([{ ...A, comment: '' }], null) }],
    ['Enter while pending, box opening with /: passes on, so a slash command runs', () => draftEnter(draft([], A), ' /quote-reply clear'), { action: 'pass' }],
    ['Enter, no pending, chips, box non-empty: passes on to the submit, which sends', () => draftEnter(draft([chipA], null), 'closing'), { action: 'pass' }],
    ['submit, no pending, chips, text: sends chips + text', () => draftSubmit(draft([chipA], null), typed('closing')), { action: 'send', replies: [chipA], closing: 'closing', next: DRAFT_EMPTY }],
    ['Enter, no pending, chips, box empty: sends the chips alone', () => draftEnter(draft([chipA], null), ' '), { action: 'send', replies: [chipA], next: DRAFT_EMPTY }],
    ['Enter with nothing waiting: untouched', () => draftEnter(DRAFT_EMPTY, ''), { action: 'pass' }],
    ['submit with nothing waiting: untouched', () => draftSubmit(DRAFT_EMPTY, typed('hello')), { action: 'pass' }],
    ['submit while pending (Enter unheld): chip, nothing sent', () => draftSubmit(draft([], A), typed('A reply to this part')), { action: 'hold', next: draft([chipA], null) }],
    ['submit of the comment an Enter already held: held, draft unchanged', () => draftSubmit(draft([chipA], null), typed('A reply to this part'), 'A reply to this part'), { action: 'hold', next: draft([chipA], null) }],
    ['submit of other text after a held Enter: sends', () => draftSubmit(draft([chipA], null), typed('closing'), 'A reply to this part'), { action: 'send', replies: [chipA], closing: 'closing', next: DRAFT_EMPTY }],
    ['Escape while pending: pending dropped, chips stay', () => draftEscape(draft([chipA], B)), { isTaken: true, next: draft([chipA], null) }],
    ['Escape with nothing pending: passes on', () => draftEscape(draft([chipA], null)), { isTaken: false }],
    ['✕ removes that chip', () => draftRemove(draft([chipA, { ...B, comment: '' }], A), 0), draft([{ ...B, comment: '' }], A)],
    ['✕ past the chips changes nothing', () => draftRemove(draft([chipA], null), 1), draft([chipA], null)],
    ['a slash command passes, draft kept', () => draftSubmit(draft([chipA], A), { ...typed('/model'), isCommand: true }), { action: 'pass' }],
    ['a prompt not from the composer passes, draft kept', () => draftSubmit(draft([chipA], A), { ...typed('x'), originKind: 'plugin' }), { action: 'pass' }],
    ['an isMeta prompt passes, draft kept', () => draftSubmit(draft([chipA], A), { ...typed('x'), isMeta: true }), { action: 'pass' }],
  ])('%s', (_name, run, expected) => {
    expect(run()).toEqual(expected);
  });
});

describe('draftRead: the stored value', () => {
  it.each([
    [{ replies: [chipA], pending: B }, draft([chipA], B)],
    [{ replies: [{ quote: 'q', comment: '' }], pending: null }, draft([{ quote: 'q', comment: '' }], null)],
    [undefined, DRAFT_EMPTY],
    ['text', DRAFT_EMPTY],
    [{ replies: 'x', pending: null }, DRAFT_EMPTY],
    [{ replies: [{ quote: 'q' }], pending: null }, DRAFT_EMPTY],
    [{ replies: [], pending: { quote: 3 } }, DRAFT_EMPTY],
    [{ replies: [{ quote: 'q', comment: 'c', requestId: 7 }], pending: null }, DRAFT_EMPTY],
  ])('%j reads as %j', (raw, expected) => {
    expect(draftRead(raw)).toEqual(expected);
  });
});

describe('quoteClean', () => {
  it.each([
    ['\n\n  line one  \n\nline two\t\n \n', '  line one\n\nline two'],
    ['one', 'one'],
    ['a\r\nb', 'a\nb'],
    ['  \n ', ''],
  ])('%j cleans to %j', (raw, expected) => {
    expect(quoteClean(raw)).toBe(expected);
  });
});
