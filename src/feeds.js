import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  isArray: (name) => name === 'item' || name === 'category',
});

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

/** Reiner Text: HTML-Tags weg, Entities dekodiert, Leerraum zusammengefasst. */
export function cleanText(s) {
  if (s == null) return '';
  const text = typeof s === 'object' ? s['#text'] ?? '' : String(s);
  return decodeEntities(text.replace(/<\/?[a-z][^>]*>/gi, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

const textOf = (v) => (v == null ? '' : typeof v === 'object' ? String(v['#text'] ?? '') : String(v));

/** Bildserver mit Größenparameter (KStA/DuMont) klein anfordern. */
function smallImage(url) {
  if (!url) return null;
  return /image\.ds\.dumont\.de/.test(url) ? url.replace(/([?&])w=\d+/, '$1w=240') : url;
}

function imageOf(item) {
  const enc = item.enclosure;
  if (enc && enc['@_url'] && /^image\//.test(enc['@_type'] ?? 'image/')) return enc['@_url'];
  const media = Array.isArray(item['media:content']) ? item['media:content'][0] : item['media:content'];
  if (media && media['@_url']) return media['@_url'];
  return null;
}

function paidOf(item) {
  const cat = (item.category ?? []).find((c) => typeof c === 'object' && /content-restriction/.test(c['@_domain'] ?? ''));
  if (!cat) return null;
  const v = textOf(cat).trim();
  return v === 'paid' ? true : v === 'free' ? false : null;
}

function idOf(item, link) {
  const dumont = link.match(/^https:\/\/www\.(?:ksta|express)\.de\/.*-(\d{6,8})$/);
  if (dumont) return dumont[1];
  return textOf(item.guid).trim() || link;
}

/** Autor aus dc:creator; Zeit-Ressortvorspann und Kürzel in Klammern fallen weg. */
function authorOf(item) {
  let a = cleanText(item['dc:creator'] ?? item.author);
  if (/^DIE ZEIT:/i.test(a)) a = a.includes(' - ') ? a.slice(a.indexOf(' - ') + 3) : '';
  a = a.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (a.includes('@')) return null;
  return a || null;
}

function dateOf(item) {
  const t = Date.parse(textOf(item.pubDate).trim());
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** Presseportal: „POL-K: 261218-6-K “ vor dem Titel und „Köln (ots) - “ vor dem Text. */
const stripReportNo = (t) => t.replace(/^POL-[A-Z]+:\s*\d{6}-\d+-[A-Z]+(?:\/[A-Z]+)?\s+/, '');
const stripOts = (t) => t.replace(/^[^()]{1,40}\(ots\)\s*-\s*/, '');

/** Zeigt der Link auf einen echten Artikel und nicht nur auf eine Startseite? */
function isArticleLink(link) {
  if (!/^https?:\/\//.test(link)) return false;
  try {
    return !/^\/(index)?$/.test(new URL(link).pathname);
  } catch {
    return false;
  }
}

/** RSS-XML → Artikel-Liste in Feed-Reihenfolge. */
export function parseFeed(xml) {
  const doc = parser.parse(xml);
  const items = doc?.rss?.channel?.item ?? [];
  return items
    .map((item) => {
      const link = textOf(item.link).trim();
      return {
        id: idOf(item, link),
        title: stripReportNo(cleanText(item.title)),
        link,
        teaser: stripOts(cleanText(item.description)),
        image: smallImage(imageOf(item)),
        paid: paidOf(item),
        author: authorOf(item),
        date: dateOf(item),
      };
    })
    .filter((a) => a.title && isArticleLink(a.link));
}

const linkKey = (link) => link.replace(/#.*$/, '');

/** Entfernt Artikel mit gleichem Link (ohne #-Anhang); erster gewinnt. */
export function dedupe(items) {
  const seen = new Set();
  return items.filter((a) => {
    const k = linkKey(a.link);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Ohne Shopping-Anzeigen und Eigenwerbung der Redaktion. */
export const skipAds = (items) => items.filter((a) => !/\/(shoppingwelt|redaktion)\//.test(a.link));

/** Bezahlartikel laut Artikelseite (schema.org isAccessibleForFree); unbekannt → null. */
export function paidFromPage(html) {
  const m = String(html).match(/"isAccessibleForFree"\s*:\s*"?(true|false)"?/i);
  if (!m) return null;
  return m[1].toLowerCase() === 'false';
}
