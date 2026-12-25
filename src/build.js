import { cp, mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseFeed, dedupe, skipAds, paidFromPage, isFootball } from './feeds.js';
import { homeOrder, pickByOrder, ownFirst } from './order.js';
import { BREAKING_MS, renderPage } from './render.js';
import { loadSide } from './side.js';

const PER_SOURCE = 8;
const DAY = 24 * 3600e3;
/** Ältere Artikel (z. B. Dauer-Werbung für alte Spiegel+-Texte) fliegen raus. */
const MAX_AGE = 3 * DAY;

/** Eilmeldungen (Cedrik, 25.12.2026): Die SZ-Redaktion wählt sie aus, etwa eine am Tag. Sechs Stunden lang ganz oben, höchstens zwei. */
const BREAKING_FEED = 'https://rss.sueddeutsche.de/rss/Eilmeldungen';
export { BREAKING_MS };

/** Reihenfolge = Reihenfolge beim Mischen: erst Nachrichten (Welt und Köln im Wechsel), dann Technik und Umwelt im Wechsel. */
export const SOURCES = [
  { key: 'zeit', paper: true, name: 'Die Zeit', short: 'Zeit', group: 'welt', feed: 'https://newsfeed.zeit.de/index',
    agency: (a) => /^https:\/\/www\.zeit\.de\/news\//.test(a.link),
    // Die Zeit sperrt Abrufe der Artikelseiten; Texte aus der gedruckten Ausgabe (zeit.de/2026/55/…) sind Z+.
    paid: (a) => (/^https:\/\/www\.zeit\.de\/\d{4}\/\d{2}\//.test(a.link) ? true : a.paid) },
  { key: 'ksta', paper: true, name: 'Kölner Stadt-Anzeiger', short: 'KStA', group: 'koeln', feed: 'https://feed.ksta.de/feed/rss/index.rss',
    home: 'https://www.ksta.de/' },
  { key: 'spiegel', paper: true, name: 'Der Spiegel', short: 'Spiegel', group: 'welt', feed: 'https://www.spiegel.de/index.rss',
    paidFromArticle: true },
  { key: 'express', paper: true, name: 'Express', short: 'Express', group: 'koeln', feed: 'https://feed.express.de/feed/rss/index.rss',
    home: 'https://www.express.de/' },
  { key: 'nyt', paper: true, name: 'New York Times', short: 'NYT', group: 'welt', lang: 'en',
    feed: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml' },
  // Die Welt seit 19.12.2026 als Ersatz für die FAZ (Cedrik: „Nimm noch eine weitere Zeitung statt der FAZ dazu“)
  { key: 'diewelt', paper: true, name: 'Die Welt', short: 'Welt', group: 'welt', feed: 'https://www.welt.de/feeds/topnews.rss',
    paidFromArticle: true },
  // FAZ (https://www.faz.net/rss/aktuell/) wäre gewünscht, antwortet GitHubs Servern aber mit HTTP 302 ohne Ziel
  // (geprüft 19.12.2026, zwei Läufe); vom Mac aus klappt es. Deshalb vorerst nicht dabei.
  { key: 'polizei', name: 'Polizei Köln', short: 'Polizei', group: 'koeln',
    feed: 'https://www.presseportal.de/rss/dienststelle_12415.rss2', limit: 5, maxAge: DAY, needsDate: true },
  // SZ seit 19.12.2026: anderer Blickwinkel auf dieselben Geschichten (Cedriks Wunsch statt Ground News)
  { key: 'sz', paper: true, name: 'Süddeutsche Zeitung', short: 'SZ', group: 'welt', feed: 'https://rss.sueddeutsche.de/rss/Topthemen',
    paidFromArticle: true },
  { key: 'wdr', name: 'WDR Rheinland', short: 'WDR', group: 'koeln',
    feed: 'https://www1.wdr.de/nachrichten/rheinland/uebersicht-rheinland-100.feed', topFirst: true, noAuthor: true },
  { key: 'stadt', name: 'Stadt Köln', short: 'Stadt Köln', group: 'koeln',
    feed: 'https://www.stadt-koeln.de/externe-dienste/rss/pressemeldungen.xml', limit: 5,
    skip: /^(Ämter und Stadtbezirke|Baustellen in den Stadtteilen)$/ },
  { key: 'decoder', name: 'The Decoder', short: 'Decoder', group: 'technik', feed: 'https://the-decoder.de/feed/', limit: 5,
    noImage: true /* nur Originale mit ca. 2,4 MB, keine kleinen Fassungen */ },
  // taz nur „Ökologie“: das Ressort „Öko“ enthält auch Wirtschaft (Briefporto, Datenschutz …)
  { key: 'taz', name: 'taz Ökologie', short: 'taz', group: 'umwelt', feed: 'https://taz.de/Oeko/Oekologie/!p4624;rss/', limit: 5 },
  { key: 'mac', name: '9to5Mac', short: '9to5Mac', group: 'technik', lang: 'en', feed: 'https://9to5mac.com/feed/', limit: 5,
    skip: /9to5Mac Daily|\bdeals?\b/i },
  { key: 'utopia', name: 'Utopia', short: 'Utopia', group: 'umwelt', feed: 'https://utopia.de/feed/', limit: 5 },
  { key: 'fuji', name: 'Fuji Rumors', short: 'Fuji Rumors', group: 'technik', lang: 'en', feed: 'https://www.fujirumors.com/feed/', limit: 5 },
  { key: 'klima', name: 'Klimareporter°', short: 'Klimareporter', group: 'umwelt', feed: 'https://www.klimareporter.de/?format=feed&type=rss', limit: 5 },
  // Bitcoin und Krypto (Cedrik, 20.12.2026), zwischen die Umwelt-Quellen gemischt
  { key: 'blocktrainer', name: 'Blocktrainer', short: 'Blocktrainer', group: 'technik', feed: 'https://www.blocktrainer.de/feed/', limit: 5 },
  // vegane Wirtschaft und Ernährung; der Feed liefert statt Autorennamen interne Kürzel
  { key: 'veg', name: 'vegconomist', short: 'vegconomist', group: 'umwelt', feed: 'https://vegconomist.de/feed/', limit: 5, noAuthor: true },
  // BTC-ECHO: Bezahlartikel stehen im Feed in der Kategorie „Plus+“
  { key: 'btcecho', name: 'BTC-ECHO', short: 'BTC-ECHO', group: 'technik', feed: 'https://www.btc-echo.de/feed/', limit: 5 },
  // vegane Rezepte; der Blog schreibt etwa einmal pro Woche
  { key: 'eatthis', name: 'Eat this! (vegane Rezepte)', short: 'Eat this!', group: 'umwelt', feed: 'https://www.eat-this.org/feed/', limit: 3, maxAge: 14 * DAY },
];

async function orderFromHome(src, items, fetchText) {
  let ids = [];
  try {
    ids = homeOrder(await fetchText(src.home), new URL(src.home).host);
  } catch (err) {
    console.warn(`${src.key} Startseite: ${err.message} – nutze Feed-Reihenfolge`);
  }
  return pickByOrder(items, ids, items.length);
}

/** Bezahlhinweis aus den Artikelseiten; nicht erreichbare Seiten bleiben unbekannt. */
const withPaidFromArticles = (articles, fetchText) =>
  Promise.all(
    articles.map(async (a) => {
      try {
        return { ...a, paid: paidFromPage(await fetchText(a.link)) };
      } catch {
        return { ...a, paid: null };
      }
    }),
  );

async function loadSource(src, fetchText, now) {
  let items = skipAds(dedupe(parseFeed(await fetchText(src.feed))));
  if (items.length === 0) throw new Error('keine Artikel im Feed');
  items = items.filter((a) => !isFootball(a));
  if (src.skip) items = items.filter((a) => !src.skip.test(a.title));
  const maxAge = src.maxAge ?? MAX_AGE;
  items = items.filter((a) => (a.date ? now - new Date(a.date) <= maxAge : !src.needsDate));
  if (src.home) items = await orderFromHome(src, items, fetchText);
  if (src.agency) items = ownFirst(items, src.agency);
  if (src.topFirst) items = ownFirst(items, (a) => !a.top);
  // Oben die wichtigsten, darunter höchstens noch einmal so viele für „Weitere Artikel“.
  const limit = src.limit ?? PER_SOURCE;
  let picked = items.slice(0, 2 * limit);
  if (src.paidFromArticle) picked = await withPaidFromArticles(picked, fetchText);
  if (src.paid) picked = picked.map((a) => ({ ...a, paid: src.paid(a) }));
  if (src.noAuthor) picked = picked.map((a) => ({ ...a, author: null }));
  if (src.noImage) picked = picked.map((a) => ({ ...a, image: null }));
  return { articles: picked.slice(0, limit), more: picked.slice(limit) };
}

/** Eilmeldungen der letzten sechs Stunden, neueste zuerst. Fällt der Feed aus, gibt es einfach keinen Block. */
export async function loadBreaking(fetchText, now = new Date()) {
  try {
    const age = (a) => now - new Date(a.date);
    const list = skipAds(dedupe(parseFeed(await fetchText(BREAKING_FEED))))
      .filter((a) => a.date && age(a) > -600e3 && age(a) < BREAKING_MS && !isFootball(a))
      .sort((a, b) => age(a) - age(b))
      .slice(0, 2);
    return (await withPaidFromArticles(list, fetchText)).map((a) => ({ ...a, author: null }));
  } catch (err) {
    console.warn(`Eilmeldungen: ${err.message}`);
    return [];
  }
}

const meta = ({ key, name, short, group, lang, paper }) => ({ key, name, short, group, lang: lang ?? 'de', paper: !!paper });

/** Lädt alle Quellen; eine kaputte Quelle wird zum Hinweis statt zum Abbruch. */
export async function buildSections(fetchText, now = new Date(), { previous = {}, retryDelay = 5000 } = {}) {
  return Promise.all(
    SOURCES.map(async (src) => {
      try {
        return { ...meta(src), ...(await loadSource(src, fetchText, now)), error: false };
      } catch (first) {
        console.warn(`${src.key}: ${first.message} – zweiter Versuch`);
        await new Promise((r) => setTimeout(r, retryDelay));
        try {
          return { ...meta(src), ...(await loadSource(src, fetchText, now)), error: false };
        } catch (err) {
          console.warn(`${src.key}: ${err.message}`);
          // Artikel vom letzten Lauf übernehmen, solange sie nicht zu alt sind
          const maxAge = src.maxAge ?? MAX_AGE;
          const fresh = (list) => (list ?? []).filter((a) => a.date && now - new Date(a.date) <= maxAge);
          const old = previous[src.key];
          const articles = fresh(old?.articles);
          if (articles.length) return { ...meta(src), articles, more: fresh(old.more), error: false, stale: true };
          return { ...meta(src), articles: [], more: [], error: true };
        }
      }
    }),
  );
}

/** Was der nächste Lauf übernehmen kann, wenn eine Quelle ausfällt (wird als data.json mitveröffentlicht). */
export const snapshot = (sections) =>
  Object.fromEntries(sections.filter((s) => !s.error && s.articles.length).map((s) => [s.key, { articles: s.articles, more: s.more ?? [] }]));

const LIVE_DATA = 'https://cedrikbrhl.github.io/news-hub/data.json';
/** Wetter, Luft, Pegel und Bitcoin vom letzten Lauf, falls ein Dienst ausfällt. */
const LIVE_SIDE = 'https://cedrikbrhl.github.io/news-hub/side.json';

/** Alle Zeitungen ausgefallen? Dann lieber die alte Seite stehen lassen. */
export const allFailed = (sections) => sections.every((s) => s.error) || sections.every((s) => s.articles.length === 0);

export async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15' },
    signal: AbortSignal.timeout(15000),
  });
  if (res.status !== 200) throw new Error(`HTTP ${res.status} für ${url}`);
  return res.text();
}

