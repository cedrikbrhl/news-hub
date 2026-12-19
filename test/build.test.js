import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSections, allFailed, SOURCES } from '../src/build.js';
import { parseFeed } from '../src/feeds.js';

const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const FILES = {
  'https://newsfeed.zeit.de/index': 'zeit.xml',
  'https://feed.ksta.de/feed/rss/index.rss': 'ksta.xml',
  'https://www.ksta.de/': 'ksta_home.html',
  'https://www.spiegel.de/index.rss': 'spiegel.xml',
  'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml': 'nyt.xml',
  'https://feed.express.de/feed/rss/index.rss': 'express.xml',
  'https://www.express.de/': 'express_home.html',
  'https://www.presseportal.de/rss/dienststelle_12415.rss2': 'polizei.xml',
};
const SPIEGEL_FIRST = parseFeed(fx('spiegel.xml'))[0].link;
const fakeFetch = async (url) => {
  if (url === SPIEGEL_FIRST) return '<script>{"isAccessibleForFree":false}</script>';
  if (!FILES[url]) throw new Error(`unexpected url ${url}`);
  return fx(FILES[url]);
};
const NOW = new Date('2026-12-19T09:00:00+01:00');
const build = (f = fakeFetch, now = NOW) => buildSections(f, now);
const get = (sections, key) => sections.find((s) => s.key === key);

test('six sources in mixing order, alternating Welt and Köln', async () => {
  const sections = await build();
  assert.deepEqual(sections.map((s) => s.key), ['zeit', 'ksta', 'spiegel', 'express', 'nyt', 'polizei']);
  assert.deepEqual(sections.map((s) => s.group), ['welt', 'koeln', 'welt', 'koeln', 'welt', 'koeln']);
  assert.ok(sections.every((s) => !s.error));
});

test('newspapers bring 8 articles each', async () => {
  const sections = await build();
  for (const k of ['zeit', 'ksta', 'express', 'nyt']) assert.equal(get(sections, k).articles.length, 8, k);
  // Spiegel-Fixture enthält drei alte Werbe-Einträge (Mai, 3. und 10. Dez.), die wegfallen
  assert.equal(get(sections, 'spiegel').articles.length, 7);
});

test('SOURCES have names and short labels', () => {
  assert.deepEqual(SOURCES.map((s) => s.short), ['Zeit', 'KStA', 'Spiegel', 'Express', 'NYT', 'Polizei']);
  assert.deepEqual(SOURCES.map((s) => s.name), ['Die Zeit', 'Kölner Stadt-Anzeiger', 'Der Spiegel', 'Express', 'New York Times', 'Polizei Köln']);
});

test('polizei: at most 5, only from the last 24 hours, newest first', async () => {
  const p = get(await build(), 'polizei').articles;
  assert.ok(p.length > 0 && p.length <= 5);
  for (const a of p) assert.ok(NOW - new Date(a.date) <= 24 * 3600e3, a.date);
  assert.ok(p.every((a, i) => i === 0 || a.date <= p[i - 1].date));
});

test('polizei without reports in 24 hours is empty, not an error', async () => {
  const p = get(await build(fakeFetch, new Date('2027-02-01T09:00:00Z')), 'polizei');
  assert.equal(p.error, false);
  assert.deepEqual(p.articles, []);
});

test('spiegel paid flag comes from the article page; unreachable pages stay null', async () => {
  const s = get(await build(), 'spiegel').articles;
  assert.equal(s[0].paid, true);
  assert.equal(s[1].paid, null);
});

test('zeit: own articles before dpa news', async () => {
  const z = get(await build(), 'zeit').articles;
  assert.ok(!z[0].link.includes('/news/'), z[0].link);
  const firstNews = z.findIndex((a) => a.link.includes('/news/'));
  assert.ok(z.slice(firstNews).every((a) => a.link.includes('/news/')));
});

test('express follows its homepage and has no shopping ads', async () => {
  const e = get(await build(), 'express').articles;
  assert.equal(e[0].id, '1444155');
  assert.ok(e.every((a) => !a.link.includes('/shoppingwelt/')));
});

test('a failing source becomes an error section, others stay fine', async () => {
  const flaky = async (url) => (url.includes('nytimes') ? Promise.reject(new Error('timeout')) : fakeFetch(url));
  const sections = await build(flaky);
  assert.equal(get(sections, 'nyt').error, true);
  assert.ok(sections.filter((s) => s.key !== 'nyt').every((s) => !s.error));
});

test('broken XML becomes an error section', async () => {
  const broken = async (url) => (url.includes('zeit') ? '<rss><channel><item>' : fakeFetch(url));
  assert.equal(get(await build(broken), 'zeit').error, true);
});

test('homepage failure still shows feed articles (KStA and Express)', async () => {
  const noHome = async (url) => (/^https:\/\/www\.(ksta|express)\.de\/$/.test(url) ? Promise.reject(new Error('x')) : fakeFetch(url));
  const sections = await build(noHome);
  for (const k of ['ksta', 'express']) {
    assert.equal(get(sections, k).error, false);
    assert.equal(get(sections, k).articles.length, 8);
  }
});

test('allFailed is true only when every section failed', async () => {
  assert.equal(allFailed(await build(async () => { throw new Error('offline'); })), true);
  assert.equal(allFailed(await build()), false);
});

test('writeSite writes index.html and copies the home screen icon', async () => {
  const { writeSite } = await import('../src/build.js');
  const { mkdtemp, readFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const dir = await mkdtemp(`${tmpdir()}/zs-`);
  await writeSite(dir, '<!DOCTYPE html>x');
  assert.equal(await readFile(`${dir}/index.html`, 'utf8'), '<!DOCTYPE html>x');
  assert.ok((await readFile(`${dir}/apple-touch-icon.png`)).length > 100);
  await rm(dir, { recursive: true });
});

test('review: articles older than 3 days are dropped from newspapers, undated ones stay', async () => {
  const item = (t, d) => `<item><title>${t}</title><link>https://www.spiegel.de/${t}</link>${d ? `<pubDate>${d}</pubDate>` : ''}</item>`;
  const feed = `<rss><channel>${item('alt', 'Thu, 07 May 2026 10:00:00 +0200')}${item('neu', 'Sat, 19 Dec 2026 07:00:00 +0100')}${item('ohne', '')}</channel></rss>`;
  const f = async (url) => (url === 'https://www.spiegel.de/index.rss' ? feed : fakeFetch(url));
  const titles = get(await build(f), 'spiegel').articles.map((a) => a.title);
  assert.deepEqual(titles, ['neu', 'ohne']);
});

test('review: allFailed also when no source has a single article', () => {
  assert.equal(allFailed([{ error: true, articles: [] }, { error: false, articles: [] }]), true);
  assert.equal(allFailed([{ error: true, articles: [] }, { error: false, articles: [{}] }]), false);
});
