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

// Cedrik, 22.12.2026: „Können wir den Feed nicht irgendwie laufend aktuell halten?“ GitHubs Zeitplan ließ die Nacht
// über alle Läufe aus. Darum stößt jeder Lauf nach knapp einer Stunde selbst den nächsten an; die Zeitpläne bleiben Reserve.
test('every run starts the next one about an hour later, even after a failed build', () => {
  const yml = file('.github/workflows/daily.yml').toString();
  const next = yml.slice(yml.indexOf('\n  next:'));
  assert.ok(yml.includes('\n  next:'), 'eigener Schritt für den nächsten Lauf');
  assert.match(next, /if: \$\{\{ !cancelled\(\) \}\}/);
  assert.match(next, /actions: write/);
  assert.match(next, /sleep 3240/);
  assert.match(next, /gh workflow run daily\.yml --repo "\$\{\{ github\.repository \}\}" --ref main/);
  // nur eine Kette: ein neuer Lauf bricht den wartenden alten ab
  assert.match(yml, /concurrency:\n  group: pages\n  cancel-in-progress: true/);
});
