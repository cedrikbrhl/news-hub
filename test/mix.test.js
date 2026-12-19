import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mixByRank } from '../src/mix.js';

const sec = (key, group, n, extra = {}) => ({
  key, short: key.toUpperCase(), group, lang: 'de', error: false,
  articles: Array.from({ length: n }, (_, i) => ({ id: `${key}${i + 1}`, title: `${key}${i + 1}` })), ...extra,
});

test('mixByRank takes round by round in source order', () => {
  const out = mixByRank([sec('a', 'welt', 3), sec('b', 'koeln', 1), sec('c', 'welt', 2)]);
  assert.deepEqual(out.map((x) => x.id), ['a1', 'b1', 'c1', 'a2', 'c2', 'a3']);
});

test('each mixed item knows its source', () => {
  const [first] = mixByRank([sec('nyt', 'welt', 1, { lang: 'en' })]);
  assert.deepEqual(first.source, { key: 'nyt', short: 'NYT', group: 'welt', lang: 'en' });
});

test('failed and empty sources are simply skipped', () => {
  const out = mixByRank([sec('a', 'welt', 0, { error: true }), sec('b', 'koeln', 1), sec('c', 'welt', 0)]);
  assert.deepEqual(out.map((x) => x.id), ['b1']);
});
