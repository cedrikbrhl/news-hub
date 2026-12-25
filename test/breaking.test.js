// Cedrik, 25.12.2026: „Gibt es auch eine Möglichkeit "Breaking News" ganz oben und markiert anzuziegen?“
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadBreaking, BREAKING_MS } from '../src/build.js';
import { renderPage } from '../src/render.js';
import { bahnScript } from '../src/bahn.js';
import { liveScript, gone } from '../src/live.js';
import { seenScript } from '../src/seen.js';

const NOW = new Date('2026-12-23T04:00:00Z'), H = 3600e3;
const ago = (h) => new Date(NOW - h * H).toISOString();
const XML = readFileSync(new URL('./fixtures/sz-eil.xml', import.meta.url), 'utf8');
const get = async (url) => (url.endsWith('/Eilmeldungen') ? XML : '<script>{"isAccessibleForFree":false}</script>');
const quiet = async (f) => { const w = console.warn; console.warn = () => {}; try { return await f(); } finally { console.warn = w; } };

test('only breaking news of the last six hours, with the paywall mark', async () => {
  assert.equal(BREAKING_MS, 6 * H);
  const list = await loadBreaking(get, NOW);
  assert.deepEqual(list.map((a) => a.title), ['Clint Eastwood gestorben']);
  assert.equal(list[0].paid, true);
  assert.deepEqual(await loadBreaking(get, new Date('2026-12-23T08:22:00Z')).then((l) => l.map((a) => a.title)), ['Berichte: Verurteilter Gewalttäter wird Büroleiter des Justizministers']);
  assert.deepEqual(await loadBreaking(get, new Date('2026-12-24T20:00:00Z')), []);
});

test('at most two, newest first; an outage only means there is no block', async () => {
  const two = await loadBreaking(get, new Date('2026-12-17T14:00:00Z'));
  assert.equal(two.length, 2);
  assert.equal(two[0].title, 'EZB schraubt Leitzinsen erneut hoch');
  assert.deepEqual(await quiet(() => loadBreaking(async () => { throw new Error('HTTP 500'); }, NOW)), []);
});

const art = (title, n, extra = {}) => ({ id: title, title, link: `https://x.de/${n}`, teaser: '', image: null, paid: null, author: null, date: ago(1), ...extra });
const sec = (key, short, articles, group = 'welt') => ({ key, name: short, short, group, lang: 'de', articles, error: false });
const eil = (over = {}) => ({ ...art('Belgien: Haushalt gescheitert, Regierung tritt zurück', 'eil'), paid: true, ...over });
const page = (sections, breaking) => renderPage({ sections, updatedAt: NOW, breaking });
const block = (html) => html.match(/<section class="eil"[\s\S]*?<\/section>/)?.[0] ?? null;
const feed = (html) => html.match(/<ol class="feed feed-main">[\s\S]*?<\/ol>/)[0];
const lis = (s) => s.match(/<li [\s\S]*?<\/li>/g) ?? [];

test('breaking news stands above everything else, marked as such', () => {
  const html = page([sec('zeit', 'Zeit', [art('Bienen im Winter', 1)])], [eil()]);
  assert.match(block(html), /<h2 class="eil-h">[\s\S]*Eilmeldung<\/h2>/);
  assert.ok(html.indexOf('<section class="eil"') < html.indexOf('class="feed feed-main"'));
  assert.ok(html.includes(`<main>\n${block(html)}`), 'nichts davor');
  assert.ok(block(html).includes(`data-end="${new Date(Date.parse(ago(1)) + 6 * H).toISOString()}"`));
  assert.match(page([], [eil(), eil({ title: 'Clint Eastwood gestorben', link: 'https://x.de/e2' })]), /Eilmeldungen<\/h2>/);
});

test('without breaking news there is no block', () => {
  assert.equal(block(page([sec('zeit', 'Zeit', [art('Bienen im Winter', 1)])], [])), null);
  assert.equal(block(renderPage({ sections: [], updatedAt: NOW })), null);
});

test('it is not repeated below under "Alle", but stays in its tab', () => {
  const html = page([sec('zeit', 'Zeit', [art('Bienen im Winter', 1)])], [eil()]);
  const own = lis(feed(html)).filter((l) => l.includes('/eil"'));
  assert.equal(own.length, 1);
  assert.match(own[0], /^<li data-g="welt"[^>]* data-top>/);
  assert.ok(html.includes('body:not(:has(#f-alle:checked)) main :is(.top,.eil){display:none}'));
});

test('the same story of other papers joins in; a free KStA article takes over', () => {
  const ksta = art('Belgien: Regierung tritt nach gescheitertem Haushalt zurück', 2, { paid: false });
  const html = page([sec('ksta', 'KStA', [ksta], 'koeln'), sec('zeit', 'Zeit', [art('Bienen im Winter', 1)])], [eil()]);
  assert.match(block(html), /href="https:\/\/x\.de\/2"/);
  assert.match(block(html), /src-ksta[\s\S]*src-sz/);
  assert.equal(lis(feed(html)).filter((l) => /Belgien/.test(l)).length, 1);
});

test('an older or paid article does not replace the breaking headline', () => {
  for (const over of [{ date: ago(5), paid: false }, { paid: true }, { date: null }]) {
    const ksta = art('Belgien: Regierung tritt nach gescheitertem Haushalt zurück', 2, over);
    const html = page([sec('ksta', 'KStA', [ksta], 'koeln')], [eil()]);
    assert.match(block(html), /href="https:\/\/x\.de\/eil"/, JSON.stringify(over));
    assert.match(block(html), /src-ksta/);
  }
});

test('the live blog behind the alert is not listed a second time', () => {
  const blog = art('Alle Entwicklungen aus Brüssel', 'eil');
  const html = page([sec('sz', 'SZ', [blog, art('Bienen im Winter', 1)])], [eil()]);
  assert.ok(!html.includes('Alle Entwicklungen aus Brüssel'));
  assert.equal(lis(feed(html)).length, 2);
});

test('a story shown as breaking news is no Top-Geschichte as well', () => {
  const names = ['Belgien: Haushalt gescheitert, Regierung tritt zurück', 'Bundestag beschließt Rentenpaket Reform', 'Brandserie Aachen Weihnachtsmarkt Feuer'];
  const three = [['zeit', 'Zeit'], ['spiegel', 'Spiegel'], ['nyt', 'NYT']].map(([k, s], i) => sec(k, s, names.map((n, j) => art(n, `${i}${j}`))));
  const html = page(three, [eil()]);
  assert.match(block(html), /Belgien/);
  const top = html.match(/<ol class="feed feed-top">[\s\S]*?<\/ol>/)[0];
  assert.ok(!top.includes('Belgien'));
  assert.equal(lis(top).length, 2);
});

test('expired breaking news disappears without a rebuild', () => {
  assert.equal(gone('2026-12-23T04:00:00Z', NOW.getTime()), true);
  assert.equal(gone('2026-12-23T04:01:00Z', NOW.getTime()), false);
  assert.ok(liveScript().includes("$$('.feed-eil > li[data-end]')"));
});

test('it also shows while swiping, counts as seen and stays out of the search', () => {
  assert.ok(bahnScript(['alle']).includes("main.querySelector('.eil')"));
  assert.ok(seenScript(['alle']).includes("kids(document.querySelector('.feed-eil'))"));
  assert.ok(page([], []).includes('body.searching .eil,'));
});
