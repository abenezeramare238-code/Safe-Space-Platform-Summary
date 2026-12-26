import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY, format, possiblePin, press, type Key } from '../lib/calculator.ts';
import { toHistory } from '../lib/chat.ts';
import { fromBase64, toBase64 } from '../lib/bytes.ts';
import { isGuessable } from '../lib/pin-rules.ts';
import { emergencySms } from '../lib/sms.ts';

const run = (keys: string) => keys.split(' ').flatMap((k) => (/^\d+$/.test(k) ? [...k] : [k])).reduce((s, k) => press(s, k as Key), EMPTY);

test('sums', () => {
  for (const [keys, answer] of [
    ['2 + 3 × 4 =', '14'], ['10 − 4 − 3 =', '3'], ['20 ÷ 4 ÷ 5 =', '1'], ['2 × 3 + 4 × 5 =', '26'], ['0 . 1 + 0 . 2 =', '0.3'],
    ['5 ÷ 0 =', 'Error'], ['5 ÷ 0 = 7 + 1 =', '8'], ['5 + × 3 =', '15'], ['5 + =', '5'], ['50 % =', '0.5'], ['9 ± + 4 =', '-5'],
    ['2 + 3 = × 2 =', '10'], ['2 + 3 = 7', '7'], ['12 ⌫ ⌫', '0'], ['1 + 1 AC', '0'], ['10 − 2 × 3 + 1 =', '5'],
  ]) assert.equal(run(keys).entry, answer, keys);
  assert.equal(format('1234567.891'), '1,234,567.891');
  assert.equal(format('-1234'), '-1,234');
});

test('six digits and "=" is an ordinary sum on screen', () => {
  assert.equal(run('482915 =').entry, '482915');
});

test('only six digits typed alone can be a PIN', () => {
  assert.equal(possiblePin(run('482915')), '482915');
  assert.equal(possiblePin(run('048291')), '048291', 'a leading zero is kept');
  assert.equal(possiblePin(run('4829156 ⌫')), '482915');
  assert.equal(possiblePin(run('1 + 1 = 482915')), '482915');
  for (const keys of ['48291', '4829155', '1 + 482915', '482915 .', '482915 ±', '482915 =', '48 . 2915']) {
    assert.equal(possiblePin(run(keys)), null, keys);
  }
});

test('guessable PINs', () => {
  for (const pin of ['000000', '123456', '654321', '121212', '123123']) assert.ok(isGuessable(pin), pin);
  for (const pin of ['482915', '100000', '112358']) assert.ok(!isGuessable(pin), pin);
});

test('emergency SMS is one plain message with the place', () => {
  const text = emergencySms({ latitude: 7.0512345, longitude: 38.4712345, accuracy: 9, isLastKnown: true });
  assert.match(text, /Last known location: 7\.05123,38\.47123/);
  assert.ok(text.length <= 160 && /^[\x20-\x7e]+$/.test(text));
  assert.match(emergencySms(null), /not available/);
});

test('history starts with her and leaves out built-in answers', () => {
  const m = (role: 'user' | 'assistant', modelText?: string) => ({ id: '', role, text: 'x', language: 'en' as const, modelText });
  assert.deepEqual(toHistory([m('user'), m('assistant'), m('user', 'a'), m('assistant', 'b'), m('user', 'c')], 2), [{ role: 'user', content: 'c' }]);
});

test('base64 round trip', () => {
  const bytes = Uint8Array.from({ length: 70_000 }, (_, i) => i % 256);
  assert.deepEqual(fromBase64(toBase64(bytes)), bytes);
});
