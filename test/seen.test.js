// Cedrik, 21.12.2026: „Können wir noch einen Algorithmus einbauen, der die Reihenfolge so anpasst, dass Beiträge,
// die ich noch nicht gesehen habe mit der Zeit nach oben rutschen?“ – zum Vorschlag (ungesehen, gesehen, gelesen;
// Trennlinie; erst beim nächsten Öffnen umsortieren): „Passt alles. Nur nimm gerne 3 oder 5 Sekunden“.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seenOrder, pruneSeen, sepViews, seenScript, SEEN_MS } from '../src/seen.js';
import { renderPage } from '../src/render.js';

test('seenOrder: unseen first, then seen, then read; order inside each group stays', () => {
  assert.deepEqual(seenOrder([0, 1, 0, 2, 1, 0]), [0, 2, 5, 1, 4, 3]);
  assert.deepEqual(seenOrder([]), []);
  assert.deepEqual(seenOrder([2, 2, 1]), [2, 0, 1]);
});

test('pruneSeen forgets entries older than four days and keeps at most 3000', () => {
  const now = Date.parse('2026-12-21T07:00:00Z'), day = 864e5;
  assert.deepEqual(pruneSeen({ a: now - 3.9 * day, b: now - 4.1 * day }, now), { a: now - 3.9 * day });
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
  assert.ok(js.includes("sort(document.querySelector('.feed-main'), true)"));
  assert.ok(js.includes("sort(document.querySelector('.feed-more'))"));
  assert.ok(js.includes("sort(document.querySelector('.feed-top'))"));
  assert.ok(js.includes('Date.now() - hiddenAt > 30 * 60 * 1000) { location.reload();'));
  assert.ok(js.includes("history.scrollRestoration = 'manual'"), 'nach dem Umsortieren oben anfangen');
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
