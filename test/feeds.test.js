import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFeed, cleanText, dedupe } from '../src/feeds.js';

const fx = (n) => readFileSync(new URL(`./fixtures/${n}.xml`, import.meta.url), 'utf8');

for (const name of ['zeit', 'ksta', 'spiegel', 'nyt']) {
  test(`${name}: parses at least 8 articles with title and link`, () => {
    const items = parseFeed(fx(name));
    assert.ok(items.length >= 8, `got ${items.length}`);
    for (const a of items) {
      assert.ok(a.title.length > 0);
      assert.match(a.link, /^https:\/\//);
    }
  });
}

test('zeit: first article title and image from enclosure', () => {
  const [a] = parseFeed(fx('zeit'));
  assert.match(a.title, /^Krankenkassenreform: /);
  assert.match(a.image, /img\.zeit\.de/);
  assert.equal(a.paid, null);
});

test('zeit: empty description gives empty teaser', () => {
  const w = parseFeed(fx('zeit')).find((a) => a.title.startsWith('Wetterbericht'));
  assert.equal(w.teaser, '');
});

test('ksta: id is trailing digits and paid flag is read', () => {
  const a = parseFeed(fx('ksta')).find((x) => x.id === '1444153');
  assert.ok(a);
  assert.equal(a.paid, false);
  assert.match(a.image, /image\.ds\.dumont\.de/);
});

test('nyt: image from media:content', () => {
  const [a] = parseFeed(fx('nyt'));
  assert.match(a.image, /^https:\/\//);
});

test('spiegel: channel titles are not articles', () => {
  const items = parseFeed(fx('spiegel'));
  assert.ok(!items.some((a) => a.title.startsWith('DER SPIEGEL')));
});

test('cleanText strips tags and decodes entities', () => {
  assert.equal(cleanText('<a>x</a> &quot;y&quot;'), 'x "y"');
  assert.equal(cleanText(undefined), '');
});

test('dedupe drops same link with #ref suffix', () => {
  const a = { id: '1', title: 'A', link: 'https://x.de/a', teaser: '', image: null, paid: null };
  const b = { ...a, id: '2', link: 'https://x.de/a#ref=rss' };
  assert.equal(dedupe([a, b]).length, 1);
});

test('ksta: image is requested small, not 1600px wide', () => {
  const a = parseFeed(fx('ksta')).find((x) => x.id === '1444153');
  assert.match(a.image, /[?&]w=240(&|$)/);
  assert.doesNotMatch(a.image, /w=1600/);
});

test('cleanText keeps text between encoded < and > (no tag)', () => {
  assert.equal(cleanText('Temperaturen &lt; 0 Grad: Glätte droht &gt; heute'), 'Temperaturen < 0 Grad: Glätte droht > heute');
});
