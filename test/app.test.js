// Testansicht „App“ (Cedrik, 20.12.2026): Reddit und Apple News mischen, Zusammenfassen und volle Breite bleiben,
// Leiste unten und App-Anmutung „gerne mal testen“; danach „Mach das gerne so als Hauptseite!“.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from '../src/render.js';
import { liveScript } from '../src/live.js';
import { barScript } from '../src/bar.js';
import { testRedirect } from '../src/build.js';

const NOW = new Date('2026-12-19T05:02:00Z');
const art = (o = {}) => ({ id: '1', title: 'Titel', link: 'https://x.de/a', teaser: 'Anreißer', image: null, paid: null, author: null, date: null, ...o });
const sec = (o = {}) => ({ key: 'zeit', name: 'Die Zeit', short: 'Zeit', group: 'welt', lang: 'de', articles: [art()], error: false, ...o });
const page = () => renderPage({ sections: [sec()], updatedAt: NOW });

test('the app look is now the main page, without the test hint', () => {
  const html = page();
  assert.ok(html.includes('<body class="app">'));
  assert.ok(html.includes('<nav class="tabbar"'));
  assert.ok(!html.includes('testnote') && !html.includes('Testansicht'));
});

test('the old test address forwards to the main page', () => {
  const html = testRedirect();
  assert.match(html, /^<!DOCTYPE html>/);
  assert.ok(html.includes('<meta http-equiv="refresh" content="0; url=../">'));
  assert.ok(html.includes('<a href="../">'));
});

test('bar sits lower: smaller gap above the bottom edge (Cedrik: „ein bisschen weiter runter“)', () => {
  assert.match(page(), /\.tabbar\{[^}]*bottom:calc\(\.35rem \+ env\(safe-area-inset-bottom\) \* \.45\)/);
});

// Cedrik, 20.12.2026 (Home-Bildschirm): „könnte noch besser an die Rundung angepasst werden“.
// Gleicher Abstand seitlich und unten, etwas höher: die runden Enden laufen dann fast parallel zu den Bildschirmecken.
test('home screen app: bar keeps the same gap at the sides as below and is a bit taller', () => {
  const html = page();
  const gap = 'calc(.35rem + env(safe-area-inset-bottom) * .45)';
  // iOS meldet die Home-Bildschirm-App ohne Manifest nicht als „standalone“: Der Sicherheitsrand unten ist nur dort > 0.
  assert.ok(!html.includes('display-mode:standalone'));
  assert.match(html, new RegExp('\\.tabbar\\{[^}]*left:max\\(\\.75rem,' + gap.replace(/[().*+]/g, '\\$&') + '\\);right:max\\(\\.75rem,'));
  assert.match(html, /\.tabbar\{[^}]*padding:calc\(\.3rem \+ env\(safe-area-inset-bottom\) \* \.1\)/);
});

// Ursache des Fehlers auf „Köln heute“ und „Quellen“: die Regel für die obere Leiste traf jedes <nav>,
// also auch die Leiste unten. Die stand dann im Seitenfluss statt fest am Rand.
test('Köln heute and Quellen leave the bottom bar fixed', () => {
  const html = page();
  assert.ok(!/:checked\) nav[,{]/.test(html), 'Regel darf nicht jedes nav treffen');
  assert.ok(html.includes('body:has(#f-koelnheute:checked) nav:not(.tabbar),body:has(#f-quellen:checked) nav:not(.tabbar){position:static;'));
});

test('page script: a tab change starts at the top of the page', () => {
  const js = barScript();
  assert.ok(js.includes("querySelector('.tabbar')"));
  assert.ok(js.includes("'change'") && js.includes('scrollTo(0, 0)'));
  assert.ok(!js.includes('translateY'), 'keine Notlösung per Verschieben mehr');
  assert.ok(!/fetch|XMLHttpRequest|sendBeacon/.test(js));
  assert.ok(page().includes(js));
});

