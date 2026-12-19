import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSections, SOURCES } from '../src/build.js';

const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const FILES = {
  'https://newsfeed.zeit.de/index': 'zeit.xml',
  'https://feed.ksta.de/feed/rss/index.rss': 'ksta.xml',
  'https://www.ksta.de/': 'ksta_home.html',
  'https://www.spiegel.de/index.rss': 'spiegel.xml',
  'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml': 'nyt.xml',
};
const fakeFetch = async (url) => {
  if (!FILES[url]) throw new Error(`unexpected url ${url}`);
  return fx(FILES[url]);
};

test('builds four sections in order with 8 articles each', async () => {
  const sections = await buildSections(fakeFetch);
  assert.deepEqual(sections.map((s) => s.key), ['zeit', 'ksta', 'spiegel', 'nyt']);
  for (const s of sections) {
    assert.equal(s.error, false, s.key);
    assert.equal(s.articles.length, 8, s.key);
  }
});

test('a failing source becomes an error section, others stay fine', async () => {
  const flaky = async (url) => {
    if (url.includes('nytimes')) throw new Error('timeout');
    return fakeFetch(url);
  };
  const sections = await buildSections(flaky);
  const nyt = sections.find((s) => s.key === 'nyt');
  assert.equal(nyt.error, true);
  assert.deepEqual(nyt.articles, []);
  assert.ok(sections.filter((s) => s.key !== 'nyt').every((s) => !s.error));
});

test('broken XML becomes an error section', async () => {
  const broken = async (url) => (url.includes('zeit') ? '<rss><channel><item>' : fakeFetch(url));
  const zeit = (await buildSections(broken)).find((s) => s.key === 'zeit');
  assert.equal(zeit.error, true);
});

test('ksta homepage failure still shows feed articles', async () => {
  const noHome = async (url) => (url === 'https://www.ksta.de/' ? Promise.reject(new Error('x')) : fakeFetch(url));
  const ksta = (await buildSections(noHome)).find((s) => s.key === 'ksta');
  assert.equal(ksta.error, false);
  assert.equal(ksta.articles.length, 8);
});

test('SOURCES names are shown to the reader', () => {
  assert.deepEqual(SOURCES.map((s) => s.name), ['Die Zeit', 'Kölner Stadt-Anzeiger', 'Der Spiegel', 'New York Times']);
});

test('allFailed is true only when every section failed', async () => {
  const { allFailed } = await import('../src/build.js');
  const down = async () => { throw new Error('offline'); };
  assert.equal(allFailed(await buildSections(down)), true);
  assert.equal(allFailed(await buildSections(fakeFetch)), false);
});

test('SOURCES have short nav labels', () => {
  assert.deepEqual(SOURCES.map((s) => s.short), ['Zeit', 'KStA', 'Spiegel', 'NYT']);
});
