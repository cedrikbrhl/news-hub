// Cedrik, 21.12.2026: „Können wir noch einen Algorithmus einbauen, der die Reihenfolge so anpasst, dass Beiträge,
// die ich noch nicht gesehen habe mit der Zeit nach oben rutschen?“ – zum Vorschlag (ungesehen, gesehen, gelesen;
// Trennlinie; erst beim nächsten Öffnen umsortieren): „Passt alles. Nur nimm gerne 3 oder 5 Sekunden“.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seenOrder, pruneSeen, sepViews, seenScript, SEEN_MS, titleKey, readAt, READ_DAYS } from '../src/seen.js';
import { renderPage } from '../src/render.js';

test('seenOrder: unseen first, then seen, then read; order inside each group stays', () => {
  assert.deepEqual(seenOrder([0, 1, 0, 2, 1, 0]), [0, 2, 5, 1, 4, 3]);
  assert.deepEqual(seenOrder([]), []);
  assert.deepEqual(seenOrder([2, 2, 1]), [2, 0, 1]);
});

test('pruneSeen forgets old entries and keeps at most 3000', () => {
  const now = Date.parse('2026-12-21T07:00:00Z'), day = 864e5;
  assert.deepEqual(pruneSeen({ a: now - 3.9 * day, b: now - 4.1 * day }, now), { a: now - 3.9 * day });
  assert.deepEqual(pruneSeen({ a: now - 15.9 * day, b: now - 16.1 * day }, now, READ_DAYS), { a: now - 15.9 * day });
  const many = {};
  for (let i = 0; i < 3100; i++) many['l' + i] = now - i;
  const kept = pruneSeen(many, now);
  assert.equal(Object.keys(kept).length, 3000);
  assert.ok(kept.l0 && !kept.l3099, 'die neuesten bleiben');
  assert.deepEqual(pruneSeen(null, now), {});
});

test('a tile counts as seen after three seconds mostly on screen', () => {
  assert.equal(SEEN_MS, 3000);
  const js = seenScript(['alle', 'koeln']);
  assert.ok(js.includes('IntersectionObserver'));
  assert.ok(js.includes('e.intersectionRatio >= 0.6 || e.intersectionRect.height >= innerHeight * 0.5'), 'auch große Kacheln, die nie zu 60 % passen');
  assert.ok(js.includes("document.visibilityState !== 'visible'"), 'nur während die Seite sichtbar ist');
  assert.ok(js.includes("put('nh-seen', seen)"));
  assert.ok(js.includes("put('nh-read', read)"), 'geöffnete Artikel gelten als gelesen');
});

test('sorting happens once on opening, never while scrolling; a return after 30 minutes reopens the page', () => {
  const js = seenScript(['alle']);
  assert.ok(js.includes('sort(inMain, true)'));
  assert.ok(js.includes('sort(inMore)'));
  assert.ok(js.includes('sort(inTop)'));
  assert.ok(js.includes('Date.now() - hiddenAt > 30 * 60 * 1000) { location.reload();'));
  // nichts wird verschickt
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(js));
});

test('the big tiles are planned again after sorting, with the large picture', () => {
  const js = seenScript(['alle', 'koeln']);
  assert.ok(js.includes('function bigPlan('));
  assert.ok(js.includes('function largeImage('));
  assert.ok(js.includes('var VIEWS = ["alle","koeln"]'));
});

test('a quiet line marks where the already seen articles begin, in every tab', () => {
  const js = seenScript(['alle', 'koeln', 'welt']);
  assert.ok(js.includes('Ab hier schon gesehen'));
  const html = renderPage({ sections: [], updatedAt: new Date('2026-12-21T06:00:00Z'), side: null });
  assert.ok(html.includes('.feed li.seen-sep{'));
  assert.ok(html.includes('.seen-sep::before,.seen-sep::after{content:"";flex:1;height:1px;background:var(--line)}'));
  assert.ok(html.includes(seenScript(['alle', 'koeln', 'welt', 'technik', 'umwelt'])), 'Skript steckt in der Seite');
  assert.ok(js.includes('function sepViews('));
});

