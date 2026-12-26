// Cedrik, 26.12.2026: „Bekommen wir hier auch ein pull to refresh eingebaut“
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { pullShare, pullScript, PULL_NEED } from '../src/pull.js';
import { renderPage } from '../src/render.js';

function run({ standalone = true, dialog = false } = {}) {
  const on = {}, cls = new Set(), el = { style: {}, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle: (c, f) => (f ? cls.add(c) : cls.delete(c)) }, setAttribute() {} };
  const ctx = {
    navigator: { standalone }, scrollY: 0, fresh: 0,
    addEventListener: (t, f) => { (on[t] ||= []).push(f); },
    document: { createElement: () => el, body: { appendChild: () => { ctx.added = true; } }, querySelector: () => (dialog ? {} : null) },
  };
  ctx.window = ctx;
  ctx.nhFresh = () => { ctx.fresh++; };
  vm.runInNewContext(pullScript(), ctx);
  const fire = (t, e = {}) => (on[t] || []).forEach((f) => f(e));
  return { ctx, cls, el, on, fire,
    down: (n = 1) => fire('touchstart', { touches: Array(n).fill({}) }),
    pull: (d) => { ctx.scrollY = -d; fire('scroll'); }, up: () => fire('touchend', { touches: [] }) };
}

test('pulling far enough and letting go loads the page afresh, once', () => {
  const p = run();
  p.down(); p.pull(40); p.pull(PULL_NEED + 5);
  assert.ok(p.cls.has('ready'));
  assert.equal(p.ctx.fresh, 0, 'erst beim Loslassen');
  p.up(); p.pull(20); p.down(); p.pull(PULL_NEED + 5); p.up();
  assert.equal(p.ctx.fresh, 1);
  assert.ok(p.cls.has('busy'));
});

test('a short pull, or pushing back before letting go, does nothing', () => {
  const p = run();
  p.down(); p.pull(PULL_NEED - 10); p.up();
  p.down(); p.pull(PULL_NEED + 10); p.pull(20); p.up();
  assert.equal(p.ctx.fresh, 0);
});

test('bouncing at the top after a fast scroll, two fingers and an open sheet do not refresh', () => {
  const p = run();
  p.ctx.scrollY = 600; p.down(); p.pull(PULL_NEED + 20); p.up();
  p.ctx.scrollY = 0; p.down(2); p.pull(PULL_NEED + 20); p.up();
  assert.equal(p.ctx.fresh, 0);
  const q = run({ dialog: true });
  q.down(); q.pull(PULL_NEED + 20); q.up();
  assert.equal(q.ctx.fresh, 0);
});

test('only in the home-screen app: browsers have their own', () => {
  const p = run({ standalone: false });
  assert.ok(!p.ctx.added);
  assert.deepEqual(Object.keys(p.on), []);
});

test('the arrow fills up with the pull', () => {
  assert.equal(pullShare(0), 0);
  assert.equal(pullShare(-5), 0);
  assert.equal(pullShare(PULL_NEED), 1);
  assert.equal(pullShare(PULL_NEED * 3), 1);
});

test('pull and round arrow do the same thing', () => {
  const html = renderPage({ sections: [], updatedAt: new Date('2026-12-26T06:00:00Z'), side: null });
  assert.ok(html.includes(pullScript()));
  assert.ok(html.indexOf('window.nhFresh = ') < html.indexOf(pullScript()));
  assert.equal(html.split("'?frisch=' + Date.now()").length, 2, 'nur einmal gebaut');
  assert.match(html, /\.pull\{[^}]*position:fixed/);
  assert.match(html, /prefers-reduced-motion:reduce\)\{[^\n]*\.pull/);
});
