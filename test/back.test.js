// Cedrik, 25.12.2026: „jetzt springt die Seite wieder nach oben, wenn ich auf einen Artikel geklickt habe und zurück gehen.“
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { backSpot, backScript } from '../src/back.js';
import { seenScript } from '../src/seen.js';
import { renderPage } from '../src/render.js';

const T0 = 1e12, MIN = 60 * 1000;
const spot = { t: T0, o: T0 - 5 * MIN, v: 'f-welt', h: 'https://x.de/b', l: 'feed-main', top: 300, y: 2337 };

test('a spot counts for 30 minutes, like a visit', () => {
  assert.deepEqual(backSpot(JSON.stringify(spot), T0 + 29 * MIN), spot);
  assert.equal(backSpot(JSON.stringify(spot), T0 + 31 * MIN), null);
  assert.equal(backSpot(null, T0), null);
  assert.equal(backSpot('kaputt', T0), null);
});

test('the browser starts at the top on loading, the script for the way back comes last', () => {
  const html = renderPage({ sections: [], updatedAt: new Date('2026-12-25T10:00:00Z'), side: null });
  const head = html.slice(0, html.indexOf('</head>'));
  assert.ok(head.includes("history.scrollRestoration='manual'"), 'beim Neuladen oben anfangen, schon vor dem ersten Bild');
  assert.ok(!seenScript(['alle']).includes("scrollRestoration = 'manual'"), 'sonst bliebe es dauerhaft aus');
  assert.ok(html.includes(backScript()));
  assert.ok(html.indexOf(backScript()) > html.indexOf("querySelector('.tabbar')"), 'erst wenn Reihenfolge und Bahn stehen');
});

/** Kleine nachgebaute Seite für das echte Skript. */
function run(session = {}, { now = T0, items = { 'feed-main': [['https://x.de/a', 900], ['https://x.de/b', 1500]] } } = {}) {
  const on = {}, scrolled = [], radios = { 'f-alle': { id: 'f-alle', checked: true }, 'f-welt': { id: 'f-welt', checked: false } };
  const lists = Object.entries(items).map(([cls, rows]) => {
    const ol = { className: `feed ${cls}` };
    ol.lis = rows.map(([href, y]) => {
      const li = { parentNode: ol, getClientRects: () => (y === null ? [] : [1]), getBoundingClientRect: () => ({ top: y - ctx.scrollY }) };
      li.a = { getAttribute: () => href, closest: (s) => (s === '.item' ? li.a : s === 'li' ? li : null) };
      li.querySelector = () => li.a;
      return li;
    });
    return ol;
  });
  const ctx = {
    Date: class extends Date { static now() { return now; } }, JSON, scrollY: 0, history: { scrollRestoration: 'manual' }, nhOpened: now - MIN,
    scrollTo: (x, y) => { ctx.scrollY = y; scrolled.push(y); },
    setTimeout: (f) => f(),
    sessionStorage: { getItem: (k) => session[k] ?? null, setItem: (k, v) => { session[k] = v; }, removeItem: (k) => { delete session[k]; } },
    addEventListener: (t, f) => { (on[t] ||= []).push(f); },
    document: {
      visibilityState: 'visible', addEventListener: (t, f) => { (on[t] ||= []).push(f); },
      querySelector: () => Object.values(radios).find((r) => r.checked),
      querySelectorAll: () => lists.flatMap((l) => l.lis),
    },
  };
  ctx.window = ctx;
  vm.runInNewContext(backScript(), ctx);
  return { ctx, session, scrolled, lists, fire: (t, e = {}) => (on[t] || []).forEach((f) => f(e)) };
}

test('only opening an article hands the position to the browser; a reload starts at the top', () => {
  const p = run();
  p.fire('load');
  assert.equal(p.ctx.history.scrollRestoration, 'manual');
  p.fire('click', { target: p.lists[0].lis[1].a });
  assert.equal(p.ctx.history.scrollRestoration, 'auto');
  p.fire('pageshow', { persisted: true });
  assert.equal(p.ctx.history.scrollRestoration, 'manual', 'nach der Rückkehr wieder wie vorher');
});

test('opening an article remembers it, its place on the screen, the tab and the order', () => {
  const p = run();
  p.ctx.scrollY = 1200;
  p.fire('click', { target: p.lists[0].lis[1].a });
  assert.deepEqual(JSON.parse(p.session['nh-spot']), { t: T0, o: T0 - MIN, v: 'f-alle', h: 'https://x.de/b', l: 'feed-main', top: 300, y: 1200 });
});

test('a new browser tab leaves no spot behind', () => {
  const p = run();
  p.fire('click', { target: p.lists[0].lis[1].a, metaKey: true });
  assert.equal(p.session['nh-spot'], undefined);
});

test('if the iPhone had to load the page again, the same article stands at the same height', () => {
  const p = run({ 'nh-spot': JSON.stringify(spot) });
  assert.deepEqual(p.scrolled, [1200]);
  assert.equal(p.session['nh-spot'], undefined, 'gilt nur einmal');
});

test('an article that is gone or hidden falls back to the old height', () => {
  assert.deepEqual(run({ 'nh-spot': JSON.stringify(spot) }, { items: { 'feed-main': [['https://x.de/b', null]] } }).scrolled, [2337]);
  assert.deepEqual(run({ 'nh-spot': JSON.stringify(spot) }, { items: {} }).scrolled, [2337]);
});

test('the same article in two lists: back to the one that was tapped', () => {
  const p = run({ 'nh-spot': JSON.stringify(spot) }, { items: { 'feed-eil': [['https://x.de/b', 400]], 'feed-main': [['https://x.de/b', 1500]] } });
  assert.deepEqual(p.scrolled, [1200]);
});

test('Safari jumps to the top once more after loading: back to the article, unless you touched the page', () => {
  const p = run({ 'nh-spot': JSON.stringify(spot) });
  p.ctx.scrollY = 0;
  p.fire('load');
  assert.deepEqual(p.scrolled, [1200, 1200]);
  const q = run({ 'nh-spot': JSON.stringify(spot) });
  q.fire('pointerdown');
  q.ctx.scrollY = 0;
  q.fire('load');
  assert.deepEqual(q.scrolled, [1200]);
});

test('without an opened article the page starts at the top', () => {
  assert.deepEqual(run().scrolled, []);
  assert.deepEqual(run({ 'nh-spot': JSON.stringify(spot) }, { now: T0 + 31 * MIN }).scrolled, []);
});

test('if the page survived, the spot is dropped, so a later reload starts at the top', () => {
  for (const [t, e] of [['pageshow', { persisted: true }], ['visibilitychange', {}], ['pointerdown', {}]]) {
    const p = run();
    p.fire('click', { target: p.lists[0].lis[1].a });
    p.fire(t, e);
    assert.equal(p.session['nh-spot'], undefined, t);
  }
});