const STATIC = new URL('../static/', import.meta.url);

/** Seite plus feste Dateien (Homescreen-Symbol) in den Zielordner schreiben. */
export async function writeSite(dir, html) {
  await mkdir(dir, { recursive: true });
  await cp(STATIC, dir, { recursive: true });
  await writeFile(`${dir}/index.html`, html);
}

/** Die frühere Testansicht /test/ ist seit 20.12.2026 die Hauptseite: alte Lesezeichen leiten weiter. */
export function testRedirect() {
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=../">
<title>News Hub</title>
</head>
<body><p>Die Testansicht ist jetzt die Hauptseite: <a href="../">News Hub öffnen</a>.</p></body>
</html>
`;
}

async function main() {
  let previous = {};
  try {
    previous = JSON.parse(await fetchText(LIVE_DATA));
  } catch (err) {
    console.warn(`Letzter Stand nicht lesbar: ${err.message}`);
  }
  let previousSide = {};
  try {
    previousSide = JSON.parse(await fetchText(LIVE_SIDE));
  } catch (err) {
    console.warn(`Letzte Seitenspalte nicht lesbar: ${err.message}`);
  }
  const now = new Date();
  const [sections, side, breaking] = await Promise.all([buildSections(fetchText, now, { previous }), loadSide(fetchText, { now, previous: previousSide }), loadBreaking(fetchText, now)]);
  if (allFailed(sections)) {
    console.error('Keine Zeitung erreichbar – Seite wird nicht ersetzt.');
    process.exitCode = 1;
    return;
  }
  await writeSite('dist', renderPage({ sections, updatedAt: new Date(), side, breaking }));
  await writeSite('dist/test', testRedirect());
  await writeFile('dist/data.json', JSON.stringify(snapshot(sections)));
  await writeFile('dist/side.json', JSON.stringify(side));
  for (const s of sections) console.log(`${s.key}: ${s.error ? 'nicht erreichbar' : `${s.articles.length} Artikel${s.stale ? ' (vom letzten Lauf)' : ''}`}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
