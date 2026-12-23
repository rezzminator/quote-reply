import type { SessionMessage } from 'claude-code';
import type { QuoteReplyReply } from '../contract';
import { quoteClean } from './draft';

// The prompt the model receives: per chip one block (label line, the quote with every line prefixed `> `, the
// comment), blocks separated by one blank line, the closing text last. The only place this format exists.

/** The label of a quote whose row is the assistant reply `n` turns back. */
export function labelText(n: number): string {
  if (n === 0) return 'On your last reply:';
  return `On your reply ${n} ${n === 1 ? 'turn' : 'turns'} back:`;
}

/**
 * How many main-conversation assistant turns ended after the one holding the row `requestId`; undefined when the row
 * is absent from `messages` or is not an assistant message. A turn is a user message carrying no tool results,
 * counted once an assistant message follows it.
 */
export function turnsBack(messages: readonly SessionMessage[], requestId: string | undefined): number | undefined {
  if (requestId === undefined) return undefined;
  const at = messages.findIndex((m) => m.uuid === requestId);
  if (at < 0 || messages[at]!.role !== 'assistant') return undefined;
  let n = 0;
  let isOpen = false;
  for (const m of messages.slice(at + 1)) {
    if (m.role === 'user' && (m.toolResults === undefined || m.toolResults.length === 0)) isOpen = true;
    else if (m.role === 'assistant' && isOpen) {
      n += 1;
      isOpen = false;
    }
  }
  return n;
}

/**
 * The log row of a transcript read that threw `cause`. No session bound (a headless or not yet mounted Claude Code)
 * is a normal state nobody has to act on; anything else is a warning.
 */
export function rowsFailure(cause: string): { level: 'info' | 'warning'; event: 'rows-no-session' | 'rows-unreadable' } {
  return cause.includes('no session is bound') ? { level: 'info', event: 'rows-no-session' } : { level: 'warning', event: 'rows-unreadable' };
}

function block(reply: QuoteReplyReply, label: string | undefined): string {
  const quote = quoteClean(reply.quote).split('\n').map((line) => (line === '' ? '>' : `> ${line}`));
  return [...(label === undefined ? [] : [label]), ...quote, ...(reply.comment === '' ? [] : [reply.comment])].join('\n');
}

export function compose(replies: readonly QuoteReplyReply[], closing: string, labelOf: (requestId: string | undefined) => string | undefined): string {
  const blocks = replies.map((r) => block(r, labelOf(r.requestId)));
  if (closing.trim() !== '') blocks.push(closing.trim());
  return blocks.join('\n\n');
}
