import type { QuoteReplyDraft } from '../contract';

// What quote-reply draws, as plain data. The band above the prompt holds one row per chip, then the quote waiting for
// its comment, wrapped, right above the box being typed in; the prompt's own hint line carries the keys. Nothing waiting: neither.

export const QUOTE_CHIP = 48;
/** The most rows the quote waiting for its comment takes above the prompt. */
export const PENDING_ROWS = 3;
export const COMMENT_CHIP = 32;
/** The narrowest a chip's quote is cut to before the row's Text truncates the rest. */
const QUOTE_MIN = 8;
/** Two spaces and `✕` after a chip's text. */
const REMOVE_CELLS = 3;

/** One chip row: its number, the quote cut to fit, and the comment cut, empty when there is none. */
export type ChipRow = { n: string; quote: string; comment: string };

/** `text` on one line, cut to `max` characters with `…` only when cut. */
export function cut(text: string, max: number): string {
  const line = text.replace(/\s+/g, ' ').trim();
  const chars = Array.from(line);
  return chars.length <= max ? line : `${chars.slice(0, max).join('')}…`;
}

/**
 * The chip rows, drawn `▌ {n} ❝{quote}❞ → {comment}  ✕`; the quote gives way first to fit `columns`.
 * shortcut: counts characters, not terminal cells; a wide character overflows, and the row's Text truncates it.
 */
export function bandRows(d: QuoteReplyDraft, columns: number): ChipRow[] | null {
  if (d.replies.length === 0) return null;
  return d.replies.map((r, i) => {
    const n = `▌ ${i + 1} `;
    const comment = r.comment === '' ? '' : ` → ${cut(r.comment, COMMENT_CHIP)}`;
    const room = columns - REMOVE_CELLS - Array.from(n).length - Array.from(comment).length - 3;
    return { n, quote: `❝${cut(r.quote, Math.max(QUOTE_MIN, Math.min(QUOTE_CHIP, room)))}❞`, comment };
  });
}

/** Two cells for the `┃ ` bar before each pending row. */
const BAR_CELLS = 2;

/**
 * The quote waiting for its comment, word-wrapped to `columns` less its bar, at most `PENDING_ROWS` rows, the last
 * ending `…` when cut; null when none waits.
 * shortcut: counts characters, not terminal cells; a wide character overflows, and the row's Text truncates it.
 */
export function pendingRows(d: QuoteReplyDraft, columns: number): string[] | null {
  if (d.pending === null) return null;
  const width = Math.max(QUOTE_MIN, columns - BAR_CELLS);
  const rows: string[] = [];
  let row: string[] = [];
  for (const word of cut(d.pending.quote, Number.MAX_SAFE_INTEGER).split(' ')) {
    let rest = Array.from(word);
    while (rest.length > 0) {
      const used = row.length === 0 ? 0 : Array.from(row.join(' ')).length + 1;
      if (row.length > 0 && used + rest.length > width) { rows.push(row.join(' ')); row = []; continue; }
      if (row.length === 0 && rest.length > width) { rows.push(rest.slice(0, width).join('')); rest = rest.slice(width); continue; }
      row.push(rest.join(''));
      rest = [];
    }
  }
  if (row.length > 0) rows.push(row.join(' '));
  if (rows.length <= PENDING_ROWS) return rows;
  const last = Array.from(rows[PENDING_ROWS - 1] ?? '');
  return [...rows.slice(0, PENDING_ROWS - 1), `${last.slice(0, width - 1).join('')}…`];
}

/** The text quote-reply adds to the prompt's hint line, or undefined when nothing waits. */
export function hintTail(d: QuoteReplyDraft): string | undefined {
  if (d.pending !== null) return '↳ Enter keeps your reply · Esc cancels';
  const n = d.replies.length;
  if (n === 0) return undefined;
  return `${n} ${n === 1 ? 'reply' : 'replies'} ready · Enter sends ${n === 1 ? 'it' : 'them'}`;
}
