import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSections, allFailed, SOURCES, snapshot } from '../src/build.js';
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
  'https://www1.wdr.de/nachrichten/rheinland/uebersicht-rheinland-100.feed': 'wdr.xml',
  'https://www.stadt-koeln.de/externe-dienste/rss/pressemeldungen.xml': 'stadt.xml',
  'https://the-decoder.de/feed/': 'decoder.xml',
  'https://9to5mac.com/feed/': 'mac.xml',
  'https://www.fujirumors.com/feed/': 'fuji.xml',
  'https://www.blocktrainer.de/feed/': 'blocktrainer.xml',
  'https://www.btc-echo.de/feed/': 'btcecho.xml',
  'https://taz.de/Oeko/Oekologie/!p4624;rss/': 'taz.xml',
  'https://utopia.de/feed/': 'utopia.xml',
  'https://www.klimareporter.de/?format=feed&type=rss': 'klimareporter.xml',
  'https://vegconomist.de/feed/': 'vegconomist.xml',
  'https://www.eat-this.org/feed/': 'eatthis.xml',
  'https://rss.sueddeutsche.de/rss/Topthemen': 'sz.xml',
  'https://www.welt.de/feeds/topnews.rss': 'welt.xml',
};
const SPIEGEL_FIRST = parseFeed(fx('spiegel.xml'))[0].link;
// SZ: 4. Artikel ist SZ Plus; Welt: 1. Artikel ist WELTplus (so auf den echten Seiten am 19.12.2026)
const WELT_PAID = parseFeed(fx('welt.xml'))[0].link;
const SZ_PAID = parseFeed(fx('sz.xml'))[3].link;
const fakeFetch = async (url) => {
  if (url === SPIEGEL_FIRST || url === WELT_PAID) return '<script>{"isAccessibleForFree":false}</script>';
  if (url === SZ_PAID) return '<script>{"isAccessibleForFree":"False"}</script>';
  if (!FILES[url]) throw new Error(`unexpected url ${url}`);
  return fx(FILES[url]);
};
const NOW = new Date('2026-12-19T09:00:00+01:00');
const build = (f = fakeFetch, now = NOW, opts = {}) => buildSections(f, now, { retryDelay: 0, ...opts });
const get = (sections, key) => sections.find((s) => s.key === key);

test('twenty sources in mixing order: news first, then Technik and Umwelt alternating', async () => {
  const sections = await build();
  assert.deepEqual(sections.map((s) => s.key), ['zeit', 'ksta', 'spiegel', 'express', 'nyt', 'diewelt', 'polizei', 'sz', 'wdr', 'stadt', 'decoder', 'taz', 'mac', 'utopia', 'fuji', 'klima', 'blocktrainer', 'veg', 'btcecho', 'eatthis']);
  assert.deepEqual(sections.map((s) => s.group), ['welt', 'koeln', 'welt', 'koeln', 'welt', 'welt', 'koeln', 'welt', 'koeln', 'koeln', 'technik', 'umwelt', 'technik', 'umwelt', 'technik', 'umwelt', 'technik', 'umwelt', 'technik', 'umwelt']);
  assert.ok(sections.every((s) => !s.error));
});

test('newspapers bring 8 articles each', async () => {
  const sections = await build();
  for (const k of ['zeit', 'express', 'nyt', 'sz', 'diewelt']) assert.equal(get(sections, k).articles.length, 8, k);
  // Seit 20.12.2026 fällt Fußball weg (Cedrik: „Das interessiert mich gar nicht“). Im KStA-Feed bleiben dadurch 7.
  assert.equal(get(sections, 'ksta').articles.length, 7);
  // Spiegel-Fixture enthält drei alte Werbe-Einträge (Mai, 3. und 10. Dez.), die wegfallen
  assert.equal(get(sections, 'spiegel').articles.length, 7);
});

