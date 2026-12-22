// „Lebendiger“ (Cedrik, 20.12.2026: „Alle umsetzen“): neu seit letztem Besuch, große Bilder im Wechsel,
// große Themen, Merken, „vor 20 Min.“.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextVisit, relTime, toggleSaved } from '../src/live.js';
import { renderPage, bigPlan, largeImage } from '../src/render.js';

const NOW = new Date('2026-12-19T05:02:00Z');
const art = (o = {}) => ({ id: '1', title: 'Titel', link: 'https://x.de/a', teaser: 'Anreißer', image: null, paid: null, author: null, date: null, ...o });
const sec = (o = {}) => ({ key: 'zeit', name: 'Die Zeit', short: 'Zeit', group: 'welt', lang: 'de', articles: [art()], error: false, ...o });
const page = (sections = [sec()]) => renderPage({ sections, updatedAt: NOW });
const MIN = 60 * 1000;

// 1) Neu seit deinem letzten Besuch

test('first visit marks nothing as new and remembers what was shown', () => {
  const r = nextVisit(null, ['a', 'b'], 1000);
  assert.deepEqual(r.fresh, []);
  assert.deepEqual(r.state, { prev: null, cur: ['a', 'b'], t: 1000 });
});

test('a later visit (more than 30 min) marks only articles not shown last time', () => {
  const first = nextVisit(null, ['a', 'b'], 0).state;
  const r = nextVisit(first, ['c', 'a', 'd'], 31 * MIN);
  assert.deepEqual(r.fresh, ['c', 'd']);
  assert.deepEqual(r.state.prev, ['a', 'b']);
});

test('reloading within the same visit keeps the same marks', () => {
  const s1 = nextVisit(nextVisit(null, ['a'], 0).state, ['a', 'b'], 40 * MIN).state;
  const r = nextVisit(s1, ['a', 'b', 'c'], 45 * MIN);
  assert.deepEqual(r.fresh, ['b', 'c']);
  assert.deepEqual(r.state.prev, ['a']);
  assert.deepEqual(r.state.cur, ['a', 'b', 'c']);
});

test('remembered list stays small', () => {
  const many = Array.from({ length: 900 }, (_, i) => 'u' + i);
  assert.ok(nextVisit(null, many, 0).state.cur.length <= 600);
});

// 5) Kleinigkeiten: frische Uhrzeiten relativ

test('fresh articles read "vor N Min.", older ones keep their time', () => {
  const t = Date.parse('2026-12-19T09:00:00Z');
  assert.equal(relTime(t, t + 20 * MIN + 5000), 'vor 20 Min.');
  assert.equal(relTime(t, t + 20 * 1000), 'gerade eben');
  assert.equal(relTime(t, t + 61 * MIN), null);
  assert.equal(relTime(t, t - 5 * MIN), null);
  assert.equal(relTime(NaN, t), null);
});

// 4) Merken

test('saving adds to the front, saving again removes, list is capped', () => {
  let list = toggleSaved([], 'https://x.de/a', '<li>a</li>');
  list = toggleSaved(list, 'https://x.de/b', '<li>b</li>');
  assert.deepEqual(list.map((s) => s.u), ['https://x.de/b', 'https://x.de/a']);
  assert.deepEqual(toggleSaved(list, 'https://x.de/a').map((s) => s.u), ['https://x.de/b']);
  let big = [];
  for (let i = 0; i < 120; i++) big = toggleSaved(big, 'u' + i, '<li></li>');
  assert.equal(big.length, 100);
  assert.equal(big[0].u, 'u119');
});

test('every article has a bookmark button next to (not inside) its link', () => {
  const html = page();
  // Aktionszeile unter dem Anreißer (Cedrik, 20.12.2026), nicht mehr oben rechts
  assert.match(html, /<\/a><div class="act"><button class="save" type="button" aria-pressed="false"><svg[^>]*aria-hidden="true">.*?<\/svg><span class="save-t">Merken<\/span><\/button><details class="opts">.*?<\/details><\/div><\/li>/);
  // Daneben das Menü „Weniger von …“ (Cedrik, 20.12.2026)
  assert.ok(!html.includes('.meta{padding-right'));
});

