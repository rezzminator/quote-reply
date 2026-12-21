import { describe, expect, it } from 'vitest';
import { DEFAULT_KEY, ENV, KEY_ALTS, KEY_CHORDS, keyIsReply, MAC_OPTION, resolveOptions } from '../plugins/quote-reply/src/options';

const ignored = (label: string, raw: string) => `${label} ${raw} ignored: use alt+ or ctrl+x with one lowercase letter, such as alt+r`;

describe('options', () => {
  it('the default and the variable', () => {
    expect([DEFAULT_KEY, ENV, KEY_CHORDS.length, KEY_CHORDS[0], KEY_CHORDS[25], KEY_ALTS.length, KEY_ALTS[0], KEY_ALTS[25], MAC_OPTION.r])
      .toEqual(['alt+r', { key: 'QUOTE_REPLY_KEY' }, 26, 'ctrl+x a', 'ctrl+x z', 26, 'alt+a', 'alt+z', '®']);
  });

  it.each([
    [{}, {}, { key: 'alt+r', errors: [] }],
    [{ key: '' }, {}, { key: 'alt+r', errors: [] }],
    [{ key: ' ctrl+x w ' }, {}, { key: 'ctrl+x w', errors: [] }],
    [{ key: 'alt+q' }, {}, { key: 'alt+q', errors: [] }],
    [{ key: 'ctrl+x w' }, { QUOTE_REPLY_KEY: 'ctrl+x t' }, { key: 'ctrl+x t', errors: [] }],
    [{ key: 'ctrl+x w' }, { QUOTE_REPLY_KEY: '  ' }, { key: 'ctrl+x w', errors: [] }],
    [{ key: 'ctrl+r' }, {}, { key: 'alt+r', errors: [ignored('option key', '"ctrl+r"')] }],
    [{ key: 'alt+R' }, {}, { key: 'alt+r', errors: [ignored('option key', '"alt+R"')] }],
    [{ key: 'ctrl+x Q' }, {}, { key: 'alt+r', errors: [ignored('option key', '"ctrl+x Q"')] }],
    [{ key: 7 }, {}, { key: 'alt+r', errors: [ignored('option key', '7')] }],
    [{}, { QUOTE_REPLY_KEY: 'ctrl+x 1' }, { key: 'alt+r', errors: [ignored('QUOTE_REPLY_KEY', '"ctrl+x 1"')] }],
  ])('option %j, variables %j resolve to %j', (options, env, expected) => {
    expect(resolveOptions(options, env)).toEqual(expected);
  });

  it.each([
    ['alt+r', { key: 'r', meta: true }, true],
    ['alt+r', { key: '®' }, true],
    ['alt+r', { key: 'r' }, false],
    ['alt+r', { key: 'q', meta: true }, false],
    ['alt+r', { key: 'r', meta: true, ctrl: true }, false],
    ['alt+r', { key: '®', meta: true }, false],
    ['alt+r', { key: 'œ' }, false],
    ['alt+e', { key: 'e', meta: true }, true],
    ['alt+e', { key: '´' }, false],
    ['ctrl+x q', { key: 'ctrl+x q' }, true],
    ['ctrl+x q', { key: 'q', meta: true }, false],
    ['ctrl+x q', { key: 'œ' }, false],
  ])('key %s, press %j: reply %s', (key, press, expected) => {
    expect(keyIsReply(key, press)).toBe(expected);
  });
});
