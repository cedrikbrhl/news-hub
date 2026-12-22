import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage, splitKicker, formatWhen } from '../src/render.js';

const NOW = new Date('2026-12-19T05:02:00Z'); // 06:02 in Köln
const art = (o = {}) => ({ id: '1', title: 'Titel', link: 'https://x.de/a', teaser: 'Anreißer', image: null, paid: null, author: null, date: null, ...o });
const sec = (o = {}) => ({ key: 'zeit', name: 'Die Zeit', short: 'Zeit', group: 'welt', lang: 'de', articles: [art()], error: false, ...o });
const page = (sections = [sec()]) => renderPage({ sections, updatedAt: NOW });
const one = (a) => page([sec({ articles: [art(a)] })]);

test('escapes HTML in titles', () => {
  const html = one({ title: '<b>&' });
  assert.ok(html.includes('&lt;b&gt;&amp;'));
  assert.ok(!html.includes('<b>&'));
});

test('image only when present, lazy loaded', () => {
  assert.ok(!one({}).includes('<img'));
  assert.match(one({ image: 'https://i.de/x.jpg' }), /<img[^>]+loading="lazy"/);
});

test('empty teaser renders no teaser element', () => {
  assert.ok(!one({ teaser: '' }).includes('class="teaser"'));
});

test('paid marker: lock with "Abo" in the source line (before the time), only for paid:true', () => {
  const html = one({ paid: true, date: '2026-12-19T07:00:00+01:00' });
  assert.match(html, /<p class="meta">.*<span class="paid"><svg class="lock" viewBox="0 0 12 12" aria-hidden="true">.*<\/svg>Abo<span class="sr">, Bezahlartikel<\/span><\/span><time/);
  assert.ok(!/<h3[^>]*>[^<]*<span class="plus"/.test(html));
  assert.ok(!html.includes('class="plus"'));
  assert.ok(!one({ paid: null }).includes('class="paid"'));
  assert.ok(!one({ paid: false }).includes('class="paid"'));
});


test('articles open in the same window', () => {
  const html = page();
  assert.match(html, /href="https:\/\/x\.de\/a"/);
  assert.ok(!html.includes('target="_blank"'));
});

test('header date and time in German, Berlin time', () => {
  const html = page();
  assert.ok(html.includes('Samstag'));
  assert.ok(html.includes('19. Dezember'));
  assert.ok(html.includes('06:02'));
});

test('filter Alle / Köln / Welt, Alle preselected', () => {
  const html = page();
  assert.match(html, /<input type="radio" name="f" id="f-alle" checked>\s*<label for="f-alle">Alle<\/label>/);
  assert.match(html, /<label for="f-koeln">Köln<\/label>/);
  assert.match(html, /<label for="f-welt">Welt<\/label>/);
  assert.ok(html.includes('#f-koeln:checked'));
});

test('items are mixed by rank and carry their group', () => {
  const html = page([
    sec({ articles: [art({ title: 'Z1', link: 'https://x.de/z1' }), art({ title: 'Z2', link: 'https://x.de/z2' })] }),
    sec({ key: 'ksta', short: 'KStA', group: 'koeln', articles: [art({ title: 'K1', link: 'https://x.de/k1' })] }),
  ]);
  const order = [...html.matchAll(/<h3>([^<]+)/g)].map((m) => m[1]);
  assert.deepEqual(order, ['Z1', 'K1', 'Z2']);
  assert.match(html, /<li data-g="koeln"[^>]*>[\s\S]*K1/);
});

test('meta line shows source, author and time', () => {
  const html = one({ author: 'Lino Wimmer', date: '2026-12-19T04:15:00Z' });
  assert.match(html, /class="src src-zeit">Zeit</);
  assert.ok(html.includes('Lino Wimmer'));
  assert.match(html, /<time datetime="2026-12-19T04:15:00Z">05:15<\/time>/);
});

test('no author and no date render nothing extra', () => {
  const html = one({});
  assert.ok(!html.includes('class="by"'));
  assert.ok(!html.includes('<time'));
});

test('kicker is shown above the shortened headline', () => {
  const html = one({ title: 'Krankenkassenreform: Ärzteverband warnt vor Überforderung' });
  assert.match(html, /<p class="kicker">Krankenkassenreform<\/p><h3>Ärzteverband warnt vor Überforderung/);
});

