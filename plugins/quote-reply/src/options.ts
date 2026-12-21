// The plugin's one option, `key`: the reply key at the prompt. The variable QUOTE_REPLY_KEY beats the option, the option
// beats the default; a value unset or blank is absent; a value that is not `alt+` or a `ctrl+x` chord with one lowercase
// letter is named in `errors` and the default applies.

export const ENV = { key: 'QUOTE_REPLY_KEY' } as const;
export const DEFAULT_KEY = 'alt+r';
export const KEY_LETTERS: readonly string[] = Array.from('abcdefghijklmnopqrstuvwxyz');
/** Every chord the option can name: the hooks' matchers list them all, so the option needs no hook that hears every key. */
export const KEY_CHORDS: readonly string[] = KEY_LETTERS.map((letter) => `ctrl+x ${letter}`);
export const KEY_ALTS: readonly string[] = KEY_LETTERS.map((letter) => `alt+${letter}`);
/**
 * The character a Mac types for Option and a letter when the terminal does not send Option as Alt (VS Code's and
 * Terminal's default), so `alt+{letter}` works there too; the dead keys e, i, n, u type nothing alone and have none.
 * shortcut: the US layout's characters; on another layout the person turns on Option as Alt (Meta) in the terminal.
 */
export const MAC_OPTION: Readonly<Record<string, string>> = {
  a: 'å', b: '∫', c: 'ç', d: '∂', f: 'ƒ', g: '©', h: '˙', j: '∆', k: '˚', l: '¬', m: 'µ',
  o: 'ø', p: 'π', q: 'œ', r: '®', s: 'ß', t: '†', v: '√', w: '∑', x: '≈', y: '¥', z: 'Ω',
};

export type Options = { key: string; errors: string[] };
/** A key as `ui.key` hands it: the chord spelled whole, or the character with its modifiers. */
export type KeyPress = { key: string; ctrl?: boolean; meta?: boolean };

export function resolveOptions(options: Readonly<Record<string, unknown>>, env: Readonly<Record<string, string | undefined>> = {}): Options {
  const set = env[ENV.key];
  const fromEnv = set !== undefined && set.trim() !== '';
  const raw: unknown = fromEnv ? set : options.key;
  const label = fromEnv ? ENV.key : 'option key';
  if (raw === undefined || (typeof raw === 'string' && raw.trim() === '')) return { key: DEFAULT_KEY, errors: [] };
  const key = typeof raw === 'string' ? raw.trim() : '';
  if (KEY_ALTS.includes(key) || KEY_CHORDS.includes(key)) return { key, errors: [] };
  return { key: DEFAULT_KEY, errors: [`${label} ${JSON.stringify(raw)} ignored: use alt+ or ctrl+x with one lowercase letter, such as ${DEFAULT_KEY}`] };
}

/** True when `press` is the reply key `key` names: the chord itself, or the letter with Alt, or its Mac Option character. */
export function keyIsReply(key: string, press: KeyPress): boolean {
  if (KEY_CHORDS.includes(key)) return press.key === key;
  if (press.ctrl === true) return false;
  const letter = key.slice('alt+'.length);
  return press.meta === true ? press.key === letter : press.key === MAC_OPTION[letter];
}
