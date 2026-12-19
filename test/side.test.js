import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWeather, parseAir, parseRhine, renderSide, loadSide, weatherChip, WEATHER_URL } from '../src/side.js';

const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'));

test('parseWeather: now, today and the next two days in plain words', () => {
  const w = parseWeather(fx('wetter.json'));
  assert.deepEqual(w.now, { temp: 8, text: 'Nieselregen', icon: 'rain' });
  assert.deepEqual(w.days[0], { label: 'Heute', text: 'Starker Nieselregen', min: 8, max: 9, rain: 100 });
  assert.deepEqual(w.days[1], { label: 'So', text: 'Bedeckt', min: 7, max: 10, rain: 22 });
  assert.equal(w.days[2].label, 'Mo');
  assert.deepEqual(w.sun, { rise: '08:31', set: '16:27' });
});

test('parseAir: European index with a German word', () => {
  assert.deepEqual(parseAir(fx('luft.json')), { index: 21, label: 'gut', pm25: 3.3, no2: 11 });
  assert.equal(parseAir({ current: { european_aqi: 12, pm2_5: 1, nitrogen_dioxide: 2 } }).label, 'sehr gut');
  assert.equal(parseAir({ current: { european_aqi: 55, pm2_5: 1, nitrogen_dioxide: 2 } }).label, 'mäßig');
  assert.equal(parseAir({ current: { european_aqi: 75, pm2_5: 1, nitrogen_dioxide: 2 } }).label, 'schlecht');
});

test('parseRhine: level in cm, state and change since yesterday', () => {
  assert.deepEqual(parseRhine(fx('pegel.json'), fx('pegel-verlauf.json')), { cm: 264, state: 'normal', diff: -15 });
});

test('renderSide: one calm block, weather with a three-day table, then air and Rhine as two rows', () => {
  const html = renderSide({
    weather: parseWeather(fx('wetter.json')), air: parseAir(fx('luft.json')), rhine: parseRhine(fx('pegel.json'), fx('pegel-verlauf.json')),
  });
  assert.match(html, /^<aside class="side" aria-label="Köln heute">\n<h2>Köln heute<\/h2>/);
  assert.ok(html.includes('<span class="temp">8°</span>'));
  assert.ok(html.includes('<span class="cond">Nieselregen</span>'));
  assert.ok(html.includes('Regen heute 100 %'));
  // drei Tage als Tabelle: Name, Wetter, tief/hoch
  assert.equal((html.match(/<tr>/g) || []).length, 3);
  assert.ok(html.includes('<tr><th>Heute</th><td>Starker Nieselregen</td><td class="t"><span class="lo">8°</span> 9°</td></tr>'));
  assert.ok(html.includes('Sonne 08:31 bis 16:27'));
  // Luft und Rhein als zwei gleich gebaute Zeilen, Details sichtbar darunter (Cedrik mochte sie)
  assert.ok(html.includes('<dt>Luftqualität</dt><dd><span class="aqi aqi-2">gut</span></dd><dd class="fine">Index 21, Feinstaub 3,3 µg/m³, Stickstoffdioxid 11 µg/m³</dd>'));
  assert.ok(html.includes('<dt>Rhein</dt><dd><b>2,64 m</b></dd><dd class="fine">15 cm weniger als gestern</dd>'));
  assert.ok(!html.includes('title='));
  assert.ok(!html.includes('Wasserstand normal'), 'normal ist keine Nachricht');
  assert.ok(html.includes('Open-Meteo'));
  assert.ok(html.includes('PEGELONLINE'));
});

test('renderSide: an unusual Rhine level is named', () => {
  const html = renderSide({ weather: null, air: null, rhine: { cm: 720, state: 'hoch', diff: 40 } });
  assert.ok(html.includes('Wasserstand hoch, 40 cm mehr als gestern'));
  const low = renderSide({ weather: null, air: null, rhine: { cm: 80, state: 'niedrig', diff: 0 } });
  assert.ok(low.includes('Wasserstand niedrig, wie gestern'));
});

test('renderSide: nothing at all without data', () => {
  assert.equal(renderSide({ weather: null, air: null, rhine: null }), '');
  assert.equal(renderSide(undefined), '');
});

test('loadSide: a failing service only drops its own box', async () => {
  const side = await loadSide(async (url) => {
    if (url.includes('air-quality')) return JSON.stringify(fx('luft.json'));
    throw new Error('weg');
  });
  assert.equal(side.weather, null);
  assert.equal(side.rhine, null);
  assert.equal(side.air.index, 21);
});

test('parseWeather: icon kind from the WMO code, moon at night', () => {
  const at = (weather_code, is_day) => { const j = fx('wetter.json'); j.current = { ...j.current, weather_code, is_day }; return parseWeather(j).now.icon; };
  assert.equal(at(0, 1), 'sun');
  assert.equal(at(1, 0), 'moon');
  assert.equal(at(2, 1), 'sun-cloud');
  assert.equal(at(2, 0), 'moon-cloud');
  assert.equal(at(3, 1), 'cloud');
  assert.equal(at(45, 1), 'fog');
  assert.equal(at(81, 1), 'rain');
  assert.equal(at(73, 0), 'snow');
  assert.equal(at(95, 1), 'storm');
  assert.ok(WEATHER_URL.includes('current=temperature_2m,weather_code,is_day'));
});

test('weatherChip: small icon and temperature for the phone header, nothing without data', () => {
  const html = weatherChip(parseWeather(fx('wetter.json')));
  assert.match(html, /^<span class="wxchip" role="img" aria-label="Köln: Nieselregen, 8°"><svg [^>]*aria-hidden="true">.*<\/svg>8°<\/span>$/);
  assert.equal(weatherChip(null), '');
  assert.equal(weatherChip(undefined), '');
});
