import { describe, expect, it } from 'vitest';
import { bandRows, cut, hintTail, pendingRows } from '../plugins/quote-reply/src/band';

const long = 'Every evening, Oskar walked the same route through the old town.';
const chip = { quote: long, comment: 'A reply to this part that runs past the cut', requestId: 'r' };

describe('band', () => {
  it.each([
    ['nothing waiting: no band', { replies: [], pending: null }, 200, null],
    ['a pending quote alone: no band', { replies: [], pending: { quote: long } }, 200, null],
    ['one chip without a comment', { replies: [{ quote: 'Short.\nTwo lines', comment: '' }], pending: null }, 200, [{ n: '▌ 1 ', quote: '❝Short. Two lines❞', comment: '' }]],
    ['two chips, cut quote and comment', { replies: [chip, { ...chip, comment: 'ok' }], pending: null }, 200, [
      { n: '▌ 1 ', quote: '❝Every evening, Oskar walked the same route throu…❞', comment: ' → A reply to this part that runs p…' },
      { n: '▌ 2 ', quote: '❝Every evening, Oskar walked the same route throu…❞', comment: ' → ok' },
    ]],
    ['narrow: the quote gives way first', { replies: [{ quote: long, comment: 'ok' }], pending: null }, 30, [{ n: '▌ 1 ', quote: '❝Every evening, …❞', comment: ' → ok' }]],
    ['narrowest: the quote keeps its floor', { replies: [{ quote: long, comment: 'ok' }], pending: null }, 10, [{ n: '▌ 1 ', quote: '❝Every ev…❞', comment: ' → ok' }]],
  ])('%s', (_name, d, columns, expected) => {
    expect(bandRows(d, columns)).toEqual(expected);
  });

  it.each([
    ['nothing waiting: no tail', { replies: [], pending: null }, undefined],
    ['a pending quote: the keys', { replies: [chip], pending: { quote: long } }, '↳ Enter keeps your reply · Esc cancels'],
    ['one chip', { replies: [chip], pending: null }, '1 reply ready · Enter sends it'],
    ['two chips', { replies: [chip, chip], pending: null }, '2 replies ready · Enter sends them'],
  ])('hint tail: %s', (_name, d, expected) => {
    expect(hintTail(d)).toBe(expected);
  });

  it.each([
    ['nothing pending: no rows', null, 200, null],
    ['a short quote: one row, whitespace folded', 'Every evening,\n  Oskar walked.', 200, ['Every evening, Oskar walked.']],
    ['exactly the width: one row', 'abcd efgh', 11, ['abcd efgh']],
    ['one past the width: two rows', 'abcd efgh', 10, ['abcd', 'efgh']],
    ['a word wider than the row splits', 'abcdefghijklmnop', 10, ['abcdefgh', 'ijklmnop']],
    ['three rows: whole', 'aaaaaaaaaa bbbbbbbbbb cccccccccc', 12, ['aaaaaaaaaa', 'bbbbbbbbbb', 'cccccccccc']],
    ['four rows: the third cut', 'aaaaaaaaaa bbbbbbbbbb cccccccccc d', 12, ['aaaaaaaaaa', 'bbbbbbbbbb', 'ccccccccc…']],
    ['the long quote at 20 columns', long, 20, ['Every evening,', 'Oskar walked the', 'same route throug…']],
  ])('pending rows: %s', (_name, quote, columns, expected) => {
    expect(pendingRows({ replies: [], pending: quote === null ? null : { quote } }, columns)).toEqual(expected);
  });

  it.each([['abc', 3, 'abc'], ['abcd', 3, 'abc…'], [' a\n b ', 9, 'a b']])('cut %j at %i is %j', (text, max, out) => {
    expect(cut(text, max)).toBe(out);
  });
});
