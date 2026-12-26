// Cedrik, 22.12.2026: „Kann man die Daten zwischen Mac und iPhone hier auch per Git Repository synchronisieren?“
// Zum Schutz: „Mir reicht, dass meine Daten privat sind“ – also Abgleich mit privatem Repository, keine Sperre der Seite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeSync, encodeContent, decodeContent, syncScript, SYNC_REPO } from '../src/sync.js';
import { renderPage } from '../src/render.js';
import { liveScript } from '../src/live.js';

const now = Date.parse('2026-12-22T09:00:00Z'), min = 60000;
const item = (u) => ({ u, h: `<li>${u}</li>` });

test('mergeSync joins what was saved on either device, newest first', () => {
  const mac = { saved: [item('a')], marks: { 's|a': { t: now - 5 * min, on: true } } };
  const phone = { saved: [item('b')], marks: { 's|b': { t: now - min, on: true } } };
  const m = mergeSync(mac, phone, now);
  assert.deepEqual(m.saved.map((s) => s.u), ['b', 'a']);
  assert.deepEqual(mergeSync(phone, mac, now).saved.map((s) => s.u), ['b', 'a'], 'gleiches Ergebnis in beiden Richtungen');
});

test('mergeSync: removing on one device beats an older save on the other, a newer save beats an older removal', () => {
  const mac = { saved: [item('a')], marks: { 's|a': { t: now - 10 * min, on: true } } };
  const phone = { saved: [], marks: { 's|a': { t: now - 2 * min, on: false } } };
  assert.deepEqual(mergeSync(mac, phone, now).saved, []);
  const again = { saved: [item('a')], marks: { 's|a': { t: now - min, on: true } } };
  assert.deepEqual(mergeSync(phone, again, now).saved.map((s) => s.u), ['a']);
});

test('mergeSync keeps items saved before the sync existed, and at most 100', () => {
  assert.deepEqual(mergeSync({ saved: [item('old')] }, null, now).saved.map((s) => s.u), ['old']);
  const many = { saved: Array.from({ length: 120 }, (_, i) => item('x' + i)) };
  assert.equal(mergeSync(many, {}, now).saved.length, 100);
});

test('mergeSync merges „Weniger von …“ the same way', () => {
  const mac = { less: ['bild'], marks: { 'l|bild': { t: now - 9 * min, on: true } } };
  const phone = { less: ['express'], marks: { 'l|bild': { t: now - min, on: false }, 'l|express': { t: now - min, on: true } } };
  assert.deepEqual(mergeSync(mac, phone, now).less, ['express']);
});

test('mergeSync keeps the latest seen and read time per article and forgets old ones', () => {
  const day = 864e5;
  const m = mergeSync({ seen: { a: now - 3 * min, z: now - 5 * day }, read: { a: now - min } }, { seen: { a: now - min, b: now - 2 * min } }, now);
  assert.deepEqual(m.seen, { a: now - min, b: now - 2 * min });
  assert.deepEqual(m.read, { a: now - min });
});

test('mergeSync forgets removals after 60 days', () => {
  const m = mergeSync({ marks: { 's|a': { t: now - 61 * 864e5, on: false }, 's|b': { t: now - 59 * 864e5, on: false } } }, null, now);
  assert.deepEqual(Object.keys(m.marks), ['s|b']);
});

test('content survives the trip to GitHub, umlauts included', () => {
  const d = { saved: [{ u: 'https://ksta.de/köln', h: '<li>Köln – Straße</li>' }] };
  assert.deepEqual(decodeContent(encodeContent(d)), d);
});

