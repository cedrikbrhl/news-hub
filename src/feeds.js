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
  return decodeEntities(text.replace(/<[^>]*>/g, ' '))
    .replace(/<[^>]*>/g, ' ')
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
  const ksta = link.match(/^https:\/\/www\.ksta\.de\/.*-(\d{6,8})$/);
  if (ksta) return ksta[1];
  return textOf(item.guid).trim() || link;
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
        title: cleanText(item.title),
        link,
        teaser: cleanText(item.description),
        image: smallImage(imageOf(item)),
        paid: paidOf(item),
      };
    })
    .filter((a) => a.title && /^https?:\/\//.test(a.link));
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
