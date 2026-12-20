// Cedrik, 20.12.2026: „Das Wetter fehlt nur auf einmal. Kannst du das vielleicht auch mit ein paar netten Icons bauen, statt Text?“
// Ursache: Open-Meteo antwortete GitHubs Servern mit HTTP 429 (zu viele Anfragen von geteilten Adressen).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWeather, renderSide, loadSide, weatherChip } from '../src/side.js';
import { renderPage } from '../src/render.js';

const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'));
const W = () => parseWeather(fx('wetter.json'));

test('every forecast day gets an icon kind (daytime symbols)', () => {
  const w = W();
  assert.equal(w.days[0].icon, 'rain');
  assert.equal(w.days[1].icon, 'cloud');
});

test('weather box shows icons instead of words; the words stay for screen readers', () => {
  const html = renderSide({ weather: W() });
  assert.ok(!html.includes('<span class="cond">'), 'no condition text next to the temperature');
  assert.match(html, /<p class="now"><svg class="wxi big"[^>]*role="img" aria-label="Nieselregen">/);
  assert.ok(html.includes('<span class="temp">8°</span>'));
  // Tageszeilen: Name, Symbol, Regenrisiko mit Tropfen, tief/hoch
  assert.match(html, /<tr><th>Heute<\/th><td class="i"><svg class="wxi"[^>]*aria-label="Starker Nieselregen">.*?<\/svg><\/td><td class="r"><svg class="wxi drop"[^>]*aria-hidden="true">.*?<\/svg>100 %<\/td><td class="t"><span class="lo">8°<\/span> 9°<\/td><\/tr>/);
  // „Starker Nieselregen“ steht nur noch als Beschriftung für Vorleseprogramme
  assert.equal(html.split('Starker Nieselregen').length - 1, 1);
  assert.ok(!html.includes('>Starker Nieselregen<'));
  // Sonne als zwei kleine Symbole
  assert.match(html, /aria-label="Sonnenaufgang">.*?<\/svg>08:31/);
  assert.match(html, /aria-label="Sonnenuntergang">.*?<\/svg>16:27/);
  assert.ok(!html.includes('Sonne 08:31 bis'));
  assert.ok(!html.includes('title='));
});

test('icons are two-coloured: cloud grey, drops blue, sun warm', () => {
  const html = renderSide({ weather: W() });
  assert.ok(html.includes('<g class="w-cloud">'));
  assert.ok(html.includes('<g class="w-drop">'));
  // eigene Namen: .i-sun/.i-moon gehören dem Knopf für hell/dunkel und werden dort ausgeblendet
  assert.ok(!html.includes('class="i-'));
  const page = renderPage({ sections: [], updatedAt: new Date('2026-12-20T15:00:00Z'), side: { weather: W() } });
  for (const part of ['sun', 'moon', 'cloud', 'drop', 'snow', 'bolt']) {
    assert.ok(page.includes(`.wxi .w-${part}{color:var(--wx-${part})}`), part);
    // je eine Farbe für hell und eine für dunkel
    assert.equal(new Set(page.match(new RegExp(`--wx-${part}:#[0-9A-F]{6}`, 'g'))).size, 2, `${part} in light and dark`);
  }
});

test('phone header chip uses the same coloured icon', () => {
  assert.match(weatherChip(W()), /^<span class="wxchip" role="img" aria-label="Köln: Nieselregen, 8°"><svg class="wxi"[^>]*aria-hidden="true"><g class="w-cloud">/);
});

const now = new Date('2026-12-20T15:30:00Z');

test('loadSide: tries a failing service a second time', async () => {
  let calls = 0;
  const side = await loadSide(async (url) => {
    if (url.startsWith('https://api.open-meteo.com')) {
      calls += 1;
      if (calls === 1) throw new Error('HTTP 429');
      return JSON.stringify(fx('wetter.json'));
    }
    throw new Error('weg');
  }, { retryDelay: 0, now });
  assert.equal(calls, 2);
  assert.equal(side.weather.now.temp, 8);
  assert.equal(side.at.weather, now.toISOString());
});

test('loadSide: keeps the last weather for a few hours when the service stays down', async () => {
  const fail = async () => { throw new Error('HTTP 429'); };
  const old = W();
  const previous = { weather: old, at: { weather: '2026-12-20T12:00:00Z' } };
  const side = await loadSide(fail, { retryDelay: 0, now, previous });
  assert.deepEqual(side.weather, old);
  assert.equal(side.at.weather, '2026-12-20T12:00:00Z', 'keeps the time it was really fetched');
  const tooOld = await loadSide(fail, { retryDelay: 0, now, previous: { weather: old, at: { weather: '2026-12-20T10:00:00Z' } } });
  assert.equal(tooOld.weather, null);
  const noTime = await loadSide(fail, { retryDelay: 0, now, previous: { weather: old } });
  assert.equal(noTime.weather, null);
});

// Cedrik, 20.12.2026 (Screenshot vom Handy): „Nur die Abstände sind etwas komisch und die Zeilen sehr schmal.“
test('day rows are taller and the four columns share the width evenly', () => {
  const page = renderPage({ sections: [], updatedAt: new Date('2026-12-20T15:00:00Z'), side: { weather: W() } });
  assert.ok(page.includes('.days{width:100%;table-layout:fixed;'), 'fixed columns, no gap in the middle');
  assert.ok(page.includes('.days th,.days td{padding:.7rem 0;'), 'taller rows');
  assert.ok(page.includes('.days th{width:26%;'));
  assert.ok(page.includes('.days .i{width:18%;text-align:center}'));
  assert.ok(page.includes('.days .r{width:26%;'));
  assert.ok(page.includes('.days .wxi:not(.drop){width:1.6rem;height:1.6rem}'));
});
