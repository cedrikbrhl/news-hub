import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWeather, parseAir, parseRhine, renderSide, loadSide } from '../src/side.js';

const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'));

test('parseWeather: now, today and the next two days in plain words', () => {
  const w = parseWeather(fx('wetter.json'));
  assert.deepEqual(w.now, { temp: 8, text: 'Nieselregen' });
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

test('renderSide: weather, air and Rhine boxes with sources named', () => {
  const html = renderSide({
    weather: parseWeather(fx('wetter.json')), air: parseAir(fx('luft.json')), rhine: parseRhine(fx('pegel.json'), fx('pegel-verlauf.json')),
  });
  assert.match(html, /^<aside class="side" aria-label="Köln heute">/);
  assert.ok(html.includes('<h2>Wetter in Köln</h2>'));
  assert.ok(html.includes('<span class="temp">8°</span>'));
  assert.ok(html.includes('Nieselregen'));
  assert.ok(html.includes('Sonne 08:31 bis 16:27 Uhr'));
  assert.ok(html.includes('<h2>Luftqualität</h2>'));
  assert.ok(html.includes('class="aqi aqi-2">gut</span>'));
  assert.ok(html.includes('<h2>Rhein in Köln</h2>'));
  assert.ok(html.includes('2,64 m'));
  assert.ok(html.includes('15 cm weniger als gestern'));
  assert.ok(html.includes('Open-Meteo'));
  assert.ok(html.includes('PEGELONLINE'));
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
