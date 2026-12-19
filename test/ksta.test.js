import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kstaOrder, pickByOrder } from '../src/ksta.js';

const home = readFileSync(new URL('./fixtures/ksta_home.html', import.meta.url), 'utf8');
const art = (id) => ({ id, title: `T${id}`, link: `https://www.ksta.de/x-${id}`, teaser: '', image: null, paid: null });

test('kstaOrder returns article ids in page order, unique', () => {
  assert.deepEqual(kstaOrder(home), ['1443765', '1443460', '1443972', '1443716']);
});

test('kstaOrder skips author, puzzle and wordle links', () => {
  const ids = kstaOrder(home);
  for (const bad of ['457304', '635830', '109041']) assert.ok(!ids.includes(bad));
});

test('pickByOrder puts homepage matches first, then fills from feed', () => {
  const feed = ['1', '2', '3', '4', '5'].map(art);
  const got = pickByOrder(feed, ['4', '999', '2'], 4).map((a) => a.id);
  assert.deepEqual(got, ['4', '2', '1', '3']);
});

test('pickByOrder with empty ids takes first n feed items', () => {
  const feed = ['1', '2', '3'].map(art);
  assert.deepEqual(pickByOrder(feed, [], 2).map((a) => a.id), ['1', '2']);
});
