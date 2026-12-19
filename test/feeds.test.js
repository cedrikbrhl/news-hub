import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFeed, cleanText, dedupe, skipAds, paidFromPage } from '../src/feeds.js';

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

// --- v2 ---
const first = (name, pred) => parseFeed(fx(name)).find(pred);

test('author: Zeit "DIE ZEIT: Ressort - Name" becomes the name', () => {
  const a = first('zeit', (x) => x.link.includes('teilkrankschreibung'));
  assert.equal(a.author, 'Lino Wimmer');
});

test('author: Zeit agency item without name is null', () => {
  const a = first('zeit', (x) => x.link.includes('/news/'));
  assert.equal(a.author, null);
});

test('author: KStA initials in brackets are dropped, double spaces collapsed', () => {
  const names = parseFeed(fx('ksta')).map((x) => x.author).filter(Boolean);
  assert.ok(names.includes('Lucie Rozanowicz'));
  assert.ok(names.includes('Gerhard Voogt'));
});

test('author: NYT keeps full byline; Spiegel has none', () => {
  assert.equal(parseFeed(fx('nyt'))[0].author, 'Jonathan Swan, Maggie Haberman and Julian E. Barnes');
  assert.ok(parseFeed(fx('spiegel')).every((x) => x.author === null));
});

test('date: pubDate becomes ISO string, missing becomes null', () => {
  assert.equal(parseFeed(fx('nyt'))[0].date, '2026-12-18T23:41:05.000Z');
  const noDate = parseFeed('<rss><channel><item><title>T</title><link>https://x.de/a</link></item></channel></rss>');
  assert.equal(noDate[0].date, null);
  const bad = parseFeed('<rss><channel><item><title>T</title><link>https://x.de/a</link><pubDate>quatsch</pubDate></item></channel></rss>');
  assert.equal(bad[0].date, null);
});

test('express links get their numeric id like KStA', () => {
  const a = parseFeed(fx('express'))[0];
  assert.equal(a.id, '1444161');
});

test('polizei: report number prefix and "(ots) -" are removed', () => {
  const a = parseFeed(fx('polizei')).find((x) => x.link.endsWith('/6413400'));
  assert.equal(a.title, '53-Jähriger bei Freigang aus Maßregelvollzug geflüchtet - Fahndung der Polizei läuft');
  assert.match(a.teaser, /^Während eines begleiteten Freigangs/);
  assert.ok(parseFeed(fx('polizei')).every((x) => !/^POL-/.test(x.title)));
});

test('links that only point to a homepage are dropped', () => {
  const xml = `<rss><channel>
<item><title>Start</title><link>https://www.zeit.de/index</link></item>
<item><title>Root</title><link>https://www.zeit.de/</link></item>
<item><title>Echt</title><link>https://www.zeit.de/politik/x</link></item></channel></rss>`;
  assert.deepEqual(parseFeed(xml).map((x) => x.title), ['Echt']);
});

