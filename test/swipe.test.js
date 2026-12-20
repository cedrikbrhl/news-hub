import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swipeTarget } from '../src/swipe.js';
import { renderPage } from '../src/render.js';

const ORDER = ['alle', 'koeln', 'welt', 'technik', 'umwelt'];
const g = (o) => ({ dx: -80, dy: 10, startX: 200, width: 375, ...o });

test('swipe left goes to the next category, right to the previous one', () => {
  assert.equal(swipeTarget(ORDER, 'alle', g({})), 'koeln');
  assert.equal(swipeTarget(ORDER, 'technik', g({})), 'umwelt');
  assert.equal(swipeTarget(ORDER, 'koeln', g({ dx: 80 })), 'alle');
});

test('no wrap-around at the ends', () => {
  assert.equal(swipeTarget(ORDER, 'alle', g({ dx: 80 })), null);
  assert.equal(swipeTarget(ORDER, 'umwelt', g({})), null);
});

test('short or mostly vertical moves are ignored (scrolling stays scrolling)', () => {
  assert.equal(swipeTarget(ORDER, 'alle', g({ dx: -40 })), null);
  assert.equal(swipeTarget(ORDER, 'alle', g({ dx: -80, dy: 60 })), null);
});

test('swipes from the screen edges are left to iOS (back gesture)', () => {
  assert.equal(swipeTarget(ORDER, 'koeln', g({ dx: 80, startX: 10 })), null);
  assert.equal(swipeTarget(ORDER, 'alle', g({ startX: 368 })), null);
});

test('no swipe while a source filter is chosen', () => {
  assert.equal(swipeTarget(ORDER, 's-zeit', g({})), null);
  assert.equal(swipeTarget(ORDER, null, g({})), null);
});

test('page carries the swipe script on the article list, passive touch listeners, gentle motion only when allowed', () => {
  const html = renderPage({ sections: [{ key: 'zeit', name: 'Die Zeit', short: 'Zeit', group: 'welt', lang: 'de', articles: [], error: false }], updatedAt: new Date('2026-12-20T07:00:00Z') });
  const last = html.match(/<script>[\s\S]*?<\/script>/g).at(-1);
  assert.ok(last.includes('function swipeTarget('));
  assert.ok(last.includes('["alle","koeln","welt","technik","umwelt","gemerkt"]'));
  assert.ok(last.includes("'touchstart'") && last.includes("'touchend'"));
  assert.ok(last.includes('passive: true'));
  assert.ok(last.includes("querySelector('main')"));
  assert.match(html, /@media \(prefers-reduced-motion:no-preference\)\{[^\n]*main\.swipe-l\{animation:/);
});

test('swipe motion is soft: fade with a small slide, eased, and the page cannot shift sideways', () => {
  const html = renderPage({ sections: [{ key: 'zeit', name: 'Die Zeit', short: 'Zeit', group: 'welt', lang: 'de', articles: [], error: false }], updatedAt: new Date('2026-12-20T07:00:00Z') });
  const kf = html.match(/@keyframes sw-l\{from\{([^}]*)\}\}/)[1];
  assert.ok(kf.includes('opacity:0'));
  const px = Number(kf.match(/translateX\((\d+)px\)/)[1]);
  assert.ok(px > 0 && px <= 12, `Weg ${px}px`);
  assert.match(html, /main\.swipe-l\{animation:sw-l \.28s cubic-bezier\(/);
  assert.ok(html.includes('body{overflow-x:clip}') || /body\{[^}]*overflow-x:clip/.test(html));
});

test('long web addresses in teasers wrap, sideways finger moves never pan the page', () => {
  const html = renderPage({ sections: [{ key: 'polizei', name: 'Polizei Köln', short: 'Polizei', group: 'koeln', lang: 'de', articles: [{ id: '1', title: 'T', link: 'https://x.de/a', teaser: 'Nachtrag https://www.presseportal.de/blaulicht/pm/12415/6413400', image: null, paid: null, author: null, date: null }], error: false }], updatedAt: new Date('2026-12-20T07:00:00Z') });
  assert.ok(html.includes('.teaser,.kicker{overflow-wrap:anywhere}'));
  assert.ok(html.includes('html,body{overflow-x:clip}'));
  assert.ok(html.includes('main{touch-action:pan-y pinch-zoom}'));
});
