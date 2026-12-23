// Cedrik, 20.12.2026, auf meine Vorschläge (Stand farbig bei alter Seite, Unwetterwarnungen, Suche):
// „Gerne alles umsetzen. Und die Benachrichtigungszahl bei "Gemerkt" weg, da es aussieht sieht als hätte man etwas ungelesenes“
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage } from '../src/render.js';
import { liveScript, staleNote, matchesQuery } from '../src/live.js';
import { parseAlerts, renderSide, weatherChip, loadSide, ALERTS_URL } from '../src/side.js';
import { swipeScript } from '../src/swipe.js';

const built = new Date('2026-12-20T12:00:00Z');
const page = (side = null) => renderPage({ sections: [], updatedAt: built, side });

// 1. Gemerkt ohne Zahl
test('Gemerkt has no count badge anywhere', () => {
  const html = page();
  assert.ok(!html.includes('<span class="n">'));
  assert.ok(!html.includes('.tab .n{'));
  assert.ok(!liveScript().includes(".n'"));
});

// 2. Alter Stand
test('staleNote: nothing for the first two hours, then hours, then days', () => {
  const h = 3600 * 1000, t = built.getTime();
  assert.equal(staleNote(t, t + 119 * 60 * 1000), null);
  assert.equal(staleNote(t, t + 2 * h), 'Seit 2 Std. nicht aktualisiert');
  assert.equal(staleNote(t, t + 5.9 * h), 'Seit 5 Std. nicht aktualisiert');
  assert.equal(staleNote(t, t + 47 * h), 'Seit 47 Std. nicht aktualisiert');
  assert.equal(staleNote(t, t + 72 * h), 'Seit 3 Tagen nicht aktualisiert');
  assert.equal(staleNote(NaN, t), null);
});

test('the page carries its build time and shows a coloured note when it is old', () => {
  const html = page();
  assert.ok(html.includes(`<p class="stale" data-built="${built.toISOString()}" hidden></p>`));
  assert.ok(liveScript().includes('staleNote('));
  assert.match(html, /\.stale\{[^}]*color:var\(--warn-fg\)/);
});

// 3. Unwetterwarnungen
const bright = {
  alerts: [
    { severity: 'minor', event_de: 'GLÄTTE', headline_de: 'Amtliche WARNUNG vor GLÄTTE', description_de: 'Es besteht vereinzelt Glättegefahr.', onset: '2026-12-20T19:00:00+00:00', expires: '2026-12-21T09:00:00+00:00' },
    { severity: 'severe', event_de: 'ORKANARTIGE BÖEN', headline_de: 'Amtliche UNWETTERWARNUNG vor ORKANARTIGEN BÖEN', description_de: 'Es treten orkanartige Böen auf.', onset: '2026-12-20T10:00:00+00:00', expires: '2026-12-20T18:00:00+00:00' },
    { severity: 'moderate', event_de: 'STURMBÖEN', headline_de: 'Amtliche WARNUNG vor STURMBÖEN', description_de: 'Alt.', onset: '2026-12-19T10:00:00+00:00', expires: '2026-12-20T08:00:00+00:00' },
  ],
  location: { name: 'Köln-Innenstadt' },
};

test('ALERTS_URL asks Bright Sky (DWD open data) for Köln by coordinates', () => {
  assert.equal(ALERTS_URL, 'https://api.brightsky.dev/alerts?lat=50.94&lon=6.96');
});

test('parseAlerts: plain fields, worst first', () => {
  const a = parseAlerts(bright);
  assert.equal(a.length, 3);
  assert.deepEqual(a[0], { severity: 'severe', event: 'ORKANARTIGE BÖEN', headline: 'Amtliche UNWETTERWARNUNG vor ORKANARTIGEN BÖEN', text: 'Es treten orkanartige Böen auf.', onset: '2026-12-20T10:00:00+00:00', expires: '2026-12-20T18:00:00+00:00' });
  assert.equal(a[1].severity, 'moderate');
  assert.equal(a[2].severity, 'minor');
  assert.deepEqual(parseAlerts({ alerts: [] }), []);
});

