import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url));

test('favicon files are PNGs of the stated size', () => {
  for (const n of [32, 48]) {
    const png = file(`static/favicon-${n}.png`);
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), n);
    assert.equal(png.readUInt32BE(20), n);
  }
});

test('page is rebuilt every hour (minute 7, not on the full hour)', () => {
  const yml = file('.github/workflows/daily.yml').toString();
  assert.match(yml, /cron: '7 \* \* \* \*'/);
  assert.ok(!yml.includes("'2 5 * * *'"));
});

// Cedrik, 20.12.2026: „Ja, mach den zweiten Zeitplan“ – GitHub lässt Stundenläufe oft aus, der zweite springt ein.
test('a second hourly schedule at minute 37 backs up the first', () => {
  const yml = file('.github/workflows/daily.yml').toString();
  assert.match(yml, /cron: '37 \* \* \* \*'/);
});

// Cedrik, 21.12.2026: „Die Icons von deinen anderen Programmen sehen irgendwie besser aus in dem transparenten Modus
// als das vom News Hub.“ Helles N auf dunklem Grund wirkt dort wie die anderen Icons; neuer Dateiname, damit das iPhone neu lädt.
test('home screen icon is a light N on a dark ground', () => {
  const png = file('static/apple-touch-icon-dunkel.png');
  assert.equal(png.readUInt32BE(16), 180);
});
