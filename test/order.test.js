import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { homeOrder, pickByOrder, ownFirst } from '../src/order.js';

const home = readFileSync(new URL('./fixtures/ksta_home.html', import.meta.url), 'utf8');
const art = (id) => ({ id, title: `T${id}`, link: `https://www.ksta.de/x-${id}`, teaser: '', image: null, paid: null });

test('homeOrder returns article ids in page order, unique', () => {
  assert.deepEqual(homeOrder(home, 'www.ksta.de'), ['1443765', '1443460', '1443972', '1443716']);
});

test('kstaOrder skips author, puzzle and wordle links', () => {
  const ids = homeOrder(home, 'www.ksta.de');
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

const exHome = readFileSync(new URL('./fixtures/express_home.html', import.meta.url), 'utf8');

test('homeOrder on Express skips newsroom, shopping, author pages and duplicates', () => {
  assert.deepEqual(homeOrder(exHome, 'www.express.de'), ['1444155', '1444156', '1444159']);
});

test('homeOrder ignores links of other hosts', () => {
  const html = '<a href="https://www.ksta.de/koeln/a-1234567">x</a><a href="/koeln/b-7654321">y</a>';
  assert.deepEqual(homeOrder(html, 'www.express.de'), ['7654321']);
});

test('ownFirst puts own articles before agency items, keeping order inside each', () => {
  const items = ['news/1', 'politik/2', 'news/3', 'kultur/4'].map((p) => ({ link: `https://www.zeit.de/${p}` }));
  const out = ownFirst(items, (a) => a.link.includes('/news/')).map((a) => a.link.slice(20));
  assert.deepEqual(out, ['politik/2', 'kultur/4', 'news/1', 'news/3']);
});
