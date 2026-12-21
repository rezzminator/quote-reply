import { describe, expect, it } from 'vitest';
import { commandParse, COMMAND_SPEC } from '../plugins/quote-reply/src/command';

describe('command', () => {
  it('is /quote-reply', () => {
    expect([COMMAND_SPEC.name, COMMAND_SPEC.argumentHint]).toEqual(['quote-reply', '[clear]']);
  });

  it.each([['', 'key'], ['  ', 'key'], ['clear', 'clear'], [' CLEAR ', 'clear'], ['all', 'usage'], ['clear now', 'usage']])('%j asks for %s', (args, out) => {
    expect(commandParse(args)).toBe(out);
  });
});