test('the line shows only in tabs that have both unseen and seen articles', () => {
  const VIEWS = ['alle', 'koeln', 'welt', 'technik'];
  const rows = [
    { state: 0, groups: ['koeln'] },
    { state: 0, groups: ['technik'], tab: true },
    { state: 1, groups: ['koeln', 'welt'] },
    { state: 2, groups: ['technik'], tab: true },
    { state: 1, groups: ['welt'], top: true },
  ];
  // Alle: ungesehen Köln, gesehen Köln/Welt. Köln: beides. Welt: nur Gesehenes. Technik: beides (nur im Reiter).
  assert.deepEqual(sepViews(rows, VIEWS), ['alle', 'koeln', 'technik']);
  assert.deepEqual(sepViews(rows.filter((r) => r.state === 0), VIEWS), []);
  assert.deepEqual(sepViews([], VIEWS), []);
});

// Cedrik, 22.12.2026: Der Abgleich soll sofort wirken. Kleine nachgebaute Seite, in der das echte Skript läuft.
import vm from 'node:vm';

function page(store, links, { openedAt = 1e12, session = {}, titles = {}, top = [] } = {}) {
  const on = {}, clock = { now: openedAt };
  class List { constructor() { this.s = new Set(); } add(c) { this.s.add(c); } remove(c) { this.s.delete(c); } contains(c) { return this.s.has(c); } toggle(c, f) { if (f) this.s.add(c); else this.s.delete(c); } }
  const node = (link) => {
    const attrs = { 'data-g': 'welt' };
    const li = {
      link, classList: new List(), parent: null,
      hidden: false,
      querySelector: (s) => (!link ? null : s === '.item' ? { getAttribute: () => link } : s === 'h3' ? { textContent: titles[link] ?? '' } : null),
      getAttribute: (k) => attrs[k] ?? null, setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; }, hasAttribute: (k) => k in attrs,
      remove() { const p = this.parent; if (p) p.children.splice(p.children.indexOf(this), 1); this.parent = null; },
    };
    return li;
  };
  const list = (ls) => {
    const ol = { children: [], querySelector: () => ol.children.find((li) => !li.link) ?? null, appendChild(li) { li.remove(); li.parent = ol; ol.children.push(li); }, insertBefore(li, ref) { li.remove(); li.parent = ol; ol.children.splice(ol.children.indexOf(ref), 0, li); } };
    ls.forEach((l) => ol.appendChild(node(l)));
    return ol;
  };
  const main = list(links), empty = list([]), first = list(top), block = { hidden: false };
  first.closest = () => block;
  main.children.forEach((li) => { if (top.includes(li.link)) li.setAttribute('data-top', ''); });
  const ctx = {
    Date: class extends Date { static now() { return clock.now; } }, JSON, scrollY: 0, innerHeight: 800, history: {}, location: {}, setTimeout, clearTimeout, window: {},
    sessionStorage: { getItem: (k) => session[k] ?? null },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    addEventListener: (t, f) => { (on[t] ||= []).push(f); },
    document: {
      visibilityState: 'visible', getElementById: (id) => (id === 'f-welt' ? ctx.welt : null), createElement: () => node(null), addEventListener: (t, f) => { (on[t] ||= []).push(f); },
      querySelector: (s) => ({ '.feed-main': main, '.feed-top': first })[s] ?? empty, querySelectorAll: () => main.children.filter((li) => li.link),
    },
  };
  ctx.welt = { checked: false };
  vm.runInNewContext(seenScript(['alle', 'welt']), ctx);
  const fire = (t, e = {}) => (on[t] || []).forEach((f) => f(e));
  return {
    order: () => main.children.map((li) => li.link ?? '—'), clock, ctx, fire, block,
    top: () => first.children.filter((li) => !li.hidden).map((li) => li.link), onlyTop: () => main.children.filter((li) => li.hasAttribute('data-top')).map((li) => li.link),
    grey: () => main.children.filter((li) => li.classList.contains('is-read')).map((li) => li.link),
    open: (link) => fire('click', { target: { closest: () => ({ getAttribute: () => link, closest: () => main.children.find((li) => li.link === link) }) } }),
  };
}
const T0 = 1e12;

