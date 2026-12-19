import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from '../src/render.js';

const art = (o = {}) => ({ id: '1', title: 'Titel', link: 'https://x.de/a', teaser: 'Anreißer', image: null, paid: null, ...o });
const page = (articles, extra = {}) =>
  renderPage({
    sections: [{ key: 'zeit', name: 'Die Zeit', articles, error: false, ...extra }],
    updatedAt: new Date('2026-12-19T05:02:00Z'),
  });

test('escapes HTML in titles', () => {
  const html = page([art({ title: '<b>&' })]);
  assert.ok(html.includes('&lt;b&gt;&amp;'));
  assert.ok(!html.includes('<b>&'));
});

test('article without image has no img tag', () => {
  assert.ok(!page([art()]).includes('<img'));
});

test('article with image has lazy img', () => {
  assert.match(page([art({ image: 'https://i.de/x.jpg' })]), /<img[^>]+loading="lazy"/);
});

test('empty teaser renders no teaser element', () => {
  assert.ok(!page([art({ teaser: '' })]).includes('class="teaser"'));
});

test('paid marker only for paid:true', () => {
  assert.ok(page([art({ paid: true })]).includes('class="plus"'));
  assert.ok(!page([art({ paid: null })]).includes('class="plus"'));
  assert.ok(!page([art({ paid: false })]).includes('class="plus"'));
});

test('error section shows notice', () => {
  assert.ok(page([], { error: true }).includes('Gerade nicht erreichbar.'));
});

test('no script tags', () => {
  assert.ok(!page([art()]).includes('<script'));
});

test('links open in new tab safely', () => {
  assert.match(page([art()]), /href="https:\/\/x\.de\/a" target="_blank" rel="noopener"/);
});

test('date and time in German, Berlin time', () => {
  const html = page([art()]);
  assert.ok(html.includes('Samstag'));
  assert.ok(html.includes('19. Dezember'));
  assert.ok(html.includes('06:02'));
});

test('section has anchor id and nav link', () => {
  const html = page([art()]);
  assert.ok(html.includes('id="zeit"'));
  assert.ok(html.includes('href="#zeit"'));
});

test('nav uses short labels so all four fit on a phone', () => {
  const html = renderPage({
    sections: [{ key: 'ksta', name: 'Kölner Stadt-Anzeiger', short: 'KStA', articles: [art()], error: false }],
    updatedAt: new Date('2026-12-19T05:02:00Z'),
  });
  assert.ok(html.includes('<a href="#ksta">KStA</a>'));
  assert.ok(html.includes('Kölner Stadt-Anzeiger</h2>'));
});

test('page offers a plain reload link (home-screen use has no browser bar)', () => {
  assert.match(page([art()]), /<a [^>]*href="\.\/"[^>]*>Neu laden<\/a>/);
});
