/** One quoted part of the transcript: the selection's text, and the transcript row it lies in when it lies in one. */
export type QuoteReplyQuote = {
  quote: string;
  /** The row's id as `$.ui.selection()` gave it; absent when the selection spanned several rows or lay outside the transcript. */
  requestId?: string;
};

/** A quote with the comment the person typed for it: one chip in the band, one block of the prompt sent. */
export type QuoteReplyReply = QuoteReplyQuote & { comment: string };

/** The draft for one chat: the chips waiting, oldest first, and the quote waiting for its comment; null when none waits. */
export type QuoteReplyDraft = { replies: QuoteReplyReply[]; pending: QuoteReplyQuote | null };

declare module 'claude-code' {
  interface PluginState {
    'quote-reply': {
      /** Kept with the transcript: a resume and a hot reload bring it back, a new session and /clear start empty. */
      draft: QuoteReplyDraft;
    };
  }
}