test('what the other device has seen sinks right after the sync, and what it has read turns grey', () => {
  const store = {};
  const p = page(store, ['a', 'b', 'c']);
  assert.deepEqual(p.order(), ['a', 'b', 'c']);
  store['nh-seen'] = JSON.stringify({ a: T0 - 1000 });
  store['nh-read'] = JSON.stringify({ b: T0 - 2000 });
  p.clock.now += 700;
  p.fire('nh-synced');
  assert.deepEqual(p.order(), ['c', '—', 'a', 'b']);
  assert.deepEqual(p.grey(), ['b']);
});

test('after scrolling or a few seconds nothing jumps any more, but read articles still turn grey', () => {
  for (const wait of ['scroll', 'zeit']) {
    const store = {};
    const p = page(store, ['a', 'b', 'c']);
    if (wait === 'scroll') { p.ctx.scrollY = 200; p.fire('scroll'); p.ctx.scrollY = 0; } else p.clock.now += 6000;
    store['nh-read'] = JSON.stringify({ a: T0 - 1000 });
    p.fire('nh-synced');
    assert.deepEqual(p.order(), ['a', 'b', 'c'], wait);
    assert.deepEqual(p.grey(), ['a'], wait);
  }
});

test('opening an article here keeps what the sync brought from the other device', () => {
  const store = {};
  const p = page(store, ['a', 'b']);
  store['nh-read'] = JSON.stringify({ fern: T0 - 1000 });
  p.open('a');
  assert.deepEqual(Object.keys(JSON.parse(store['nh-read'])).sort(), ['a', 'fern']);
});

test('read articles look the same whether they were opened here or on the other device', () => {
  const html = renderPage({ sections: [], updatedAt: new Date('2026-12-22T06:00:00Z'), side: null });
  assert.ok(html.includes('.is-read .item .paid,.is-read .item h3,.is-read .item .kicker,.is-read .item .teaser,.is-read .item .src,.is-read .item .by,.is-read .item time{color:var(--read)}'));
  assert.ok(html.includes('.is-read .item .veil{background-color:rgb(255 255 255/.55)}'));
  assert.ok(html.includes('.is-read .item .veil{background-color:rgb(20 24 30/.55)}'));
});

// Cedrik, 25.12.2026: zurück vom Artikel, die Seite musste neu laden
test('coming back from an article keeps order and tab, even though it now counts as read', () => {
  const store = { 'nh-read': JSON.stringify({ a: T0 - 60e3 }), 'nh-seen': JSON.stringify({ b: T0 - 90e3 }) };
  const spot = { t: T0 - 60e3, o: T0 - 300e3, v: 'f-welt', h: 'a', l: 'feed-main', top: 0, y: 0 };
  const p = page(store, ['a', 'b', 'c'], { session: { 'nh-spot': JSON.stringify(spot) } });
  assert.deepEqual(p.order(), ['a', 'b', 'c'], 'nichts rutscht nach unten');
  assert.deepEqual(p.grey(), ['a']);
  assert.equal(p.ctx.welt.checked, true);
  assert.equal(p.ctx.window.nhOpened, T0 - 300e3);
  store['nh-seen'] = JSON.stringify({ c: T0 - 400e3 });
  p.fire('nh-synced');
  assert.deepEqual(p.order(), ['a', 'b', 'c'], 'auch der Abgleich sortiert dann nicht um');
});