test('the sync script only talks to the private data repository on GitHub, with the key from this device', () => {
  const js = syncScript();
  assert.equal(SYNC_REPO, 'cedrikbrhl/news-hub-daten');
  const urls = js.match(/https?:\/\/[^'"\s]+/g);
  assert.deepEqual([...new Set(urls)], ['https://api.github.com/repos/cedrikbrhl/news-hub-daten/contents/daten.json']);
  assert.ok(js.includes("'nh-token'"));
  assert.ok(js.includes("'X-GitHub-Api-Version': '2022-11-28'"));
  assert.ok(js.includes('res.status === 409 || res.status === 422'), 'bei gleichzeitiger Änderung neu laden und nochmal');
  assert.ok(js.includes("cache: 'no-store'"));
  assert.ok(js.includes("new Event('nh-synced')"));
  assert.ok(js.includes('60000'), 'höchstens einmal pro Minute während des Lesens');
});

// Cedrik, 22.12.2026: Darstellung „gefällt mir in Mobile und Desktop noch nicht so“ → „Ja, so bauen“:
// eine ruhige Statuszeile mit Wolke; ein Tipp öffnet ein Fenster (Handy: von unten, Desktop: mittig).
test('the page shows a quiet sync status line that opens a sheet; other scripts stay offline', () => {
  const html = renderPage({ sections: [], updatedAt: new Date(now), side: null });
  assert.ok(!html.includes('<details class="sync-box">'));
  assert.match(html, /<div class="sync-box" data-state="off"><button type="button" class="sync-open" aria-haspopup="dialog"><svg[^>]*class="cloud"[\s\S]*?<span class="sync-sum">Abgleich aus<\/span><\/button>/);
  assert.match(html, /<dialog class="sync-sheet" aria-labelledby="sync-h" tabindex="-1">[\s\S]*<h2 id="sync-h">Abgleich<\/h2>[\s\S]*<p class="sync-state"><\/p>[\s\S]*<\/dialog><\/div>/);
  assert.ok(html.includes('<input type="password" name="t" autocomplete="off" spellcheck="false" placeholder="github_pat_…" aria-label="Schlüssel">'));
  assert.ok(html.includes('<button type="button" class="sync-x" aria-label="Schließen">'));
  assert.ok(html.includes('body:has(#f-quellen:checked) .sync-box{display:block}'));
  // Handy: Fenster unten angedockt; Desktop: in der Mitte
  assert.ok(html.includes('.sync-sheet{margin:auto auto 0;'));
  assert.ok(html.includes('@media (min-width:760px){.sync-sheet{margin:auto;'));
  assert.ok(html.includes('<script id="sync">'));
  const others = html.split('<script').slice(1).filter((s) => !s.startsWith(' id="sync"')).join('');
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon/.test(others));
});

test('saving and „Weniger von …“ leave a time stamp for the sync and redraw after it', () => {
  const js = liveScript();
  assert.ok(js.includes("mark('s|' + href(li)"));
  assert.ok(js.includes("mark('l|' + k"));
  assert.ok(js.includes("document.addEventListener('nh-synced'"));
});

// Zwei Geräte gegen einen nachgebauten GitHub-Speicher: Mac merkt a, iPhone merkt b, danach haben beide a und b.
import vm from 'node:vm';

function device(server, store) {
  const el = () => ({ hidden: false, textContent: '', addEventListener() {}, querySelector: () => ({ value: '' }), reset() {} });
  const parts = {};
  const box = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, querySelector: (s) => (parts[s] ||= el()) };
  parts.box = box;
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const ctx = {
    localStorage: ls, TextEncoder, TextDecoder, btoa, atob, Date, JSON, Event: class { constructor(t) { this.type = t; } },
    setInterval() {}, navigator: {},
    document: { visibilityState: 'visible', querySelector: (s) => (s === '.sync-box' ? box : null), addEventListener() {}, dispatchEvent() {} },
    fetch: async (url, o) => server(url, o),
  };
  vm.runInNewContext(syncScript(), ctx);
  return parts;
}

function fakeGitHub() {
  let file = null, sha = 0, puts = 0;
  const server = async (url, o) => {
    assert.ok(url.startsWith('https://api.github.com/repos/cedrikbrhl/news-hub-daten/contents/daten.json'));
    assert.equal(o.headers.Authorization, 'Bearer test-schluessel');
    if (o.method === 'PUT') {
      const b = JSON.parse(o.body);
      if (file && b.sha !== String(sha)) return { ok: false, status: 409 };
      file = b.content; sha++; puts++;
      return { ok: true, status: 200 };
    }
    if (!file) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => ({ content: file, sha: String(sha) }) };
  };
  return { server, read: () => decodeContent(file), puts: () => puts };
}

const settle = () => new Promise((r) => setTimeout(r, 30));

test('two devices end up with the same saved articles through the private repository', async () => {
  const gh = fakeGitHub();
  const t = Date.now();
  const mac = { 'nh-token': 'test-schluessel', 'nh-saved': JSON.stringify([item('a')]), 'nh-marks': JSON.stringify({ 's|a': { t: t - 2000, on: true } }) };
  const phone = { 'nh-token': 'test-schluessel', 'nh-saved': JSON.stringify([item('b')]), 'nh-marks': JSON.stringify({ 's|b': { t: t - 1000, on: true } }), 'nh-seen': JSON.stringify({ c: t - 500 }) };
  device(gh.server, mac); await settle();
  const state = device(gh.server, phone); await settle();
  device(gh.server, mac); await settle();
  assert.deepEqual(JSON.parse(phone['nh-saved']).map((s) => s.u), ['b', 'a']);
  assert.deepEqual(JSON.parse(mac['nh-saved']).map((s) => s.u), ['b', 'a']);
  assert.deepEqual(Object.keys(JSON.parse(mac['nh-seen'])), ['c']);
  assert.equal(gh.puts(), 2, 'der dritte Abgleich hatte nichts Neues und schreibt nicht');
  assert.match(state['.sync-state'].textContent, /^Abgeglichen um \d\d:\d\d Uhr\.$/);
  assert.match(state['.sync-sum'].textContent, /^Abgeglichen um \d\d:\d\d$/);
  assert.equal(state.box.attrs['data-state'], 'on');
});

test('without a key nothing is sent', async () => {
  let calls = 0;
  device(async () => { calls++; return { ok: false, status: 404 }; }, {});
  await settle();
  assert.equal(calls, 0);
});

test('a wrong key says so', async () => {
  const st = device(async () => ({ ok: false, status: 401 }), { 'nh-token': 'falsch' });
  await settle();
  assert.match(st['.sync-state'].textContent, /Schlüssel passt nicht/);
  assert.equal(st['.sync-sum'].textContent, 'Abgleich gestört');
  assert.equal(st.box.attrs['data-state'], 'error');
});

test('the sync keeps read articles as long as the page does', () => {
  const now = 1e12, old = now - 10 * 864e5;
  const m = mergeSync({ read: { a: old }, seen: { a: old } }, null, now);
  assert.deepEqual(m.read, { a: old });
  assert.deepEqual(m.seen, {});
});
