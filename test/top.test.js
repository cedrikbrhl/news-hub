// Cedrik, 20.12.2026: „Top-Geschichten gerne umsetzen. Weniger davon klingt auch gut“ (Ideen aus Apple News).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from '../src/render.js';
import { topStories } from '../src/mix.js';
import { lessPlan } from '../src/live.js';

const NOW = new Date('2026-12-20T10:00:00Z');
const art = (title, n) => ({ id: title, title, link: `https://x.de/${n}`, teaser: '', image: null, paid: null, author: null, date: null });
const sec = (key, short, articles, group = 'welt') => ({ key, name: short, short, group, lang: 'de', articles, error: false });
const page = (sections) => renderPage({ sections, updatedAt: NOW });

// Zwei Geschichten in drei Quellen, eine Einzelmeldung
const shared = () => [
  sec('zeit', 'Zeit', [art('Brandserie in Aachen erfasst Weihnachtsmarkt', 1), art('Bundestag beschließt Rentenpaket am Freitag', 2), art('Einzelmeldung über Bienen', 3)]),
  sec('spiegel', 'Spiegel', [art('Brandserie Aachen: Feuer am Weihnachtsmarkt', 4), art('Rentenpaket: Bundestag beschließt Reform', 5)]),
  sec('nyt', 'NYT', [art('Weihnachtsmarkt Aachen Brandserie geht weiter', 6), art('Bundestag Rentenpaket beschlossen', 7)]),
];

test('topStories picks stories from at least three sources, most sources first, at most five', () => {
  const e = (n, extra = {}) => ({ source: { key: 'a' }, also: Array.from({ length: n - 1 }, (_, i) => ({ source: { key: `b${i}` } })), ...extra });
  const entries = [e(1), e(3), e(5), e(2), e(4), e(3), e(3), e(3), e(3)];
  assert.deepEqual(topStories(entries), [2, 4, 1, 5, 6]);
});

test('topStories leaves out tab-only articles and needs at least two stories', () => {
  const e = (n, extra = {}) => ({ source: { key: 'a' }, also: Array.from({ length: n - 1 }, (_, i) => ({ source: { key: `b${i}` } })), ...extra });
  assert.deepEqual(topStories([e(3), e(1)]), []);
  assert.deepEqual(topStories([e(3), e(4, { tabOnly: true })]), []);
});

// Am 20.12.2026 standen alle Geschichten aus 3–4 Quellen unter „Weitere Artikel“: die zählen mit.
test('stories under "Weitere Artikel" can be Top-Geschichten too and are not shown twice there', () => {
  const s = (key, short, title, n) => ({ ...sec(key, short, [art(`Einzelmeldung ${short} über Bienen`, n)]), more: [art(title, n + 50)] });
  const html = page([
    s('zeit', 'Zeit', 'Brandserie in Aachen erfasst Weihnachtsmarkt', 1),
    s('spiegel', 'Spiegel', 'Brandserie Aachen: Feuer am Weihnachtsmarkt', 2),
    s('nyt', 'NYT', 'Weihnachtsmarkt Aachen Brandserie geht weiter', 3),
    { ...sec('ksta', 'KStA', [art('Bundestag beschließt Rentenpaket am Freitag', 4)]), more: [] },
    { ...sec('wdr', 'WDR', [art('Rentenpaket: Bundestag beschließt Reform', 5)]), more: [] },
    { ...sec('sz', 'SZ', [art('Bundestag Rentenpaket beschlossen', 6)]), more: [] },
  ]);
  assert.ok(html.includes('<section class="top">'));
  assert.match(html.match(/<ol class="feed feed-top">[\s\S]*?<\/ol>/)[0], /Brandserie/);
  assert.match(html.match(/<ol class="feed feed-more">[\s\S]*?<\/ol>/)[0], / data-top>/);
  assert.ok(html.includes('body:has(#f-alle:checked) .feed li[data-top]{display:none}'));
});

