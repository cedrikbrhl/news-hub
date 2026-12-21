// Cedrik, 20.12.2026, Punkt 1 („klingt gut“): App-Beschreibung, damit iOS weiß, welche Seiten zur App gehören,
// und ein Zwischenspeicher, der ohne Netz den letzten Stand zeigt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { renderPage } from '../src/render.js';

const read = (f) => readFileSync(new URL(`../static/${f}`, import.meta.url), 'utf8');
const page = () => renderPage({ sections: [{ key: 'zeit', name: 'Die Zeit', short: 'Zeit', group: 'welt', lang: 'de', articles: [], error: false }], updatedAt: new Date('2026-12-20T10:00:00Z') });

test('manifest makes the whole News Hub folder one app that opens without browser bars', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'News Hub');
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  assert.equal(m.display, 'standalone');
  assert.ok(m.icons.some((i) => i.src === 'apple-touch-icon-dunkel.png' && i.sizes === '180x180'));
});

test('page links the manifest and registers the offline helper', () => {
  const html = page();
  assert.ok(html.includes('<link rel="manifest" href="manifest.webmanifest">'));
  assert.ok(html.includes("navigator.serviceWorker.register('sw.js')"));
});

// Den Zwischenspeicher in einer nachgebauten Umgebung laufen lassen.
function worker({ online }) {
  const store = new Map();
  const handlers = {};
  const cache = {
    put: async (req, res) => store.set(req.url, res),
    match: async (req) => store.get(req.url),
  };
  const self = {
    location: { origin: 'https://cedrikbrhl.github.io' },
    addEventListener: (t, f) => (handlers[t] = f),
    skipWaiting: () => {},
    clients: { claim: async () => {} },
  };
  const ctx = {
    self,
    caches: { open: async () => cache },
    fetch: async (req) => {
      if (!online()) throw new TypeError('offline');
      return { ok: true, body: `frisch ${req.url}`, clone() { return { ...this }; } };
    },
    setTimeout,
    URL,
    Response: { error: () => ({ ok: false, body: 'fehler' }) },
  };
  vm.runInNewContext(read('sw.js'), ctx);
  const get = async (url) => {
    let answer = null;
    handlers.fetch({ request: { url, method: 'GET' }, respondWith: (p) => (answer = p) });
    return answer && (await answer);
  };
  return { get, store };
}

test('offline helper: online the page comes fresh from the net and is kept', async () => {
  const w = worker({ online: () => true });
  const res = await w.get('https://cedrikbrhl.github.io/news-hub/');
  assert.equal(res.body, 'frisch https://cedrikbrhl.github.io/news-hub/');
  assert.ok(w.store.has('https://cedrikbrhl.github.io/news-hub/'));
});

test('offline helper: without net the last kept state is shown', async () => {
  let net = true;
  const w = worker({ online: () => net });
  await w.get('https://cedrikbrhl.github.io/news-hub/data.json');
  net = false;
  const res = await w.get('https://cedrikbrhl.github.io/news-hub/data.json');
  assert.equal(res.body, 'frisch https://cedrikbrhl.github.io/news-hub/data.json');
});

test('offline helper leaves articles and pictures of other sites alone', async () => {
  const w = worker({ online: () => true });
  assert.equal(await w.get('https://www.zeit.de/artikel'), null);
});
