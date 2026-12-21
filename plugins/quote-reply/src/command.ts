// `/quote-reply`: the one spec its registration uses, and what its arguments ask for.

export const COMMAND_SPEC = { name: 'quote-reply', description: 'Reply to the text selected in the chat; clear drops every quote waiting', argumentHint: '[clear]', immediate: true } as const;

export const USAGE = 'Usage: /quote-reply quotes the text selected in the chat; /quote-reply clear drops every quote waiting.';

/** `key`: as the reply key; `clear`: drop every chip and the pending quote; `usage`: any other argument. */
export function commandParse(args: string): 'key' | 'clear' | 'usage' {
  const word = args.trim().toLowerCase();
  if (word === '') return 'key';
  return word === 'clear' ? 'clear' : 'usage';
}