test('page shows a "Top-Geschichten" block above the feed, only under "Alle"', () => {
  const html = page(shared());
  assert.match(html, /<section class="top">\s*<h2 class="more-head">Top-Geschichten<\/h2>/);
  assert.ok(html.indexOf('class="feed feed-top"') < html.indexOf('class="feed feed-main"'));
  assert.equal((html.match(/<ol class="feed feed-top">[\s\S]*?<\/ol>/)[0].match(/<li /g) || []).length, 2);
  assert.ok(html.includes('body:not(:has(#f-alle:checked)) main :is(.top,.eil){display:none}')); // nur in der echten Liste, die Vorschau (src/bahn.js) zeigt ihn
});

test('top stories are not shown twice under "Alle", but stay in their place in the other tabs', () => {
  const html = page(shared());
  const main = html.match(/<ol class="feed feed-main">[\s\S]*?<\/ol>/)[0];
  assert.equal((main.match(/ data-top/g) || []).length, 2);
  assert.ok(html.includes('body:has(#f-alle:checked) .feed li[data-top]{display:none}'));
});

test('no block when fewer than two stories come from three sources', () => {
  const html = page([sec('zeit', 'Zeit', [art('Einzelmeldung über Bienen', 1)])]);
  assert.ok(!html.includes('class="top"'));
});

test('every article has a small menu with "Weniger von <Quelle>"', () => {
  const html = page([sec('ksta', 'KStA', [art('Einzelmeldung über Bienen', 1)], 'koeln')]);
  assert.match(html, /<details class="opts"><summary aria-label="Weitere Optionen">[\s\S]*?<\/summary><div class="menu"><button class="less" type="button" data-src="ksta" data-name="KStA">Weniger von KStA<\/button><\/div><\/details>/);
});

test('Quellen tab has a hidden box to undo "weniger"; hidden articles disappear only in the Heute tabs', () => {
  const html = page([sec('ksta', 'KStA', [art('Einzelmeldung über Bienen', 1)], 'koeln')]);
  assert.match(html, /<div class="less-box" hidden><p>Seltener angezeigt: <span class="less-list"><\/span><\/p><button class="less-reset" type="button">Wieder alle normal anzeigen<\/button><\/div>/);
  assert.ok(html.includes('body:has(#f-alle:checked,#f-koeln:checked,#f-welt:checked,#f-technik:checked,#f-umwelt:checked) .feed li.less-hide{display:none}'));
});

test('lessPlan keeps every third article of a source shown "weniger", others untouched', () => {
  const keys = ['ksta', 'zeit', 'ksta', 'ksta', 'ksta', 'zeit', 'ksta', null];
  assert.deepEqual(lessPlan(keys, ['ksta']), [false, false, true, true, false, false, true, false]);
  assert.deepEqual(lessPlan(keys, []), keys.map(() => false));
});

test('lessPlan never hides a story that several sources share', () => {
  assert.deepEqual(lessPlan(['ksta', null, 'ksta'], ['ksta']), [false, false, true]);
});

test('a WDR highlight (feed field "top") is not mistaken for a Top-Geschichte', () => {
  const html = page([sec('wdr', 'WDR', [{ ...art('Einzelmeldung über Bienen', 1), top: true }], 'koeln')]);
  assert.ok(!html.includes(' data-top>'));
});

// Cedrik, 20.12.2026 (Screenshot): „Der strich sieht noch komisch aus“
test('Top-Geschichten heading has no dangling line and starts where the card text starts', () => {
  const html = page([]);
  assert.ok(html.includes('.top .more-head::after{content:none}'));
  // nur am Desktop: am Handy reichen die Kacheln bis an den Rand, die Überschrift steht dort schon richtig
  assert.ok(html.includes('.item{padding:1.35rem var(--card-pad) 1.4rem}\n.top .more-head,.top .more-sub{padding-inline:var(--card-pad)}'));
  assert.match(html, /\.item\{padding:1\.35rem var\(--card-pad\) 1\.4rem\}/);
});