test('SOURCES have names and short labels', () => {
  assert.deepEqual(SOURCES.map((s) => s.short), ['Zeit', 'KStA', 'Spiegel', 'Express', 'NYT', 'Welt', 'Polizei', 'SZ', 'WDR', 'Stadt Köln', 'Decoder', 'taz', '9to5Mac', 'Utopia', 'Fuji Rumors', 'Klimareporter', 'Blocktrainer', 'vegconomist', 'BTC-ECHO', 'Eat this!']);
  assert.deepEqual(SOURCES.map((s) => s.name), ['Die Zeit', 'Kölner Stadt-Anzeiger', 'Der Spiegel', 'Express', 'New York Times', 'Die Welt', 'Polizei Köln', 'Süddeutsche Zeitung', 'WDR Rheinland', 'Stadt Köln', 'The Decoder', 'taz Ökologie', '9to5Mac', 'Utopia', 'Fuji Rumors', 'Klimareporter°', 'Blocktrainer', 'vegconomist', 'BTC-ECHO', 'Eat this! (vegane Rezepte)']);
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
  for (const k of ['ksta', 'express']) assert.equal(get(sections, k).error, false);
  assert.equal(get(sections, 'express').articles.length, 8);
  assert.equal(get(sections, 'ksta').articles.length, 7); // ohne Fußball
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
  assert.ok((await readFile(`${dir}/apple-touch-icon-dunkel.png`)).length > 100);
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

test('WDR: highlighted stories first, no author "WDR"', async () => {
  const w = get(await build(), 'wdr').articles;
  assert.equal(w.length, 8);
  // 5 Aufmacher im Feed, einer davon älter als 3 Tage, drei sind Fußball → 1 vorne
  assert.ok(w[0].top);
  assert.ok(w.slice(1).every((a) => !a.top));
  assert.ok(w.every((a) => a.author === null));
});

test('Stadt Köln: at most 5, without the recurring digests', async () => {
  const st = get(await build(), 'stadt').articles;
  assert.ok(st.length > 0 && st.length <= 5);
  assert.ok(st.every((a) => !/^(Ämter und Stadtbezirke|Baustellen in den Stadtteilen)$/.test(a.title)), st.map((a) => a.title).join(' | '));
});

test('topic sources: at most 5 each, 9to5Mac without podcast recaps and deals, English marked', async () => {
  const sections = await build();
  for (const k of ['decoder', 'mac', 'fuji']) assert.ok(get(sections, k).articles.length <= 5 && get(sections, k).articles.length > 0, k);
  assert.ok(get(sections, 'mac').articles.every((a) => !/9to5Mac Daily|deals/i.test(a.title)));
  assert.equal(get(sections, 'mac').lang, 'en');
  assert.equal(get(sections, 'fuji').lang, 'en');
  assert.equal(get(sections, 'decoder').lang, 'de');
});

test('The Decoder without images (only 2.4 MB originals exist)', async () => {
  assert.ok(get(await build(), 'decoder').articles.every((a) => a.image === null));
});

test('each source also hands over up to as many further articles ("more"), none twice', async () => {
  const sections = await build();
  const z = get(sections, 'zeit');
  assert.ok(z.more.length > 0 && z.more.length <= 8);
  const ids = new Set(z.articles.map((a) => a.id));
  assert.ok(z.more.every((a) => !ids.has(a.id)));
  assert.ok(get(sections, 'fuji').more.length <= 5);
  assert.ok(get(sections, 'wdr').more.every((a) => a.author === null));
  for (const s of sections) assert.ok(Array.isArray(s.more), s.key);
});

test('zeit: articles from the printed edition (zeit.de/YYYY/NN/…) count as paid (Z+), others stay unknown', async () => {
  const printLink = 'https://www.zeit.de/2026/55/ueberforderung-eltern-erziehung';
  const feed = fx('zeit.xml').replace('https://www.zeit.de/arbeit/2026-12/teilkrankschreibung-gemeinsamer-bundesausschuss-gesetz-arbeit-gxe', printLink);
  const f = async (url) => (url === 'https://newsfeed.zeit.de/index' ? feed : fakeFetch(url));
  const z = get(await build(f), 'zeit');
  const all = [...z.articles, ...z.more];
  assert.equal(all.find((a) => a.link === printLink).paid, true);
  assert.ok(all.filter((a) => a.link !== printLink).every((a) => a.paid === null));
});

test('Umwelt: taz Ökologie and Utopia, both German, Utopia with teaser and image', async () => {
  const sections = await build();
  const taz = get(sections, 'taz'), uto = get(sections, 'utopia');
  assert.ok(taz.articles.length > 0 && taz.articles.length <= 5);
  assert.ok(uto.articles.length > 0 && uto.articles.length <= 5);
  assert.equal(taz.name, 'taz Ökologie');
  assert.equal(uto.lang, 'de');
  assert.ok(uto.articles[0].teaser.length > 20, uto.articles[0].teaser);
  assert.ok(uto.articles[0].image);
});

test('vegconomist: teaser without the image caption, no author (the feed sends user codes)', async () => {
  const v = get(await build(), 'veg').articles;
  assert.ok(v.length > 0 && v.length <= 5);
  assert.ok(v.every((a) => a.author === null));
  assert.ok(v.every((a) => !/^(©|Bild:|Image:|Foto:)/.test(a.teaser)), v.map((a) => a.teaser.slice(0, 40)).join(' | '));
  assert.ok(v[1].teaser.startsWith('Der Verwaltungsrat von Beyond Meat'));
});

test('Eat this!: weekly recipe blog, so posts up to 14 days old count, at most 3', async () => {
  const e = get(await build(), 'eatthis').articles;
  assert.ok(e.length > 0 && e.length <= 3);
  for (const a of e) assert.ok(NOW - new Date(a.date) <= 14 * 24 * 3600e3, a.date);
});

test('Klimareporter: climate articles with teaser', async () => {
  const k = get(await build(), 'klima').articles;
  assert.ok(k.length > 0 && k.length <= 5);
  assert.ok(k[0].teaser.length > 20);
});

test('SZ: SZ Plus comes from the article page, all 15 top stories used', async () => {
  const sz = get(await build(), 'sz');
  assert.equal(sz.articles[0].paid, null);
  assert.equal(sz.articles[2].paid, true);
  // Seit 20.12.2026 fällt Fußball weg (Cedrik: „Das interessiert mich gar nicht“). 
  assert.equal(sz.articles.length + sz.more.length, 11);
});

test('Welt: WELTplus comes from the article page', async () => {
  const w = get(await build(), 'diewelt').articles;
  assert.equal(w[0].paid, true);
  assert.equal(w[1].paid, null);
  assert.equal(w[0].author, 'Frank Stocker');
});

test('the seven newspapers are marked as papers (shown first in the source list)', async () => {
  const sections = await build();
  assert.deepEqual(sections.filter((s) => s.paper).map((s) => s.key), ['zeit', 'ksta', 'spiegel', 'express', 'nyt', 'diewelt', 'sz']);
  assert.ok(sections.filter((s) => !s.paper).every((s) => s.paper === false));
});

test('a feed that fails once is asked a second time', async () => {
  let calls = 0;
  const onceDown = async (url) => (url.includes('nytimes') && calls++ === 0 ? Promise.reject(new Error('fetch failed')) : fakeFetch(url));
  const nyt = get(await build(onceDown), 'nyt');
  assert.equal(calls, 2);
  assert.equal(nyt.error, false);
  assert.equal(nyt.articles.length, 8);
});

const OLD = { title: 'Alte Meldung', link: 'https://www.nytimes.com/alt', date: '2026-12-19T06:00:00.000Z' };
const downNyt = async (url) => (url.includes('nytimes') ? Promise.reject(new Error('timeout')) : fakeFetch(url));

test('a source that stays down keeps the articles of the last run', async () => {
  const nyt = get(await build(downNyt, NOW, { previous: { nyt: { articles: [OLD], more: [] } } }), 'nyt');
  assert.equal(nyt.error, false);
  assert.equal(nyt.stale, true);
  assert.deepEqual(nyt.articles, [OLD]);
  assert.deepEqual(nyt.more, []);
});

test('articles from the last run that are too old are dropped; nothing left means error', async () => {
  const ancient = { ...OLD, date: '2026-12-10T06:00:00.000Z' };
  const nyt = get(await build(downNyt, NOW, { previous: { nyt: { articles: [ancient], more: [] } } }), 'nyt');
  assert.equal(nyt.error, true);
  assert.deepEqual(nyt.articles, []);
});

test('snapshot keeps articles and more of every source that has some', async () => {
  const snap = snapshot(await build(downNyt));
  assert.equal(snap.nyt, undefined);
  assert.equal(snap.zeit.articles.length, 8);
  assert.ok(Array.isArray(snap.zeit.more));
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), snap);
});
