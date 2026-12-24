// 24.12.2026: Beim Wischen folgt die Seite dem Finger; das Abgleich-Fenster lässt sich herunterziehen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { bahnScript, frontPage, inView } from '../src/bahn.js';
import { renderPage } from '../src/render.js';

const html = renderPage({ sections: [{ key: 'zeit', name: 'Die Zeit', short: 'Zeit', group: 'welt', lang: 'de', articles: [], error: false }], updatedAt: new Date('2026-12-20T07:00:00Z') });

test('the page that shows more is in front, never beyond the ends', () => {
  assert.equal(frontPage(0, 400, 6), 0);
  assert.equal(frontPage(190, 400, 6), 0);
  assert.equal(frontPage(210, 400, 6), 1);
  assert.equal(frontPage(-50, 400, 6), 0);
  assert.equal(frontPage(9999, 400, 6), 5);
});
test('previews pick the same articles as the filter of the real list', () => {
  assert.equal(inView('alle', ['welt'], false, false), true);
  assert.equal(inView('alle', ['technik'], true, false), false);
  assert.equal(inView('alle', ['welt'], false, true), false);
  assert.equal(inView('welt', ['koeln', 'welt'], false, true), true);
  assert.equal(inView('technik', ['welt'], false, false), false);
});
test('pages sit side by side only below desktop width, and only one page per swipe', () => {
  assert.match(html, /<div class="bahn"><main>/);
  assert.ok(html.includes('.bahn{display:contents}'));
  assert.match(html, /@media \(max-width:1179px\)\{\n\.bahn\{display:flex;[^}]*scroll-snap-type:x mandatory/);
  assert.ok(html.includes('scroll-snap-stop:always'));
});
test('all page scripts are valid JavaScript', () => {
  for (const [, js] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new vm.Script(js));
});
test('the sync sheet slides and can be pulled down', () => {
  assert.ok(html.includes('function vonUnten('));
  assert.ok(html.includes('.sync-sheet.geht{display:block;'));
});
test('previews are shifted with padding, not with a transform (Safari 27.3 would stop short of the page)', () => {
  const js = bahnScript(['alle', 'koeln']);
  assert.ok(js.includes('s.paddingTop = t'));
  assert.ok(!js.includes('.transform'));
});
test('previews are contained in Chrome, but never on the iPhone (Safari 27.3 would stop short)', () => {
  assert.ok(html.includes('.bahn>.seite{display:block;align-self:stretch;contain:strict}'));
  assert.ok(html.includes('@supports (-webkit-touch-callout:none){.bahn>.seite{align-self:flex-start;height:0;contain:none}}'));
});
test('nothing of a page sticks out into its neighbour, and four sources leave room for the time', () => {
  assert.match(html, /\.bahn>\*\{[^}]*overflow-x:clip/);
  assert.ok(html.includes('.meta:has(.src~.src~.src~.src){flex-wrap:wrap;'));
});
test('hidden texts of the previews stay inside the track, or the iPhone can zoom out (24.12.2026: page 1056 px instead of 402)', () => {
  assert.match(html, /\n\.bahn\{display:flex;position:relative;/);
});