test('long words are hyphenated in headlines only (Cedrik, 20.12.2026); teasers stay unbroken, iOS split them too often', () => {
  const html = page();
  assert.ok(html.includes('h3{-webkit-hyphens:auto;hyphens:auto;hyphenate-limit-chars:10 4 4;-webkit-hyphenate-limit-before:4;-webkit-hyphenate-limit-after:4}'));
  assert.ok(!/\.teaser[^{]*\{[^}]*hyphens:auto/.test(html));
  assert.ok(!html.includes('hyphens:manual'));
  assert.ok(html.includes('<html lang="de">'));
});

// Cedrik, 20.12.2026: „Schau dir doch nochmal den Zeilenumbruch an. Der ist manchmal etwas komisch.“
// „balance“ brach früh um („Das sind die 13 besten / Bücher des Jahres“); „pretty“ füllt die Zeilen und vermeidet nur ein einzelnes Schlusswort.
test('headlines fill their lines and only avoid a lone last word', () => {
  assert.match(page(), /h3\{[^}]*text-wrap:pretty/);
  assert.ok(!page().includes('text-wrap:balance'));
});

test('failed sources are named once above the list', () => {
  const html = page([sec(), sec({ key: 'nyt', short: 'NYT', articles: [], error: true }), sec({ key: 'polizei', short: 'Polizei', group: 'koeln', articles: [], error: true })]);
  assert.ok(html.includes('Gerade nicht erreichbar: NYT, Polizei.'));
  assert.ok(!page().includes('Gerade nicht erreichbar'));
});

test('home screen icon; header bar with name, round reload button and theme switch', () => {
  const html = page();
  assert.ok(html.includes('<link rel="apple-touch-icon" href="apple-touch-icon-dunkel.png">'));
  assert.match(html, /<div class="bar"><p class="brand"><span class="mark" aria-hidden="true">N<\/span>News Hub<\/p><div class="tools">/);
  assert.match(html, /<a class="tool reload hard-reload" href="\.\/" aria-label="App frisch laden" title="App frisch laden"><svg[^>]*aria-hidden="true">/);
  // Ohne Skript bleibt der Schalter versteckt, die Seite folgt dann der Systemeinstellung.
  assert.match(html, /<button class="tool theme" type="button" hidden aria-label="Hell oder dunkel" title="Hell oder dunkel"><svg class="i-moon"[^>]*>.*<\/svg><svg class="i-sun"[^>]*>.*<\/svg><\/button>/);
  assert.ok(!html.includes('>Neu laden</a>'));
});

test('header summary: one coloured dot per source (like the icon), article and source count, time', () => {
  const html = page([sec(), sec({ key: 'ksta', name: 'Kölner Stadt-Anzeiger', short: 'KStA', group: 'koeln', articles: [art({ id: '2', link: 'https://x.de/b' }), art({ id: '3', link: 'https://x.de/c' })] }),
    sec({ key: 'nyt', name: 'New York Times', short: 'NYT', error: true, articles: [] })]);
  assert.match(html, /<p class="updated"><span class="dots" aria-hidden="true"><span class="dot src-zeit" title="Die Zeit"><\/span><span class="dot src-ksta" title="Kölner Stadt-Anzeiger"><\/span><\/span>3 Artikel aus 2 Quellen, Stand 06:02 Uhr<\/p>/);
  // ruhiger als früher: kleine runde, blasse Punkte (Cedrik: „etwas aufdringlich“)
  assert.ok(html.includes('.dot{width:.42rem;height:.42rem;border-radius:50%;background:var(--c);opacity:.5}'));
  assert.match(page(), /1 Artikel aus 1 Quelle,/);
});

test('theme switch: small inline script, remembers the choice, back to automatic when it matches the system', () => {
  const html = page();
  const scripts = html.match(/<script>[\s\S]*?<\/script>/g);
  assert.equal(scripts.length, 2);
  assert.ok(!html.includes('<script src'));
  // Früh im Kopf, damit nichts aufblitzt.
  assert.ok(html.indexOf(scripts[0]) < html.indexOf('<style>'));
  assert.ok(scripts[0].includes("localStorage.getItem('theme')"));
  assert.ok(scripts[1].includes("localStorage.removeItem('theme')"));
  assert.ok(scripts[1].includes('theme-color'));
  assert.ok(scripts[1].includes('.hidden = false') || scripts[1].includes('.hidden=false'));
});

test('dark colours apply with the system setting unless light was chosen, or when dark was chosen', () => {
  const html = page();
  assert.match(html, /:root\{[^}]*color-scheme:light\}/);
  assert.match(html, /@media \(prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)\{[^}]*--bg:#14181E[^}]*color-scheme:dark\}/);
  assert.match(html, /\n:root\[data-theme=dark\]\{[^}]*--bg:#14181E[^}]*color-scheme:dark\}/);
  assert.ok(html.includes(':root[data-theme=dark] .i-moon{display:none}'));
});

test('splitKicker splits short lead-ins only', () => {
  assert.deepEqual(splitKicker('»ZDF Magazin Royale«: Böhmermann trollt Kritiker'), { kicker: '»ZDF Magazin Royale«', title: 'Böhmermann trollt Kritiker' });
  assert.deepEqual(splitKicker('Ohne Doppelpunkt'), { kicker: null, title: 'Ohne Doppelpunkt' });
  const long = 'Ein sehr langer Vorspann der viel zu lang für eine Dachzeile ist: Rest';
  assert.deepEqual(splitKicker(long), { kicker: null, title: long });
  const quoted = '„Er sagte: Wir bleiben“ – Bürgermeister im Interview';
  assert.deepEqual(splitKicker(quoted), { kicker: null, title: quoted });
  assert.deepEqual(splitKicker('Nur Vorspann:'), { kicker: null, title: 'Nur Vorspann:' });
});

test('formatWhen: today, yesterday, older, invalid', () => {
  assert.equal(formatWhen('2026-12-19T04:15:00Z', NOW), '05:15');
  assert.equal(formatWhen('2026-12-18T20:40:00Z', NOW), 'gestern 21:40');
  assert.equal(formatWhen('2026-12-17T10:00:00Z', NOW), '17. Dez.');
  assert.equal(formatWhen(null, NOW), '');
  assert.equal(formatWhen('quatsch', NOW), '');
});

test('review: "gestern" is the previous calendar day across the DST switch', () => {
  // 29.03.2027 00:30 Sommerzeit; Artikel vom Sonntag 28.03. 12:00
  assert.equal(formatWhen('2027-03-28T10:00:00Z', new Date('2027-03-28T22:30:00Z')), 'gestern 12:00');
});

test('review: English lang only on the English texts, not on the German meta line', () => {
  const html = page([sec({ key: 'nyt', short: 'NYT', lang: 'en', articles: [art({ title: 'Opinion: Hello', author: 'A B' })] })]);
  assert.ok(!/<li [^>]*lang=/.test(html));
  assert.match(html, /<p class="kicker" lang="en">Opinion<\/p><h3 lang="en">Hello/);
  assert.match(html, /<p class="teaser" lang="en">/);
});

test('review: an empty filter view says so', () => {
  const html = page();
  assert.ok(html.includes('Heute keine Köln-Meldungen'));
  assert.ok(html.includes('Heute keine Welt-Meldungen'));
});

test('review: filter has a clear name, big tap targets, page has a main heading', () => {
  const html = page();
  assert.ok(html.includes('<legend class="sr">Rubriken</legend>'));
  assert.ok(html.includes('min-height:44px'));
  assert.match(html, /<h1 class="weekday">Samstag<\/h1>/);
});

test('duplicate story: one entry with both source labels, no "Auch bei" line, filter for both groups', () => {
  const html = page([
    sec({ key: 'spiegel', short: 'Spiegel', group: 'welt', articles: [art({ title: 'ZDF Magazin Royale: Böhmermann trollt Kritiker', link: 'https://spiegel.de/b' })] }),
    sec({ key: 'express', short: 'Express', group: 'koeln', articles: [art({ title: 'Satireshow: Böhmermann beendet ZDF Magazin Royale', link: 'https://express.de/b', paid: true })] }),
  ]);
  assert.equal((html.match(/<li /g) ?? []).length, 1);
  assert.match(html, /<li data-g="welt koeln">/);
  assert.match(html, /<span class="src src-spiegel">Spiegel<\/span><span class="src src-express">Express<\/span>/);
  assert.ok(!html.includes('Auch bei'));
  assert.ok(!html.includes('class="also"'));
  assert.ok(!html.includes('express.de/b'));
  assert.ok(html.includes('body:has(#f-koeln:checked) .feed li:not([data-g~="koeln"])'));
  assert.ok(html.includes('.feed-main:not(:has([data-g~="koeln"]))'));
});

test('flat list like a social feed: no card frame, full width on the phone, one column on desktop', () => {
  const html = page();
  assert.ok(html.includes('.feed{list-style:none;margin:0 -1rem;padding:0}'));
  assert.ok(!/\.feed\{[^}]*border-radius/.test(html));
  assert.match(html, /@media \(min-width:760px\)\{\.wrap\{max-width:52rem\}/);
  assert.ok(!html.includes('grid-template-columns:1fr 1fr'));
});

test('filters Technik and Umwelt instead of Themen, each with its own empty notice', () => {
  const html = page();
  assert.ok(!html.includes('themen'));
  for (const [id, label] of [['technik', 'Technik'], ['umwelt', 'Umwelt']]) {
    assert.ok(html.includes(`<input type="radio" name="f" id="f-${id}"><label for="f-${id}">${label}</label>`), id);
    assert.ok(html.includes(`body:has(#f-${id}:checked) .feed li:not([data-g~="${id}"])`), id);
    assert.ok(html.includes(`Heute keine ${label}-Meldungen.`), id);
  }
});

test('Technik/Umwelt: only the top 2 per source under "Alle", the rest under their tab', () => {
  const topic = sec({ key: 'decoder', short: 'Decoder', group: 'technik',
    articles: [1, 2, 3].map((i) => art({ id: `d${i}`, title: `Decoder Nummer${i} Meldung${i}`, link: `https://d.de/${i}` })),
    more: [art({ id: 'd4', title: 'Decoder Weiteres Viertes', link: 'https://d.de/4' })] });
  const news = sec({ articles: Array.from({ length: 10 }, (_, i) => art({ id: `n${i}`, title: `Nachricht${i} Thema${i}`, link: `https://n.de/${i}` })) });
  const html = page([news, topic]);
  assert.match(html, /<li data-g="technik"><a class="item" href="https:\/\/d\.de\/1">/);
  assert.match(html, /<li data-g="technik"><a class="item" href="https:\/\/d\.de\/2">/);
  assert.match(html, /<li data-g="technik" data-tab><a class="item" href="https:\/\/d\.de\/3">/);
  assert.match(html, /<li data-g="technik" data-tab><a class="item" href="https:\/\/d\.de\/4">/);
  assert.ok(html.includes('body:has(#f-alle:checked) .feed li[data-tab]'));
  assert.ok(html.includes('body:has(#f-alle:checked) .more:not(:has(li:not([data-tab])))'));
});

test('new name "News Hub" in title, brand and home-screen name', () => {
  const html = page();
  assert.ok(!html.includes('Zeitungsschau'));
  assert.ok(html.includes('<title>News Hub – Samstag, 19. Dezember</title>'));
  assert.ok(html.includes('<meta name="apple-mobile-web-app-title" content="News Hub">'));
});

test('side column: hidden unless the screen is wide, then filters left and Köln info right', () => {
  const html = page();
  assert.ok(html.includes('.side{display:none}'));
  const wide = html.slice(html.indexOf('@media (min-width:1180px)'));
  assert.ok(html.includes('@media (min-width:1180px)'));
  // Seitenleisten am äußeren Rand, die Liste bleibt in der Mitte (Cedrik, 19.12.2026)
  assert.ok(wide.includes('.wrap{max-width:none;padding:0 2rem 4rem;display:grid;grid-template-columns:minmax(10rem,1fr) minmax(0,52rem) minmax(16rem,1fr);column-gap:2.5rem}'));
  assert.ok(wide.includes('header{grid-column:2}'));
  assert.ok(wide.includes('nav{grid-column:1;justify-self:start;width:10rem'));
  assert.ok(wide.includes('.side{display:block;grid-column:3;justify-self:end;width:16rem'));
  assert.ok(wide.includes('.filter{flex-direction:column'));
});

test('side column only when there is something to show', () => {
  assert.ok(!page().includes('<aside'));
  const html = renderPage({ sections: [sec()], updatedAt: NOW, side: { weather: null, air: { index: 21, label: 'gut', pm25: 3.3, no2: 11 }, rhine: null } });
  assert.match(html, /<aside class="side" aria-label="Köln heute">[\s\S]*Luftqualität[\s\S]*<\/aside>/);
});

test('colours for the new sources', () => {
  const html = page();
  for (const k of ['wdr', 'stadt', 'decoder', 'mac', 'fuji', 'diewelt', 'sz']) assert.ok(html.includes(`.src-${k}{--c:var(--${k})}`), k);
});

test('English titles: only a short label (1–2 words) becomes the kicker', () => {
  assert.equal(splitKicker('Just saw Avengers: Doomsday? Here’s how to read it', 'en').kicker, null);
  assert.equal(splitKicker('RUMOR: Fujifilm GFX180 Coming First Half 2027', 'en').kicker, 'RUMOR');
  assert.equal(splitKicker('Weihnachten im TV: Stadelmanns Lieblingsfilm', 'de').kicker, 'Weihnachten im TV');
});

const withMore = (more, articles = [art({ id: 'm', title: 'Haupt-Geschichte heute' })]) =>
  page([sec({ articles, more }), sec({ key: 'ksta', name: 'KStA', short: 'KStA', group: 'koeln', articles: [], more: [] })]);

test('further articles: below the main list under "Weitere Artikel", newest first, with an end note', () => {
  const html = withMore([
    art({ id: 'a', title: 'Frühmeldung Alpha', date: '2026-12-18T08:00:00Z' }),
    art({ id: 'b', title: 'Abendmeldung Beta', date: '2026-12-18T20:00:00Z' }),
  ]);
  const main = html.indexOf('Haupt-Geschichte'), head = html.indexOf('<h2 class="more-head">Weitere Artikel</h2>');
  assert.ok(main > 0 && head > main);
  assert.ok(html.indexOf('Abendmeldung Beta') > head);
  assert.ok(html.indexOf('Abendmeldung Beta') < html.indexOf('Frühmeldung Alpha'));
  assert.ok(html.includes('<ol class="feed feed-more">'));
  assert.ok(html.includes('class="end"'));
});

test('further articles: no section when there are none', () => {
  assert.ok(!withMore([]).includes('Weitere Artikel'));
});

test('further articles: the same story as a main entry is folded into it (second source label) instead', () => {
  const html = page([
    sec({ articles: [art({ id: 'm', title: 'Gaffel erhöht Kölschpreise deutlich' })], more: [] }),
    sec({ key: 'express', short: 'Express', group: 'koeln', articles: [], more: [art({ id: 'x', link: 'https://express.de/g', title: 'Kölschpreise: Gaffel erhöht' })] }),
  ]);
  assert.ok(!html.includes('Weitere Artikel'));
  assert.match(html, /<span class="src src-[a-z]+">[^<]+<\/span><span class="src src-express">Express<\/span>/);
});

test('further articles: the section hides when the active filter has nothing in it; main empty notice only on the main list', () => {
  const html = page();
  assert.ok(html.includes('body:has(#f-koeln:checked) .more:not(:has([data-g~="koeln"]))'));
  assert.ok(html.includes('body:has(#f-koeln:checked) .feed-main:not(:has([data-g~="koeln"]))::after'));
});

test('filter bar like a feed app: plain text tabs in one row, a line below, no grey box', () => {
  const html = page();
  assert.ok(html.includes('.filter{display:flex;gap:.25rem;'));
  assert.ok(!/\.filter\{[^}]*grid-template-columns:repeat\(4,1fr\)/.test(html), 'Rubriken in einer Reihe, nicht als Raster');
  assert.ok(html.includes('nav{position:sticky;top:0;z-index:2;margin:0 -1rem;padding:.4rem 1rem;'));
  assert.match(html, /nav\{[^}]*border-bottom:1px solid var\(--line\)/);
});

test('teasers are shown in full, never clamped', () => {
  const html = page();
  assert.ok(!html.includes('line-clamp'));
  assert.ok(html.includes('.teaser{margin:.55rem 0 0;color:var(--muted);font-size:.95rem;line-height:1.55}'));
});

test('browser bar colour matches the page background (light and dark)', () => {
  const html = page();
  assert.ok(html.includes('<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">'));
  assert.ok(html.includes('<meta name="theme-color" content="#14181E" media="(prefers-color-scheme: dark)">'));
});

test('no double line under the filter bar when a filter hides the first entry: lines go below each entry', () => {
  const html = page();
  assert.ok(html.includes('.feed li{border-bottom:1px solid var(--line)}'));
  assert.ok(!html.includes('li:first-child{border-top:0}'));
  assert.ok(!/\.feed li\{[^}]*border-top/.test(html));
});

test('desktop: more air – larger teaser with more line spacing, more space between entries', () => {
  const html = page();
  const desk = html.slice(html.indexOf('@media (min-width:760px)'));
  assert.ok(desk.includes('.teaser{font-size:1rem;line-height:1.6;margin-top:.6rem}'));
  assert.ok(desk.includes(':root{--card-pad:.9rem}\n.item{padding:1.35rem var(--card-pad) 1.4rem}'));
  assert.ok(desk.includes('.meta{margin-bottom:.55rem}'));
  assert.ok(desk.includes('h3{font-size:1.25rem;line-height:1.32}'));
  assert.ok(html.includes('.teaser{margin:.55rem 0 0;color:var(--muted);font-size:.95rem;line-height:1.55}'));
});

test('desktop: teaser sits next to the picture, directly under the headline (no gap below the title)', () => {
  const html = page();
  const desk = html.slice(html.indexOf('@media (min-width:760px)'));
  assert.ok(desk.includes('.item{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:1.1rem}'));
  assert.ok(desk.includes('.item .meta{grid-column:1/-1}'));
  assert.ok(desk.includes('.item .row{display:contents}'));
  assert.ok(desk.includes('.item .pic{grid-column:2;grid-row:2/span 2}'));
  assert.ok(desk.includes('.item .teaser{grid-column:1}'));
});

test('hover highlights the whole entry between the dividers', () => {
  const html = page();
  // nur mit echter Maus: am Handy blieb der Effekt beim Scrollen hängen (Cedrik, 20.12.2026)
  // auch über der Zeile „Merken“ unten in der Kachel (Cedrik, 20.12.2026)
  assert.ok(html.includes('@media (hover:hover){.feed li:hover{background:var(--hover)}}'));
  assert.ok(!html.includes('.item:active'));
  assert.ok(html.includes('-webkit-tap-highlight-color:transparent'));
  assert.ok(!html.includes('.item:active,.item:hover{background'));
  assert.ok(!html.includes('.item,.also{border-radius:10px}'));
});

test('read articles fade clearly: title, kicker, teaser, source, author and time in a light "read" colour', () => {
  const html = page();
  assert.match(html, /:root\{[^}]*--read:#8D97A4/);
  assert.match(html, /prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)\{[^}]*--read:#6A7482/);
  assert.ok(html.includes('.item:visited h3,.item:visited .kicker,.item:visited .teaser,.item:visited .src,.item:visited .by,.item:visited time{color:var(--read)}'));
  assert.ok(!html.includes('.also'));
});

test('desktop: slightly bigger pictures for the wider column', () => {
  const desk = page().slice(page().indexOf('@media (min-width:760px)'));
  assert.ok(desk.includes('.item img{width:120px;height:90px}'));
});

test('phone: more air – more space between entries, under the source line and around the teaser', () => {
  const html = page();
  const phone = html.slice(0, html.indexOf('@media (min-width:760px)'));
  assert.ok(phone.includes(':root{--card-pad:1rem;'));
  assert.ok(phone.includes('.item{display:block;padding:1.15rem var(--card-pad) 1.25rem;color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent}'));
  assert.ok(phone.includes('.meta{display:flex;align-items:baseline;gap:.55rem;margin:0 0 .5rem;'));
  assert.ok(phone.includes('h3{font:600 1.1rem/1.32 var(--serif);'));
  assert.ok(phone.includes('.teaser{margin:.55rem 0 0;color:var(--muted);font-size:.95rem;line-height:1.55}'));
});

test('pictures sit in a frame with a veil that is invisible until the article was read', () => {
  const html = one({ image: 'https://i.de/x.jpg' });
  assert.match(html, /<span class="pic"><img src="https:\/\/i\.de\/x\.jpg"[^>]*><span class="veil"><\/span><\/span>/);
});

test('read articles: picture fades (veil turns light; dark mode: turns dark), using only colour changes browsers allow', () => {
  const html = page();
  assert.ok(html.includes('.veil{position:absolute;inset:0;background-color:rgb(0 0 0/.55);mix-blend-mode:screen;pointer-events:none}'));
  assert.ok(html.includes('.item:visited .veil{background-color:rgb(255 255 255/.55)}'));
  for (const sel of [':root:not([data-theme=light])', ':root[data-theme=dark]']) {
    assert.ok(html.includes(`${sel} .veil{background-color:rgb(255 255 255/.55);mix-blend-mode:multiply}`), sel);
    assert.ok(html.includes(`${sel} .item:visited .veil{background-color:rgb(20 24 30/.55)}`), sel);
  }
});

test('paid label: small grey pill, lock centred next to the text, fades when read', () => {
  const html = page();
  assert.ok(html.includes('.paid{display:inline-flex;align-items:center;gap:.25rem;flex:none;padding:.1rem .45rem;border-radius:999px;background:color-mix(in srgb,var(--ink) 7%,transparent);color:var(--ink);font-weight:600}'));
  assert.ok(html.includes('.lock{display:block;width:.7rem;height:.7rem}'));
  assert.ok(html.includes('.item:visited .paid'));
  assert.ok(!html.includes('.plus{'));
});

test('tab icon (favicon) in two sizes next to the home screen icon', () => {
  const html = page();
  assert.ok(html.includes('<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">'));
  assert.ok(html.includes('<link rel="icon" type="image/png" sizes="48x48" href="favicon-48.png">'));
});

test('end of list says the page refreshes every hour', () => {
  const html = page();
  assert.ok(html.includes('<p class="end">Das war alles. Die Seite holt jede Stunde neue Artikel.</p>'));
  assert.ok(!html.includes('Morgen früh'));
});

test('desktop header: date on the left, source dots and count on the right, bottom-aligned (two lines high)', () => {
  const html = page();
  const desk = html.slice(html.indexOf('@media (min-width:760px)'));
  assert.ok(desk.includes('header{display:grid;grid-template-columns:1fr auto;column-gap:2rem}'));
  assert.ok(desk.includes('.bar{grid-column:1/-1}'));
  assert.ok(desk.includes('.updated{grid-column:2;grid-row:3/span 2;align-self:end;align-items:flex-end;margin:0 0 .3rem;text-align:right}'));
  // Suchfeld bekommt eine eigene Zeile, damit „Stand … Uhr“ nicht hineinrutscht
  assert.ok(desk.includes('.search{grid-column:1/-1;grid-row:2}'));
  assert.ok(desk.includes('.weekday{grid-row:3}'));
  assert.ok(desk.includes('.day{grid-column:1;grid-row:4}'));
  assert.ok(desk.includes('.fresh{grid-column:1;grid-row:5}'));
  assert.ok(desk.includes('.stale{grid-column:2;grid-row:5;justify-self:end}'));
});

const two = () => page([sec({ key: 'zeit', short: 'Zeit' }), sec({ key: 'ksta', name: 'Kölner Stadt-Anzeiger', short: 'KStA', group: 'koeln', articles: [art({ id: '2', link: 'https://x.de/b' })] }),
  sec({ key: 'nyt', name: 'New York Times', short: 'NYT', error: true, articles: [] })]);
const wideCss = (html) => html.slice(html.indexOf('@media (min-width:1180px)'));

test('left column: headings "Rubriken" and "Quellen", one filter per live source, A to Z with its colour', () => {
  const html = two();
  assert.match(html, /<nav>\n<h2 class="nav-h" aria-hidden="true">Rubriken<\/h2>\n<div class="cats">\n<fieldset class="filter"><legend class="sr">Rubriken<\/legend>/);
  assert.match(html, /<h2 class="nav-h" aria-hidden="true">Quellen<\/h2>\n<fieldset class="filter by-src"><legend class="sr">Quellen<\/legend>/);
  const k = html.indexOf('id="f-s-ksta"'), z = html.indexOf('id="f-s-zeit"');
  assert.ok(k > 0 && z > k, 'KStA vor Zeit');
  assert.ok(html.includes('<input type="radio" name="f" id="f-s-zeit"><label for="f-s-zeit"><span class="sw src-zeit"></span>Zeit</label>'));
  assert.ok(!html.includes('f-s-nyt'), 'ausgefallene Quelle ohne Filter');
  assert.ok(html.includes('body:has(#f-s-zeit:checked) .feed li:not(:has(.src-zeit)),body:has(#f-s-zeit:checked) .more:not(:has(.src-zeit)){display:none}'));
});

test('source filter and headings only in the wide layout; header dots give way to it there', () => {
  const html = two();
  assert.ok(html.includes('.nav-h,.by-src{display:none}'));
  const wide = wideCss(html);
  assert.ok(wide.includes('.nav-h{display:block;'));
  assert.ok(wide.includes('.by-src{display:flex}'));
  assert.ok(wide.includes('.dots{display:none}'));
  assert.ok(wide.includes('nav{grid-column:1;justify-self:start;width:10rem;grid-row:2;align-self:start;position:sticky;top:1.5rem;max-height:calc(100vh - 3rem);overflow-y:auto;scrollbar-width:thin;'));
});

test('weather chip in the header bar next to the buttons, hidden where the side column shows the weather', () => {
  const w = { now: { temp: 7, text: 'Leichter Regen', icon: 'rain' }, days: [{ label: 'Heute', text: 'Regen', min: 5, max: 8, rain: 90 }], sun: { rise: '08:31', set: '16:27' } };
  const html = renderPage({ sections: [sec()], updatedAt: NOW, side: { weather: w, air: null, rhine: null } });
  assert.match(html, /<div class="tools"><span class="wxchip" role="img" aria-label="Köln: Leichter Regen, 7°">.*?7°<\/span><button class="tool find"/);
  assert.ok(wideCss(html).includes('.wxchip{display:none}'));
  assert.ok(!page().includes('class="wxchip"'));
});

test('source list: newspapers first, the rest behind "Mehr anzeigen", open while one of them is chosen', () => {
  const html = page([sec({ key: 'zeit', short: 'Zeit', paper: true }), sec({ key: 'ksta', name: 'Kölner Stadt-Anzeiger', short: 'KStA', group: 'koeln', paper: true, articles: [art({ id: '2', link: 'https://x.de/b' })] }),
    sec({ key: 'mac', name: '9to5Mac', short: '9to5Mac', group: 'technik', paper: false, articles: [art({ id: '3', link: 'https://x.de/c' })] }),
    sec({ key: 'wdr', name: 'WDR Rheinland', short: 'WDR', group: 'koeln', paper: false, articles: [art({ id: '4', link: 'https://x.de/d' })] })]);
  const list = html.slice(html.indexOf('<fieldset class="filter by-src">'), html.indexOf('</nav>'));
  assert.ok(list.indexOf('f-s-ksta') < list.indexOf('f-s-zeit'), 'Zeitungen A–Z');
  assert.ok(list.indexOf('f-s-zeit') < list.indexOf('<div class="extra">'), 'Zeitungen vor dem Rest');
  assert.ok(list.indexOf('<div class="extra">') < list.indexOf('f-s-mac') && list.indexOf('f-s-mac') < list.indexOf('f-s-wdr'), 'Rest A–Z hinter dem Knopf');
  assert.ok(list.includes('<input type="checkbox" id="more-src" class="toggle">\n<div class="extra">'));
  assert.ok(list.includes('</div>\n<label for="more-src" class="more-src"><span class="m">Mehr anzeigen</span><span class="l">Weniger anzeigen</span></label>'));
  assert.ok(html.includes('.extra{display:none;flex-direction:column;gap:.15rem}'));
  assert.ok(html.includes('#more-src:checked~.extra,.extra:has(input:checked){display:flex}'));
  assert.ok(html.includes('#more-src:checked~.more-src .m,.more-src .l{display:none}'));
  assert.ok(html.includes('.by-src .extra:has(input:checked)+.more-src{display:none}'), 'kein Zuklappen, solange dort eine Quelle gewählt ist');
});

test('source list without hidden sources has no "Mehr anzeigen"', () => {
  assert.ok(!page([sec({ paper: true })]).includes('id="more-src"'));
});
