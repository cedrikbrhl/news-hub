import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  isArray: (name) => name === 'item' || name === 'entry' || name === 'category',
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
  if (/^https:\/\/9to5mac\.com\//.test(url)) return `${url.split('?')[0]}?w=240`;
  return /image\.ds\.dumont\.de/.test(url) ? url.replace(/([?&])w=\d+/, '$1w=240') : url;
}

/** Erstes Bild im Artikel-HTML (WordPress-Feeds wie The Decoder oder 9to5Mac). */
function imageInHtml(html) {
  const src = html.match(/<img[^>]+src="(https:\/\/[^"]+)"/i)?.[1];
  return src ? decodeEntities(src) : null;
}

function imageOf(item) {
  const enc = item.enclosure;
  if (enc && enc['@_url'] && /^image\//.test(enc['@_type'] ?? 'image/')) return enc['@_url'];
  const media = Array.isArray(item['media:content']) ? item['media:content'][0] : item['media:content'];
  if (media && media['@_url']) return media['@_url'];
  return imageInHtml(textOf(item.description) + textOf(item['content:encoded']));
}

function paidOf(item) {
  // BTC-ECHO kennzeichnet Bezahlartikel mit der Kategorie „Plus+“
  if ((item.category ?? []).some((c) => textOf(c).trim() === 'Plus+')) return true;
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
  a = a.replace(/^Von\s+/, ''); // SZ: „Von Name“
  if (a.includes('@') || /liveblog/i.test(a)) return null;
  return a || null;
}

function dateOf(raw) {
  const t = Date.parse(textOf(raw).trim());
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** Presseportal: „POL-K: 261218-6-K “ vor dem Titel und „Köln (ots) - “ vor dem Text. */
const stripReportNo = (t) => t.replace(/^POL-[A-Z]+:\s*\d{6}-\d+-[A-Z]+(?:\/[A-Z]+)?\s+/, '');
const stripOts = (t) => t.replace(/^[^()]{1,40}\(ots\)\s*-\s*/, '');
/** Fuji Rumors: Werbezeile „Join Now – the … Community“ vor jedem Text. */
const stripJoin = (t) => t.replace(/^\W*Join Now\s*[–-]\s*[^.!?]*?Community\s*/i, '');
/** Stadt Köln: Anreißer ist nur „18. Dezember 2026, 14:55“. */
const noDateOnly = (t) => (/^\d{1,2}\. \p{L}+ \d{4}(, \d{1,2}:\d{2})?$/u.test(t) ? '' : t);
/** 9to5Mac: „more…“ ist nur der Weiterlesen-Link. */
const stripMore = (t) => t.replace(/\s*more…$/, '');
/**
 * Manche Feeds kürzen selbst („… hat umgehend ...“). Dann enden wir am letzten ganzen Satz;
 * gibt es keinen, bleibt der Text mit einem sauberen „…“ stehen.
 */
function endAtSentence(t) {
  const cut = t.match(/\s*(\.\.\.|…)+$/);
  if (!cut) return t;
  const body = t.slice(0, cut.index);
  // Kein Satzende: Punkt nach einem Einzelbuchstaben („z. B.“) oder nach einer Zahl,
  // wenn ein Monat oder ein kleines Wort folgt („18. Dezember“, „3. bundesweite“). „December 31. Here“ endet dagegen.
  const MONTH = /^\s+(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b|^\s+\p{Ll}/u;
  const isEnd = (m) => {
    if (m[0][0] !== '.') return true;
    const before = body.slice(0, m.index);
    if (/(^|[\s(])\p{L}$/u.test(before)) return false;
    if (/\d$/.test(before) && MONTH.test(body.slice(m.index + m[0].length))) return false;
    return true;
  };
  const ends = [...body.matchAll(/[.!?][“”"»)]?(?=\s)/g)].filter(isEnd);
  const last = ends.at(-1);
  if (last && last.index > 40) return body.slice(0, last.index + last[0].length);
  return `${body} …`;
}
/** WordPress-Bildunterschriften („© …“, „Foto: …“) gehören nicht in den Anreißer (vegconomist). */
const stripCaption = (raw) => (typeof raw === 'string' ? raw.replace(/<div class="wp-caption[^"]*">[\s\S]*?<\/div>/g, '') : raw);
// BTC-ECHO hängt jedem Anreißer „Source: BTC-ECHO“ an
const stripSource = (s) => s.replace(/\s*Source: BTC-ECHO\b.*$/, '');
const teaserOf = (raw) => endAtSentence(stripMore(noDateOnly(stripJoin(stripOts(stripSource(cleanText(stripCaption(raw))))))));

/** Zeigt der Link auf einen echten Artikel und nicht nur auf eine Startseite? */
function isArticleLink(link) {
  if (!/^https?:\/\//.test(link)) return false;
  try {
    return !/^\/(index)?$/.test(new URL(link).pathname);
  } catch {
    return false;
  }
}

function fromRss(item) {
  const link = textOf(item.link).trim();
  return {
    id: idOf(item, link),
    title: stripReportNo(cleanText(item.title)),
    link,
    teaser: teaserOf(item.description ?? item['content:encoded']),
    image: smallImage(imageOf(item)),
    paid: paidOf(item),
    author: authorOf(item),
    date: dateOf(item.pubDate ?? item['dc:date']),
    top: false,
  };
}

/** Atom (WDR): Link als Attribut, Text in summary/content, „app:highlight“ = Aufmacher der Redaktion. */
function fromAtom(e) {
  const links = [].concat(e.link ?? []);
  const l = links.find((x) => !x['@_rel'] || x['@_rel'] === 'alternate') ?? links[0];
  const link = String(l?.['@_href'] ?? '').trim();
  return {
    id: textOf(e.id).trim() || link,
    title: cleanText(e.title),
    link,
    teaser: teaserOf(e.summary ?? e.content),
    image: imageInHtml(textOf(e.content)),
    paid: null,
    author: authorOf({ 'dc:creator': e['dc:creator'] ?? e.author?.name }),
    date: dateOf(e.published ?? e.updated),
    top: textOf(e['app:highlight']).trim() === 'ja',
  };
}

/** RSS- oder Atom-XML → Artikel-Liste in Feed-Reihenfolge. */
export function parseFeed(xml) {
  const doc = parser.parse(xml);
  const list = doc?.feed ? (doc.feed.entry ?? []).map(fromAtom) : (doc?.rss?.channel?.item ?? []).map(fromRss);
  return list.filter((a) => a.title && isArticleLink(a.link));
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

/**
 * Fußball raus (Cedrik, 20.12.2026: „Das interessiert mich gar nicht“). Erkennt Fußball zuerst an der Adresse,
 * sonst an Begriffen; andere Sportarten (Hockey, Handball, Radsport …) bleiben.
 */
const FOOT_PATH = /\/(fussball|1-fc-koeln|fc-koeln|bayer-leverkusen|fortuna-duesseldorf|borussia-|bundesliga|champions-league|dfb-|schalke|fc-bayern|bvb|rot-weiss-essen|viktoria-koeln)/i;
const OTHER_SPORT = /Handball|Basketball|Eishockey|Hockey|Volleyball|Tischtennis|Tennis|Rad-|Radsport|Formel 1|Ski|Biathlon|Boxen|Leichtathletik|Golf|Darts|NFL|NBA/;
const FOOT_WORDS = /Fußball|Fussball|Bundesliga|Champions League|Europa League|Conference League|\bDFB\b/;
const FOOT_SPORT_WORDS = /Bundestrainer|Wintermeister|Trainer|\bTor(e|jäger)?\b|Transfer|Elfmeter|Abstieg|Tabelle|Leverkusen|\bFC\b|Bayern|\bBVB\b|Dortmund|Gladbach|Schalke|Fortuna|Effzeh|Geißböcke|Klopp|Nagelsmann/;
export function isFootball(a) {
  const link = a.link ?? '';
  if (FOOT_PATH.test(link)) return true;
  const text = `${a.title ?? ''} ${a.teaser ?? ''}`;
  if (OTHER_SPORT.test(text)) return false;
  if (FOOT_WORDS.test(a.title ?? '')) return true;
  return /\/sport\//.test(link) && FOOT_SPORT_WORDS.test(text);
}

/** Ohne Shopping-Anzeigen und Eigenwerbung der Redaktion. */
export const skipAds = (items) => items.filter((a) => !/\/(shoppingwelt|redaktion)\//.test(a.link));

/** Bezahlartikel laut Artikelseite (schema.org isAccessibleForFree); unbekannt → null. */
export function paidFromPage(html) {
  const m = String(html).match(/"isAccessibleForFree"\s*:\s*"?(true|false)"?/i);
  if (!m) return null;
  return m[1].toLowerCase() === 'false';
}
