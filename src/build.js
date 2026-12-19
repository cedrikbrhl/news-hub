import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseFeed, dedupe } from './feeds.js';
import { homeOrder, pickByOrder } from './order.js';
import { renderPage } from './render.js';

const PER_SOURCE = 8;
const KSTA_HOME = 'https://www.ksta.de/';

export const SOURCES = [
  { key: 'zeit', name: 'Die Zeit', short: 'Zeit', feed: 'https://newsfeed.zeit.de/index' },
  { key: 'ksta', name: 'Kölner Stadt-Anzeiger', short: 'KStA', feed: 'https://feed.ksta.de/feed/rss/index.rss' },
  { key: 'spiegel', name: 'Der Spiegel', short: 'Spiegel', feed: 'https://www.spiegel.de/index.rss' },
  { key: 'nyt', name: 'New York Times', short: 'NYT', feed: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml' },
];

async function loadSource(src, fetchText) {
  const items = dedupe(parseFeed(await fetchText(src.feed)));
  if (items.length === 0) throw new Error('keine Artikel im Feed');
  if (src.key !== 'ksta') return items.slice(0, PER_SOURCE);
  let ids = [];
  try {
    ids = homeOrder(await fetchText(KSTA_HOME), "www.ksta.de");
  } catch (err) {
    console.warn(`ksta Startseite: ${err.message} – nutze Feed-Reihenfolge`);
  }
  return pickByOrder(items, ids, PER_SOURCE);
}

/** Lädt alle Quellen; eine kaputte Quelle wird zum Hinweis statt zum Abbruch. */
export async function buildSections(fetchText) {
  return Promise.all(
    SOURCES.map(async (src) => {
      try {
        return { key: src.key, name: src.name, short: src.short, articles: await loadSource(src, fetchText), error: false };
      } catch (err) {
        console.warn(`${src.key}: ${err.message}`);
        return { key: src.key, name: src.name, short: src.short, articles: [], error: true };
      }
    }),
  );
}

/** Alle Zeitungen ausgefallen? Dann lieber die alte Seite stehen lassen. */
export const allFailed = (sections) => sections.every((s) => s.error);

export async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15' },
    signal: AbortSignal.timeout(15000),
  });
  if (res.status !== 200) throw new Error(`HTTP ${res.status} für ${url}`);
  return res.text();
}

async function main() {
  const sections = await buildSections(fetchText);
  if (allFailed(sections)) {
    console.error('Keine Zeitung erreichbar – Seite wird nicht ersetzt.');
    process.exitCode = 1;
    return;
  }
  await mkdir('dist', { recursive: true });
  await writeFile('dist/index.html', renderPage({ sections, updatedAt: new Date() }));
  for (const s of sections) console.log(`${s.key}: ${s.error ? 'nicht erreichbar' : `${s.articles.length} Artikel`}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
