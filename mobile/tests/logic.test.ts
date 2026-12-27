import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY, format, possiblePin, press, type Key } from '../lib/calculator.ts';
import { toHistory } from '../lib/chat.ts';
import { fromBase64, toBase64 } from '../lib/bytes.ts';
import { isGuessable } from '../lib/pin-rules.ts';
import { kilometres } from '../lib/distance.ts';
import { emergencySms } from '../lib/sms.ts';
import { readFileSync } from 'node:fs';
import { detectText } from '../lib/language.ts';
import { forget, previous, visit } from '../lib/trail.ts';
import { flatten, SOURCES, stringsFor } from '../lib/strings.ts';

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

test('typed text is answered in its own language', () => {
  for (const chosen of ['am', 'sid', 'en'] as const) {
    assert.equal(detectText('ባለቤቴ መታኝ', chosen), 'am');
    assert.equal(detectText('My husband hit me, what can I do?', chosen), 'en');
    assert.equal(detectText('Xxxxa yyyoo zzzate', chosen), chosen);
    assert.equal(detectText('123', chosen), chosen);
  }
});

test('the server has the same texts as the app', () => {
  const file = JSON.parse(readFileSync(new URL('../../backend/app/data/app_texts.json', import.meta.url), 'utf8'));
  const [am, en] = [flatten(SOURCES.am), flatten(SOURCES.en)];
  assert.deepEqual(Object.keys(am).sort(), Object.keys(en).sort());
  assert.deepEqual(file, Object.keys(en).map((key) => ({ key, am: am[key], en: en[key] })), 'run: npm run texts');
});

test('Sidama texts replace Amharic, and a missing one stays Amharic', () => {
  const t = stringsFor('sid', { exit: 'S1', 'privacy.1': 'S2', 'status.New.0': 'S3' });
  assert.equal(t.exit, 'S1');
  assert.deepEqual([t.privacy[0], t.privacy[1]], [SOURCES.am.privacy[0], 'S2']);
  assert.deepEqual(t.status.New, ['S3', SOURCES.am.status.New[1]]);
  assert.equal(t.back, SOURCES.am.back);
});

test('Back returns to the previous page, then further back, and ends at home', () => {
  forget();
  for (const page of ['/home', '/advisor', '/contact', '/contact', '/my-case']) visit(page);
  assert.equal(previous(), '/contact');
  visit('/contact'); // the page she came back to is opened again
  assert.equal(previous(), '/advisor');
  assert.equal(previous(), '/home');
  assert.equal(previous(), '/home');
  visit('/settings'); visit('/home');
  assert.equal(previous(), '/home', 'home starts afresh');
});

test('distance to a center', () => {
  const hawassa = { latitude: 7.0621, longitude: 38.4763 };
  assert.equal(kilometres(hawassa, hawassa), 0);
  // One hundredth of a degree to the north is 1.11 km anywhere on earth.
  assert.ok(Math.abs(kilometres(hawassa, { ...hawassa, latitude: 7.0721 }) - 1.11) < 0.01);
});

test('App lock is on until a PIN is kept, and a wrong or old kept PIN leaves it on', async () => {
  const saved = new Map<string, string>();
  Object.assign(globalThis, { localStorage: {
    getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k),
  } });
  const store = await import('../lib/store.web.ts');
  await store.finishSetup('482915');
  assert.equal(await store.keptPin(), null, 'on after first set-up');
  await store.keepPin('482915');
  assert.equal(await store.keptPin(), '482915', 'off: the app opens at once');
  await store.savePin('739104'); // the PIN changed, but the app stopped before the copy did
  assert.equal(await store.keptPin(), null, 'on again');
  await store.keepPin('739104');
  await store.keepPin(null);
  assert.equal(await store.keptPin(), null);
});