test('skipAds drops shopping and newsroom self-promotion', () => {
  const items = parseFeed(fx('express'));
  assert.ok(items.some((x) => x.link.includes('/shoppingwelt/')));
  const clean = skipAds([...items, { ...items[0], link: 'https://www.express.de/redaktion/fotos-898036' }]);
  assert.ok(clean.every((x) => !/\/(shoppingwelt|redaktion)\//.test(x.link)));
  assert.equal(clean.length, items.length - 1);
});

test('paidFromPage reads isAccessibleForFree', () => {
  assert.equal(paidFromPage('{"isAccessibleForFree":false,"x":1}'), true);
  assert.equal(paidFromPage('{"isAccessibleForFree": "True"}'), false);
  assert.equal(paidFromPage('<html>nichts</html>'), null);
});

test('author: e-mail addresses (Presseportal <author>) are not shown as author', () => {
  assert.ok(parseFeed(fx('polizei')).every((x) => x.author === null));
});

test('atom feeds (WDR) are read: title, link, teaser, date, highlight', () => {
  const items = parseFeed(fx('wdr'));
  assert.equal(items.length, 35);
  const [a] = items;
  assert.equal(a.title, 'Öko-Weihnachtsbäume unterstützen soziale Projekte');
  assert.equal(a.link, 'https://www1.wdr.de/nrw/rheinland/bonn/weihnachtsbaeume-naturschutz-bonn-nala-eifel-100.html');
  assert.match(a.teaser, /^Seit 40 Jahren organisiert der Bonner Verein/);
  assert.equal(a.date, '2026-12-19T04:02:00.000Z');
  assert.equal(items.filter((x) => x.top).length, 5);
});

test('image from the first <img> in the description (The Decoder, 9to5Mac)', () => {
  assert.match(parseFeed(fx('decoder'))[0].image, /^https:\/\/the-decoder\.de\/wp-content\/uploads\//);
  assert.match(parseFeed(fx('mac'))[0].image, /^https:\/\/9to5mac\.com\/wp-content\/uploads\//);
});

test('Fuji Rumors: the "Join Now … Community" line is not part of the teaser', () => {
  for (const a of parseFeed(fx('fuji'))) assert.ok(!/Join Now/i.test(a.teaser), a.teaser);
  assert.match(parseFeed(fx('fuji'))[0].teaser, /^Here are the first images/);
});

test('Stadt Köln: a teaser that is only a date is dropped', () => {
  assert.equal(parseFeed(fx('stadt')).find((a) => a.title.startsWith('Bezirksregierung')).teaser, '');
});

test('9to5Mac images are requested small (?w=240), with entities in the URL decoded', () => {
  for (const a of parseFeed(fx('mac')).filter((x) => x.image)) {
    assert.match(a.image, /^https:\/\/9to5mac\.com\/[^?]+\?w=240$/, a.image);
  }
});

test('teasers the feed cut off end at the last full sentence, not mid-word (Polizei, Fuji Rumors)', () => {
  for (const f of ['polizei', 'fuji']) {
    for (const a of parseFeed(fx(f)).filter((x) => x.teaser)) {
      assert.ok(!/\.\.\.$|[^ ]…$/.test(a.teaser), `${f}: ${a.teaser.slice(-60)}`);
      // ganzer Satz – oder, wenn der Feed nur einen angefangenen Satz liefert, ein sauberes „ …“
      assert.match(a.teaser, /([.!?“”"»)]| …)$/, `${f}: ${a.teaser.slice(-60)}`);
    }
  }
  assert.match(parseFeed(fx('polizei')).find((a) => a.title.includes('Maßregelvollzug')).teaser, /in Porz untergebracht ist\.$/);
  assert.ok(parseFeed(fx('fuji')).some((a) => a.teaser.endsWith('announced on December 31.')));
});

test('9to5Mac: the trailing "more…" link text is removed', () => {
  for (const a of parseFeed(fx('mac'))) assert.ok(!/more…$/.test(a.teaser), a.teaser.slice(-40));
});

test('a cut-off teaser without any full sentence keeps its text and gets one "…"', () => {
  const xml = '<rss><channel><item><title>T</title><link>https://x.de/a</link><description>Ein langer Satz ohne Ende und ohne Punkt der einfach weitergeht ...</description></item></channel></rss>';
  assert.equal(parseFeed(xml)[0].teaser, 'Ein langer Satz ohne Ende und ohne Punkt der einfach weitergeht …');
});

test('a date like "(18. Dezember)" or "z. B." is no sentence end when shortening', () => {
  const xml = (d) => `<rss><channel><item><title>T</title><link>https://x.de/a</link><description>${d}</description></item></channel></rss>`;
  assert.equal(parseFeed(xml('Ein erster ganzer Satz mit genug Länge davor. Die Polizei hat in der Nacht auf Freitag (18. Dezember) z. B. umgehend ...'))[0].teaser,
    'Ein erster ganzer Satz mit genug Länge davor.');
});

test('teaser falls back to content:encoded when a feed has no description (Utopia)', () => {
  const xml = `<rss><channel><item><title>T</title><link>https://u.de/a</link>
<content:encoded><![CDATA[<p>Was du beachten solltest und wie gesund Salat ist.</p>]]></content:encoded></item></channel></rss>`;
  assert.equal(parseFeed(xml)[0].teaser, 'Was du beachten solltest und wie gesund Salat ist.');
});

test('WordPress image captions are not part of the teaser', () => {
  const xml = `<rss><channel><item><title>T</title><link>https://v.de/a</link>
<description><![CDATA[<div class="wp-caption thumb-caption"><img src="https://v.de/x.jpg" alt="" /><p class="wp-caption-text">© Max Muster</p></div>Der Text beginnt hier.]]></description></item></channel></rss>`;
  const [a] = parseFeed(xml);
  assert.equal(a.teaser, 'Der Text beginnt hier.');
  assert.equal(a.image, 'https://v.de/x.jpg');
});

test('author: SZ "Von …" loses the "Von", liveblog notes are no author', () => {
  const sz = parseFeed(fx('sz'));
  assert.equal(sz[3].author, 'Aurelie von Blazekovic');
  assert.equal(sz[7].author, 'Markus Balser und Robert Roßmann, Berlin');
  assert.equal(sz[1].author, null);
});