test('"Gemerkt" is the last tab, with its own list and an empty hint', () => {
  const html = page();
  // fest am rechten Rand der Rubrikleiste, scrollt nicht mit (Cedrik, 20.12.2026)
  assert.match(html, /<\/fieldset>\n<div class="pin"><input type="radio" name="f" id="f-gemerkt"><label for="f-gemerkt" title="Gemerkt"><svg[^>]*aria-hidden="true">.*?<\/svg><span class="t">Gemerkt<\/span><\/label><\/div>/);
  assert.ok(!/<fieldset class="filter"><legend class="sr">Rubriken[^]*?id="f-gemerkt"[^]*?<\/fieldset>/.test(html.split('<div class="pin">')[0] + '</fieldset>'));
  assert.ok(html.includes('.cats{display:flex;align-items:center}'));
  assert.ok(html.includes('.filter+.nav-h,.cats+.nav-h{margin-top:1.6rem}'), 'Abstand vor „Quellen“ in der linken Spalte');
  assert.ok(html.includes('<section class="saved"><ol class="feed feed-saved"></ol><p class="saved-empty">Noch nichts gemerkt. Tippe bei einer Meldung auf das Lesezeichen, dann findest du sie hier wieder.</p></section>'));
  assert.ok(html.includes('body:has(#f-gemerkt:checked) .feed-main,body:has(#f-gemerkt:checked) .more,body:has(#f-gemerkt:checked) .end,body:has(#f-gemerkt:checked) .notice{display:none}'));
  assert.ok(html.includes('["alle","koeln","welt","technik","umwelt","gemerkt"]'));
});

// 3) Große Themen

test('stories covered by 3 or more sources say so', () => {
  const html = renderPage({ sections: [sec({ articles: [art({ title: 'Haushalt beschlossen' })] })], updatedAt: NOW });
  assert.ok(!html.includes('class="hot"'));
  // drei Quellen mit derselben Geschichte werden zusammengefasst
  const story = (key, short) => sec({ key, short, name: short, articles: [art({ id: key, link: 'https://' + key + '.de/a', title: 'Bundestag beschließt Haushalt nach langem Streit' })] });
  const hot = renderPage({ sections: [story('zeit', 'Zeit'), story('spiegel', 'Spiegel'), story('sz', 'SZ')], updatedAt: NOW });
  assert.match(hot, /<p class="hot">In 3 Quellen<\/p><h3/);
});

// 2) Große Bilder im Wechsel

test('bigPlan: first article with a picture per tab, then about every fifth', () => {
  const e = (g, img = true, tab = false) => ({ groups: [g], image: img ? 'i' : null, tabOnly: tab });
  const list = [e('welt'), e('welt'), e('koeln'), e('welt', false), e('welt'), e('welt'), e('welt'), e('koeln'), e('welt')];
  const plan = bigPlan(list, ['alle', 'welt', 'koeln']);
  assert.deepEqual(plan[0], ['alle', 'welt']);
  assert.deepEqual(plan[2], ['koeln']);
  // nach einem großen Bild mindestens vier normale Meldungen: „Alle“ 0 und 5, „Welt“ (1,3,4,5 dazwischen) 0 und 6
  assert.deepEqual(plan[5], ['alle']);
  assert.deepEqual(plan[6], ['welt']);
  assert.deepEqual(plan[7], []);
  assert.deepEqual(plan[1], []);
});

test('tab-only articles never count for "Alle"', () => {
  const plan = bigPlan([{ groups: ['technik'], image: 'i', tabOnly: true }], ['alle', 'technik']);
  assert.deepEqual(plan[0], ['technik']);
});

test('big articles carry data-big and a sharper picture; CSS shows them wide only on their tab', () => {
  const html = page([sec({ articles: [art({ image: 'https://image.ds.dumont.de/x.jpg?w=240&q=75' })] })]);
  assert.match(html, /<li data-g="welt" data-big="alle welt">/);
  assert.ok(html.includes('src="https://image.ds.dumont.de/x.jpg?w=1000&amp;q=75"'));
  assert.ok(html.includes('body:has(#f-alle:checked) .feed-main li[data-big~="alle"]'));
  assert.match(html, /aspect-ratio:16\/9/);
});

test('largeImage asks the picture servers for a wide version', () => {
  assert.equal(largeImage('https://image.ds.dumont.de/x.jpg?w=240&q=75'), 'https://image.ds.dumont.de/x.jpg?w=1000&q=75');
  assert.equal(largeImage('https://9to5mac.com/a.jpg?w=240'), 'https://9to5mac.com/a.jpg?w=1000');
  assert.equal(largeImage('https://img.zeit.de/a/original__640x360'), 'https://img.zeit.de/a/original__640x360');
});

// Seitenskript

test('page script handles new marks, relative times and saving, and stays private (localStorage only)', () => {
  const html = page();
  for (const s of ['function nextVisit(', 'function relTime(', 'function toggleSaved(', "'nh-visit'", "'nh-saved'"]) assert.ok(html.includes(s), s);
  assert.ok(html.includes('<p class="fresh" hidden></p>'));
  // Seit 22.12.2026 verschickt nur das Abgleich-Skript etwas, und nur an das private GitHub-Repository (test/sync.test.js).
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(html.split('<script').slice(1).filter((s) => !s.startsWith(' id="sync"')).join('')));
});