test('test page has a bottom bar: Heute, Gemerkt, Köln heute, Quellen', () => {
  const html = page();
  assert.ok(html.includes('<body class="app">'));
  const bar = html.slice(html.indexOf('<nav class="tabbar"'), html.indexOf('</nav>', html.indexOf('<nav class="tabbar"')));
  const fors = [...bar.matchAll(/<label for="f-([a-z-]+)" class="tab[^"]*">/g)].map((m) => m[1]);
  assert.deepEqual(fors, ['alle', 'gemerkt', 'koelnheute', 'quellen']);
  for (const t of ['Heute', 'Gemerkt', 'Köln heute', 'Quellen']) assert.ok(bar.includes(`<span class="tl">${t}</span>`), t);
  assert.ok(!bar.includes('<span class="n">'), 'keine Zahl: sah aus wie Ungelesenes (Cedrik, 20.12.2026)');
  assert.ok(html.includes('<input type="radio" name="f" id="f-koelnheute">'));
  assert.ok(html.includes('<input type="radio" name="f" id="f-quellen">'));
  // erbt sonst top:0 von der Rubrik-nav und wird bildschirmhoch
  assert.match(html, /\.tabbar\{position:fixed;top:auto;/);
});

test('Köln heute and Quellen are their own pages; the feed steps aside', () => {
  const html = page();
  assert.ok(html.includes('body:has(#f-koelnheute:checked) main,body:has(#f-quellen:checked) main{display:none}'));
  assert.ok(html.includes('body:has(#f-koelnheute:checked) .side{display:block}'));
  assert.ok(html.includes('body:has(#f-quellen:checked) .by-src{display:flex}'));
  assert.ok(html.includes('.app .by-src,.app .extra{flex-direction:column;'), 'alle Quellen untereinander');
});

test('test page: app look with bold headlines without serifs, filled rubric chips, a way back', () => {
  const html = page();
  assert.ok(html.includes('.app h3{font:700 '));
  assert.ok(html.includes('.app .filter input:checked+label{background:var(--ink);color:var(--bg)}'));
  assert.ok(html.includes('.app .pin{display:none}'), 'Gemerkt sitzt unten statt oben');
  // am breiten Bildschirm gibt es keine Leiste unten: dort bleiben „Gemerkt“ und die schlichte Seitenleiste
  const wide = html.slice(html.indexOf('@media (max-width:1179px){', html.indexOf('.testnote{')));
  for (const r of ['.app .pin{display:none}', '.app .filter label{', '.app .filter input:checked+label{']) assert.ok(wide.includes(r), r);
});


// Cedrik, 26.12.2026: „Icons reichen in der Leiste vermutlich oder?“
test('bottom bar shows icons only, the names stay readable for VoiceOver', () => {
  const html = page();
  assert.match(html, /\.tl\{[^}]*clip-path:inset\(50%\)/);
  assert.match(html, /\.tabbar::before\{[^}]*translateX\(calc\(var\(--i,0\) \* 100%\)\)/);
  assert.ok(html.includes('body:has(#f-quellen:checked) .tabbar{--i:3}'));
  for (let n = 1; n <= 4; n++) assert.ok(html.includes(`.tab:nth-of-type(${n}){grid-column:${n}}`)); // sonst weichen sie der Fläche aus
  // Ohne Beschriftung in der Leiste sagt die Seite selbst, wo man ist.
  assert.match(html, /#f-gemerkt:checked\) main::before\{content:"Gemerkt"/);
  assert.match(html, /#f-quellen:checked\) \.by-src::before\{content:"Quellen"/);
});

// Cedrik, 26.12.2026: „eindeutig … und gut aussehen im ausgewählten und abgewählten Zustand“
test('every bottom bar icon has a filled selected state', () => {
  const bar = page().match(/<nav class="tabbar"[\s\S]*?<\/nav>/)[0];
  const tabs = bar.match(/<label[\s\S]*?<\/label>/g);
  assert.equal(tabs.length, 4);
  for (const t of tabs) assert.match(t, /class="f"/);
  assert.match(page(), /\.tab-quellen\{color:var\(--ink\);--voll:currentColor/);
  assert.match(page(), /\.tab \.f\{fill:var\(--voll,none\)\}/);
});
