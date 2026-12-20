// Cedrik, 20.12.2026: „Kannst du in die Seitenleiste noch den aktuellen Bitcoin-Kurs einbauen?
// Und kannst du Fußballthemen rausfiltern? Das interessiert mich gar nicht“
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBitcoin, renderSide, BTC_URL } from '../src/side.js';
import { readFileSync } from 'node:fs';
import { isFootball, parseFeed } from '../src/feeds.js';
import { SOURCES } from '../src/build.js';
import { renderPage } from '../src/render.js';

test('parseBitcoin: price in euro and change over 24 hours', () => {
  assert.deepEqual(parseBitcoin({ bitcoin: { eur: 43497.4, eur_24h_change: -1.5129, last_updated_at: 1797765663 } }), { eur: 43497, change: -1.5 });
});

test('Bitcoin appears in the side column with price, change and credit', () => {
  const html = renderSide({ bitcoin: { eur: 43497, change: -1.5 } });
  assert.match(html, /<div class="btc"><dt>Bitcoin<\/dt><dd><b class="btc-eur">43\.497 €<\/b><\/dd><dd class="fine btc-change">1,5 % weniger als vor 24 Stunden<\/dd><\/div>/);
  assert.match(html, /Bitcoin: CoinGecko/);
  assert.match(renderSide({ bitcoin: { eur: 50000, change: 2.04 } }), /2,0 % mehr als vor 24 Stunden/);
});

test('the hourly run fetches the price from CoinGecko (the page itself contacts no one)', () => {
  assert.ok(BTC_URL.startsWith('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur'));
});

const a = (link, title, teaser = '') => ({ link, title, teaser });

test('football is recognised by the address of the article', () => {
  for (const link of [
    'https://www.sportschau.de/fussball/bundesliga/22-nach-02-koeln-holt-in-mainz-noch-einen-punkt',
    'https://www.express.de/sport/fussball/1-fc-koeln/1-fc-koeln-sortiert-waldschmidt-aus-1-1444554',
    'https://www.ksta.de/sport/1-fc-koeln/luca-waldschmidt-aussortiert-1444587',
    'https://www1.wdr.de/sport/bayer-leverkusen/spielbericht-eintracht-frankfurt-bayer-leverkusen-112.html',
    'https://www1.wdr.de/sport/fortuna-duesseldorf/fortuna-duesseldorf-rw-essen-anreise-fans-100.html',
    'https://www1.wdr.de/sport/fc-koeln/fc-koeln-wdr-sport-el-mala-fsv-mainz100.html',
    'https://www.sueddeutsche.de/sport/bundesliga-leipzig-dortmund-li.3598957',
    'https://www.welt.de/sport/fussball/article6b27ac3c8046f03a1d38e559/doppelpass',
  ]) assert.ok(isFootball(a(link, 'Titel')), link);
});

test('football on a general sport page is recognised by its words', () => {
  assert.ok(isFootball(a('https://www.ksta.de/sport/onyeka-begeistert-leverkusen-und-auch-bundestrainer-klopp-1444687', 'Onyeka begeistert Leverkusen – und auch Bundestrainer Klopp?')));
  assert.ok(isFootball(a('https://www.ksta.de/sport/ploetzlich-wintermeister-1444630', 'Plötzlich Wintermeister: Die Gründe für Leverkusens Erfolg')));
  assert.ok(isFootball(a('https://www.zeit.de/politik/2026-12/x', 'Fußball-WM 2030: Streit um Gastgeber')));
});

test('other sports and everything else stay', () => {
  assert.ok(!isFootball(a('https://www1.wdr.de/sport/hallenhockey-wm-deutschand-100.html', 'Düsseldorf bekommt Hallenhockey-WM')));
  assert.ok(!isFootball(a('https://www1.wdr.de/sport/handball/vfl-gummersbach-fuechse-berlin-lanxess-arena-100.html', 'Warum der VfL Gummersbach in Köln spielt')));
  assert.ok(!isFootball(a('https://www.ksta.de/sport/tadej-pogacar-von-spanischer-polizei-gestoppt-1444559', 'Polizei stoppt Rad-Superstar Pogacar')));
  assert.ok(!isFootball(a('https://www.nytimes.com/2026/12/20/us/politics/college-sports-act-passes-senate.html', 'Congress Gives Final Approval to Landmark College Sports Bill')));
  assert.ok(!isFootball(a('https://www.ksta.de/koeln/leverkusen-neue-bruecke-1444000', 'Leverkusen: Neue Rheinbrücke wird teurer')));
});

// Cedrik, 20.12.2026: „Kannst du auch Bitcoin und Kryptnews mit rein nehmen z.B. vom Blocktrainer oder BTC Echo?“
const fx = (n) => readFileSync(new URL(`./fixtures/${n}.xml`, import.meta.url), 'utf8');

test('Blocktrainer and BTC-ECHO are topic sources under Technik', () => {
  for (const [key, short, feed] of [['blocktrainer', 'Blocktrainer', 'https://www.blocktrainer.de/feed/'], ['btcecho', 'BTC-ECHO', 'https://www.btc-echo.de/feed/']]) {
    const s = SOURCES.find((x) => x.key === key);
    assert.ok(s, key);
    assert.equal(s.short, short);
    assert.equal(s.group, 'technik');
    assert.equal(s.feed, feed);
    assert.equal(s.limit, 5);
  }
});

test('BTC-ECHO: Plus+ articles are marked as paid, teasers lose the "Source:" tail', () => {
  const items = parseFeed(fx('btcecho'));
  assert.equal(items[0].paid, null);
  assert.equal(items[1].paid, true); // „Bitcoin 2027 …“ steht in der Kategorie Plus+
  assert.ok(items.every((a) => !/Source: BTC-ECHO/.test(a.teaser)), items[0].teaser);
  assert.match(items[0].teaser, /Zwei Ausnahmen macht er aber\.$/);
});

test('the crypto sources have their own colours', () => {
  const html = renderPage({ sections: [], updatedAt: new Date() });
  for (const k of ['blocktrainer', 'btcecho']) assert.ok(html.includes(`.src-${k}{--c:var(--${k})}`), k);
});
