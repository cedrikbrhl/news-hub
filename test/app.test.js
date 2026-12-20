// Testansicht „App“ (Cedrik, 20.12.2026): Reddit und Apple News mischen, Zusammenfassen und volle Breite bleiben,
// Leiste unten und App-Anmutung „gerne mal testen“. Die normale Seite bleibt unverändert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from '../src/render.js';
import { liveScript } from '../src/live.js';

const NOW = new Date('2026-12-19T05:02:00Z');
const art = (o = {}) => ({ id: '1', title: 'Titel', link: 'https://x.de/a', teaser: 'Anreißer', image: null, paid: null, author: null, date: null, ...o });
const sec = (o = {}) => ({ key: 'zeit', name: 'Die Zeit', short: 'Zeit', group: 'welt', lang: 'de', articles: [art()], error: false, ...o });
const page = (variant) => renderPage({ sections: [sec()], updatedAt: NOW, variant });

test('the normal page stays as it is: no bottom bar, no app look', () => {
  const html = page();
  assert.ok(!html.includes('<nav class="tabbar"') && !html.includes('.tabbar{'));
  assert.ok(html.includes('<body>\n'));
  assert.ok(html.includes('<div class="pin">'));
});

test('test page has a bottom bar: Heute, Gemerkt, Köln heute, Quellen', () => {
  const html = page('test');
  assert.ok(html.includes('<body class="app">'));
  const bar = html.slice(html.indexOf('<nav class="tabbar"'), html.indexOf('</nav>', html.indexOf('<nav class="tabbar"')));
  const fors = [...bar.matchAll(/<label for="f-([a-z-]+)" class="tab[^"]*">/g)].map((m) => m[1]);
  assert.deepEqual(fors, ['alle', 'gemerkt', 'koelnheute', 'quellen']);
  for (const t of ['Heute', 'Gemerkt', 'Köln heute', 'Quellen']) assert.ok(bar.includes(`<span class="tl">${t}</span>`), t);
  assert.ok(bar.includes('<span class="n"></span>'), 'Zahl der gemerkten');
  assert.ok(html.includes('<input type="radio" name="f" id="f-koelnheute">'));
  assert.ok(html.includes('<input type="radio" name="f" id="f-quellen">'));
  // erbt sonst top:0 von der Rubrik-nav und wird bildschirmhoch
  assert.match(html, /\.tabbar\{position:fixed;top:auto;/);
});

test('Köln heute and Quellen are their own pages; the feed steps aside', () => {
  const html = page('test');
  assert.ok(html.includes('body:has(#f-koelnheute:checked) main,body:has(#f-quellen:checked) main{display:none}'));
  assert.ok(html.includes('body:has(#f-koelnheute:checked) .side{display:block}'));
  assert.ok(html.includes('body:has(#f-quellen:checked) .by-src{display:flex}'));
  assert.ok(html.includes('.app .by-src,.app .extra{flex-direction:column;'), 'alle Quellen untereinander');
});

test('test page: app look with bold headlines without serifs, filled rubric chips, a way back', () => {
  const html = page('test');
  assert.ok(html.includes('.app h3{font:700 '));
  assert.ok(html.includes('.app .filter input:checked+label{background:var(--ink);color:var(--bg)}'));
  assert.ok(html.includes('.app .pin{display:none}'), 'Gemerkt sitzt unten statt oben');
  // am breiten Bildschirm gibt es keine Leiste unten: dort bleiben „Gemerkt“ und die schlichte Seitenleiste
  const wide = html.slice(html.indexOf('@media (max-width:1179px){', html.indexOf('.testnote{')));
  for (const r of ['.app .pin{display:none}', '.app .filter label{', '.app .filter input:checked+label{']) assert.ok(wide.includes(r), r);
  assert.match(html, /<p class="testnote">Testansicht\. <a href="\.\.\/">Zur normalen Seite<\/a><\/p>/);
});

test('saved count goes to every count badge, top and bottom', () => {
  assert.ok(liveScript().includes("$$('.pin .n, .tabbar .n')"));
});
