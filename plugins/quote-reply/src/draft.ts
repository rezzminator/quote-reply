import type { QuoteReplyDraft, QuoteReplyQuote, QuoteReplyReply } from '../contract';

// The draft's transitions: what the reply key, Enter, a submitted prompt, Escape and a chip's ✕ do to the quotes
// waiting. Every function is pure; the hooks module reads the selection and the box, applies the answer, writes it.

export const DRAFT_EMPTY: QuoteReplyDraft = { replies: [], pending: null };
export const NO_SELECTION = 'Select text in the chat first';

function quoteRead(raw: unknown): QuoteReplyQuote | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { quote, requestId } = raw as Record<string, unknown>;
  if (typeof quote !== 'string' || (requestId !== undefined && typeof requestId !== 'string')) return undefined;
  return requestId === undefined ? { quote } : { quote, requestId };
}

/** A stored value as a draft; one that does not parse reads as empty. */
export function draftRead(raw: unknown): QuoteReplyDraft {
  if (typeof raw !== 'object' || raw === null) return DRAFT_EMPTY;
  const { replies, pending } = raw as Record<string, unknown>;
  if (!Array.isArray(replies)) return DRAFT_EMPTY;
  const read: QuoteReplyReply[] = [];
  for (const r of replies) {
    const q = quoteRead(r);
    const comment = (r as Record<string, unknown> | null)?.comment;
    if (q === undefined || typeof comment !== 'string') return DRAFT_EMPTY;
    read.push({ ...q, comment });
  }
  const p = pending === null || pending === undefined ? null : quoteRead(pending);
  if (p === undefined) return DRAFT_EMPTY;
  return { replies: read, pending: p };
}

/** The selection as it is quoted: trailing whitespace of each line trimmed, leading and trailing blank lines dropped. */
export function quoteClean(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trimEnd());
  while (lines.length > 0 && lines[0] === '') lines.shift();
  while (lines.length > 0 && lines.at(-1) === '') lines.pop();
  return lines.join('\n');
}

function commentOf(box: string): string {
  return box.trim();
}

/** A box opening with `/` may be a slash command: the submit tells, so Enter leaves it to the submit. */
function isSlash(box: string): boolean {
  return box.trimStart().startsWith('/');
}

function commit(d: QuoteReplyDraft, box: string): QuoteReplyReply[] {
  return d.pending === null ? d.replies : [...d.replies, { ...d.pending, comment: commentOf(box) }];
}

/**
 * The reply key (or `/quote-reply`): `selection` as `$.ui.selection()` gave it, `box` the prompt box's text.
 * `isBoxCleared`: the box's text became a chip's comment and the box must be emptied.
 */
export function draftKey(d: QuoteReplyDraft, selection: { text: string; requestId?: string } | undefined, box: string): { next: QuoteReplyDraft; toast?: string; isBoxCleared: boolean } {
  const quote = selection === undefined ? '' : quoteClean(selection.text);
  if (quote === '') return { next: d, toast: NO_SELECTION, isBoxCleared: false };
  const picked: QuoteReplyQuote = selection?.requestId === undefined ? { quote } : { quote, requestId: selection.requestId };
  if (d.pending !== null && d.pending.quote === quote && d.pending.requestId === picked.requestId) return { next: d, isBoxCleared: false };
  if (d.pending !== null && box.trim() !== '') return { next: { replies: commit(d, box), pending: picked }, isBoxCleared: true };
  return { next: { replies: d.replies, pending: picked }, isBoxCleared: false };
}

/**
 * Enter at the prompt, before the box is submitted. `pass`: Enter goes on untouched. `hold`: the pending quote became
 * a chip with the box's text, the box is emptied and nothing is sent; a box opening with `/` passes, so a slash command
 * runs and the submit holds any other such text. `send`: the box is empty and chips wait: they
 * are filled into the box as the composed prompt and leave the draft, and the same Enter submits it.
 */
export function draftEnter(d: QuoteReplyDraft, box: string): { action: 'pass' } | { action: 'hold'; next: QuoteReplyDraft } | { action: 'send'; replies: QuoteReplyReply[]; next: QuoteReplyDraft } {
  if (isSlash(box)) return { action: 'pass' };
  if (d.pending !== null) return { action: 'hold', next: { replies: commit(d, box), pending: null } };
  if (d.replies.length === 0 || box.trim() !== '') return { action: 'pass' };
  return { action: 'send', replies: d.replies, next: DRAFT_EMPTY };
}

export type DraftPrompt = { text: string; isCommand: boolean; originKind: string; isMeta: boolean };

/**
 * A prompt being submitted. `pass`: it goes on untouched, draft kept: a slash command, a prompt the person did not
 * type, an isMeta prompt, or nothing waiting. `hold`: a quote was pending (Enter reached the submit unheld): the text
 * becomes its comment and nothing is sent. `send`: the chips go out with the text as the closing; the draft keeps
 * only what is not sent, written once the send is through. `held`: the comment an Enter already made a chip while its
 * key went on; that Enter's submit, carrying it, is held with the draft unchanged.
 */
export function draftSubmit(d: QuoteReplyDraft, prompt: DraftPrompt, held?: string): { action: 'pass' } | { action: 'hold'; next: QuoteReplyDraft } | { action: 'send'; replies: QuoteReplyReply[]; closing: string; next: QuoteReplyDraft } {
  if (prompt.isCommand || prompt.originKind !== 'composer' || prompt.isMeta) return { action: 'pass' };
  if (held !== undefined && prompt.text === held) return { action: 'hold', next: d };
  if (d.pending !== null) return { action: 'hold', next: { replies: commit(d, prompt.text), pending: null } };
  if (d.replies.length === 0) return { action: 'pass' };
  return { action: 'send', replies: d.replies, closing: prompt.text, next: DRAFT_EMPTY };
}

/** Escape: taken only while a quote is pending, which it drops; chips stay. */
export function draftEscape(d: QuoteReplyDraft): { isTaken: false } | { isTaken: true; next: QuoteReplyDraft } {
  return d.pending === null ? { isTaken: false } : { isTaken: true, next: { replies: d.replies, pending: null } };
}

/** A chip's ✕: removes the chip at `index` (0-based); an index past the chips changes nothing. */
export function draftRemove(d: QuoteReplyDraft, index: number): QuoteReplyDraft {
  if (index < 0 || index >= d.replies.length) return d;
  return { replies: d.replies.filter((_, i) => i !== index), pending: d.pending };
}