test('renderSide: current warnings above the weather, expired ones dropped, none = no box', () => {
  const html = renderSide({ alerts: parseAlerts(bright) }, built);
  assert.match(html, /<h2>Köln heute<\/h2>\n<div class="warns">/);
  assert.match(html, /<div class="warn sev-severe" role="note" data-end="2026-12-20T18:00:00\+00:00"><p class="warn-h">/);
  assert.ok(html.includes('Orkanartige Böen'), 'event in normal case, not shouting');
  assert.ok(html.includes('bis heute 19:00 Uhr'));
  assert.ok(html.includes('Es treten orkanartige Böen auf.'));
  assert.ok(html.includes('sev-minor'));
  assert.ok(html.includes('ab heute 20:00 Uhr bis morgen 10:00 Uhr'), 'future warning names its start');
  assert.ok(!html.includes('Sturmböen'), 'expired');
  assert.ok(html.includes('Warnungen: Deutscher Wetterdienst über Bright Sky'));
  assert.equal(renderSide({ alerts: [] }, built), '');
  assert.ok(!renderSide({ alerts: [], air: { index: 21, label: 'gut', pm25: 3.3, no2: 11 } }, built).includes('class="warns"'));
});

test('warning colours follow the DWD levels in light and dark', () => {
  const html = page({ alerts: parseAlerts(bright) });
  for (const s of ['minor', 'moderate', 'severe', 'extreme']) assert.ok(html.includes(`.sev-${s}{--sev:var(--sev-${s})}`), s);
  assert.equal(new Set(html.match(/--sev-severe:#[0-9A-F]{6}/g)).size, 2);
});

test('phone header chip shows a small warning triangle when a warning is current', () => {
  const w = { now: { temp: 8, text: 'Regen', icon: 'rain' }, days: [], sun: {} };
  const chip = weatherChip(w, parseAlerts(bright), built);
  assert.match(chip, /aria-label="Köln: Regen, 8°, Unwetterwarnung"/);
  assert.ok(chip.includes('<svg class="warn-i sev-severe"'));
  assert.ok(!chip.includes('w-cloud'), 'Dreieck statt Wettersymbol, damit die Kopfzeile am Handy nicht umbricht');
  assert.ok(!weatherChip(w, [], built).includes('warn-i'));
  assert.ok(!weatherChip(w, undefined, built).includes('warn-i'));
});

test('loadSide fetches the warnings too', async () => {
  const side = await loadSide(async (url) => {
    if (url === ALERTS_URL) return JSON.stringify(bright);
    throw new Error('weg');
  }, { retryDelay: 0 });
  assert.equal(side.alerts.length, 3);
});

// 4. Suche
test('matchesQuery: every word must appear, case and accents ignored', () => {
  assert.equal(matchesQuery('Kölner Stadt-Anzeiger: Bahn streikt in Köln', 'bahn köln'), true);
  assert.equal(matchesQuery('Kölner Stadt-Anzeiger: Bahn streikt in Köln', 'BAHN koln'), true);
  assert.equal(matchesQuery('Apple stellt neues iPhone vor', 'apple bahn'), false);
  assert.equal(matchesQuery('Apple', '  '), true);
});

test('search: a magnifier in the header opens a search field; results ignore tabs', () => {
  const html = page();
  assert.ok(html.includes('<button class="tool find" type="button" aria-label="Suchen" aria-expanded="false" title="Suchen">'));
  assert.ok(html.includes('<div class="search" hidden><div class="sfield"><input type="search" id="q" placeholder="In allen Artikeln suchen" aria-label="In allen Artikeln suchen" autocomplete="off" enterkeyhint="search">'));
  assert.ok(html.includes('</div><p class="hits" aria-live="polite"></p></div>'));
  assert.ok(html.includes('body.searching .feed-main>li:not(.hit),body.searching .feed-more>li:not(.hit){display:none!important}'));
  assert.ok(html.includes('body.searching .feed-main>li.hit,body.searching .feed-more>li.hit{display:list-item!important}'));
  assert.ok(html.includes('body.searching .top,body.searching .more-head,body.searching .more-sub,body.searching .saved,body.searching .notice{display:none!important}'));
  const js = liveScript();
  assert.ok(js.includes('matchesQuery('));
  // Cedrik, 20.12.2026: „Ein X um die Suche zu leeren wäre noch gut“
  assert.match(html, /<div class="sfield"><input type="search" id="q"[^>]*><button class="search-x" type="button" aria-label="Suche leeren" hidden><svg/);
  assert.ok(html.includes(".brand{display:flex;align-items:center;gap:.6rem;margin:0;white-space:nowrap;"));
  assert.ok(html.includes("@media (max-width:430px){.bar{gap:.5rem}.tools{gap:.3rem}.tool{width:2.5rem;height:2.5rem}.wxchip{margin-right:.15rem}}"));
  assert.ok(html.includes('.search input::-webkit-search-cancel-button{display:none}'), 'nur ein X');
  assert.ok(js.includes('x.hidden = !q.value'));
  assert.ok(js.includes("' Treffer'"));
  assert.ok(js.includes("'Nichts gefunden'"));
  // nichts wird verschickt: die Suche läuft nur im Browser
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(js));
});

test('swiping does nothing while searching', () => {
  assert.ok(swipeScript(['alle']).includes("document.body.classList.contains('searching')"));
});

// Cedrik, 21.12.2026: „Kannst du noch ein Fallback Bild einrichten, falls eines nicht lädt? So eine Platzhalter-Grafik?“
test('a picture that fails to load gives way to a quiet placeholder of the same size', async () => {
  const { renderPage } = await import('../src/render.js');
  const html = renderPage({
    sections: [{ key: 'ksta', name: 'Kölner Stadt-Anzeiger', short: 'KStA', group: 'koeln', paper: true, error: false,
      articles: [{ title: 'Test', link: 'https://www.ksta.de/a', image: 'https://img.example/x.jpg', date: '2026-12-21T06:00:00Z' }] }],
    updatedAt: new Date('2026-12-21T07:00:00Z'), side: null,
  });
  assert.match(html, /<img src="https:\/\/img\.example\/x\.jpg" alt="" loading="lazy" decoding="async" width="76" height="76" onerror="this\.parentNode\.classList\.add\('nopic'\)">/);
  assert.ok(html.includes('.pic.nopic img{visibility:hidden}'), 'kein Symbol für kaputtes Bild');
  assert.ok(html.includes('.pic.nopic::before{content:"";position:absolute;inset:0;margin:auto;'), 'Bild-Symbol in der Mitte');
  assert.ok(html.includes('.pic.nopic{background:var(--line)}'));
});

// Cedrik, 21.12.2026: „App frisch laden.“ – löscht den gespeicherten Stand und lädt am Zwischenspeicher vorbei; GitHub wird nicht angestoßen.
// Cedrik, 22.12.2026: „App frisch laden ist hier oben ein bisschen Prominent, oder? Brauchen wir den refresh Button oben dann eigentlich überhaupt noch?“
// Darum kein eigener Kasten mehr: der Kreispfeil oben lädt selbst frisch.
test('the round reload button at the top reloads the app fresh, past every cache, keeping saved and seen articles', async () => {
  const { renderPage } = await import('../src/render.js');
  const html = renderPage({ sections: [], updatedAt: new Date('2026-12-21T07:00:00Z'), side: null });
  assert.ok(!html.includes('fresh-box'), 'kein eigener Kasten mehr');
  assert.match(html, /<a class="tool reload hard-reload" href="\.\/" aria-label="App frisch laden" title="App frisch laden">/);
  assert.ok(html.includes('e.preventDefault()'));
  assert.ok(html.includes("caches.keys()"), 'gespeicherten Stand löschen');
  assert.ok(html.includes("r.unregister()"), 'Offline-Helfer abmelden');
  // Bücherregal und Turm-Training liegen unter derselben Adresse; deren Speicher bleibt (22.12.2026)
  assert.ok(html.includes("k.indexOf('news-hub') === 0"), 'nur den eigenen Speicher');
  assert.ok(!html.includes('getRegistrations'), 'nur den eigenen Offline-Helfer');
  assert.ok(html.includes("location.replace(location.pathname + '?frisch=' + Date.now())"), 'am Zwischenspeicher vorbei');
  assert.ok(html.includes("history.replaceState(null, '', location.pathname)"), 'Adresse danach wieder sauber');
  assert.ok(!/localStorage\.clear/.test(html));
});

// Cedrik, 22.12.2026: „Auf Mobile kommt der Blur oben zu früh und verwischt den Headbereich, obwohl man ganz oben ist.
// Das hatten wir bei der Trainings-App auch schon“ – dort half: Inhalt 16 px tiefer. Seit iOS 27.3 endet die Unschärfe
// mit der Statusleiste, der Zusatz ist auf seinen Wunsch wieder weg (23.12.2026).
test('on phones the header starts right below the status bar', async () => {
  const { renderPage } = await import('../src/render.js');
  const html = renderPage({ sections: [], updatedAt: new Date('2026-12-22T08:00:00Z'), side: null });
  assert.ok(html.includes('@media (max-width:759px){header{padding-top:calc(.9rem + env(safe-area-inset-top))}}'));
});