// Cedrik, 26.12.2026: „prüfst du nochmal das gelesene Artikel wirklich ausgeblendet werden?“, dann: „Nach unten verschieben ist gut! Klappt das korrekt?“
test('a read article stays put while the page is open and sinks at the next opening', () => {
  const store = {};
  const p = page(store, ['a', 'b', 'c']);
  p.open('a');
  assert.deepEqual(p.order(), ['a', 'b', 'c']);
  assert.deepEqual(p.grey(), ['a']);
  const q = page(store, ['a', 'b', 'c'], { openedAt: T0 + 60e3 });
  assert.deepEqual(q.order(), ['b', 'c', '—', 'a']);
  assert.deepEqual(q.grey(), ['a']);
});

test('read top stories sink into the list below; without any left the block disappears', () => {
  const store = { 'nh-read': JSON.stringify({ a: T0 - 9000 }) };
  const p = page(store, ['a', 'b', 'c'], { top: ['a', 'b'] });
  assert.deepEqual(p.top(), ['b']);
  assert.deepEqual(p.onlyTop(), ['b'], 'die gelesene steht jetzt unten in der Liste');
  assert.deepEqual(p.order(), ['b', 'c', '—', 'a']);
  assert.equal(p.block.hidden, false);
  store['nh-read'] = JSON.stringify({ a: T0 - 9000, b: T0 - 9000 });
  assert.equal(page(store, ['a', 'b', 'c'], { top: ['a', 'b'] }).block.hidden, true);
});

// Gemessen an 29 stündlichen Fassungen (25./26.12.2026): 31-mal bekam dieselbe Überschrift einen anderen Link (Zeit → KStA, Welt plus → frei).
test('the same article under another link still counts as read', () => {
  const store = {};
  page(store, ['zeit'], { titles: { zeit: 'China will 2027 neue Mondlandefähre testen' } }).open('zeit');
  const q = page(store, ['ksta', 'b'], { openedAt: T0 + 36e5, titles: { ksta: 'China will 2027 neue Mondlandefähre  testen', b: 'Etwas ganz anderes steht hier' } });
  assert.deepEqual(q.order(), ['b', '—', 'ksta']);
  assert.deepEqual(q.grey(), ['ksta']);
});

test('same headline: only real ones count, and not tomorrow\'s edition', () => {
  assert.equal(titleKey('Wadephul: Zeigt Wachsamkeit der NATO'), titleKey('Wadephul – zeigt  Wachsamkeit der Nato'));
  assert.equal(titleKey('Die Lage'), null, 'zu kurz, um eindeutig zu sein');
  const t = 'Das Wichtigste vom Tage in Köln', read = { [titleKey(t)]: T0 };
  const at = (h) => new Date(T0 + h * 36e5).toISOString();
  assert.equal(readAt(read, 'x', t, at(-2)), T0);
  assert.equal(readAt(read, 'x', t, null), T0);
  assert.equal(readAt(read, 'x', t, at(20)), 0, 'neue Ausgabe mit gleicher Überschrift');
  assert.equal(readAt({ x: 5 }, 'x', t, at(20)), 5);
});

test('read articles are remembered longer than any article stays on the page', async () => {
  const { SOURCES } = await import('../src/build.js');
  const oldest = Math.max(...SOURCES.map((s) => s.maxAge ?? 0)) / 864e5;
  assert.ok(READ_DAYS > oldest, `${READ_DAYS} Tage gegen ${oldest}`);
  const store = { 'nh-read': JSON.stringify({ a: T0 - 10 * 864e5 }) };
  assert.deepEqual(page(store, ['a', 'b']).order(), ['b', '—', 'a']);
});

test('opening a read article again does not lift it back up', () => {
  const store = { 'nh-read': JSON.stringify({ a: T0 - 9000 }) };
  const p = page(store, ['a', 'b']);
  p.clock.now += 5000;
  p.open('a');
  const spot = { t: T0 + 5000, o: T0, v: 'f-welt', h: 'a', l: 'feed-main', top: 0, y: 0 };
  assert.deepEqual(page(store, ['a', 'b'], { openedAt: T0 + 9000, session: { 'nh-spot': JSON.stringify(spot) } }).order(), ['b', '—', 'a']);
});
