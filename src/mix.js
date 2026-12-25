/** Quellen, die nur nachrangig zählen (Cedrik, 20.12.2026: „Express nicht als erste Quelle nehmen, die anderen bevorzugen“). */
export const LAST = new Set(['express']);

// Reihenfolge bei gemeinsamen Geschichten (Cedrik, 20.12.2026): „ksta als erstes, weil der immer kostenlos ist.
// Dann welt, dann zeit dann express“. Nicht genannte Quellen stehen zwischen Zeit und Express.
const FIRST = ['ksta', 'diewelt', 'zeit'];
export const rank = (key) => (LAST.has(key) ? FIRST.length + 1 : FIRST.includes(key) ? FIRST.indexOf(key) : FIRST.length);

/**
 * Eine Liste aus allen Quellen: erst der wichtigste Artikel jeder Quelle, dann jeweils der zweite usw.
 * So bleibt die Gewichtung der Redaktionen erhalten und keine Quelle drängt die anderen nach unten.
 */
export function mixByRank(sections) {
  sections = [...sections.filter((s) => !LAST.has(s.key)), ...sections.filter((s) => LAST.has(s.key))];
  const out = [];
  const rounds = Math.max(0, ...sections.map((s) => s.articles.length));
  for (let i = 0; i < rounds; i++) {
    for (const s of sections) {
      const a = s.articles[i];
      if (a) out.push({ ...a, source: { key: s.key, short: s.short, group: s.group, lang: s.lang } });
    }
  }
  return out;
}

/** Technik und Umwelt sind Themen-Gruppen: in „Alle“ nur sparsam, unter ihrem Reiter vollständig. */
export const TOPICS = ['technik', 'umwelt'];

/**
 * Nachrichten nach Wichtigkeit gemischt; von jeder Themen-Quelle stehen die besten `perSource` Artikel
 * verteilt dazwischen (nach jeder `every`-ten Nachricht einer, solange Nachrichten da sind). Die übrigen Themen-Artikel kommen ans Ende
 * und sind als `tabOnly` markiert: Sie erscheinen nur unter ihrem Reiter.
 */
export function mixFeed(sections, { every = 5, perSource = 2 } = {}) {
  const isTopic = (s) => TOPICS.includes(s.group);
  const news = mixByRank(sections.filter((s) => !isTopic(s)));
  const topics = sections.filter(isTopic);
  const shown = mixByRank(topics.map((s) => ({ ...s, articles: s.articles.slice(0, perSource) })));
  const rest = mixByRank(topics.map((s) => ({ ...s, articles: s.articles.slice(perSource) }))).map((a) => ({ ...a, tabOnly: true }));
  const out = [];
  news.forEach((a, i) => {
    out.push(a);
    if ((i + 1) % every === 0 && shown.length) out.push(shown.shift());
  });
  // Reichen die Nachrichten nicht für alle Lücken, wandern die übrigen unter ihren Reiter.
  return [...out, ...[...shown, ...rest].map((a) => ({ ...a, tabOnly: true }))];
}

/** Allerweltswörter: Sie stehen in vielen Meldungen und sagen deshalb nichts über die Geschichte. */
const STOP = new Set(
  ('köln kölner kölnerin kölnerinnen kölns polizei jährige jähriger jährigen nach über eine einer einem einen eines sich wird werden wurde wurden worden ' +
    'sind haben hatte hatten habe auch noch jetzt mehr beim unter gegen durch dass neue neuer neues neuen erste ersten erster erstes jahr jahre jahren heute ' +
    'soll sollen sollte sollten will wollen wollte kann können könnte könnten muss müssen musste darf dürfen lässt lassen gibt geben kommt kommen geht gehen ' +
    'steht stehen macht machen sagt sagen zeigt bleibt bleiben droht drohen fordert warnt sieht sehen findet finden stellt legt nimmt bringt hält ' +
    'seine seiner seinen seinem sein ihre ihrer ihren ihrem dieser diese dieses diesen diesem jeder jede alle allen alles viele vielen viel weniger andere anderen ' +
    'nicht kein keine keinen aber oder denn weil wenn dann doch schon immer wieder nur sehr ganz etwa rund fast erneut endlich plötzlich bald ' +
    'warum wieso wohin woher welche welcher welches wann hier dort dazu dabei damit davon darum dafür daran darauf zwischen während seit ohne trotz wegen laut sowie zwei drei vier fünf sechs ' +
    'mann männer frau frauen mensch menschen kind kinder leute deutschland deutsche deutschen deutscher prozent euro millionen milliarden ' +
    'tage tagen woche wochen monat monate monaten stunden januar februar märz april juni juli august september oktober november dezember weihnachten ' +
    'streit große großen großer großes besser beste besten beim news newsblog liveblog ticker interview kommentar analyse ' +
    'with from that this have will about after their what your more than been were they when into could would says said over year years first people')
    .split(' '),
);
/** Doppelnamen sind ein Hinweis, nicht zwei („Sachsen-Anhalt“). */
const PLACES = /\b(sachsen|nordrhein|rheinland|baden|mecklenburg|schleswig|new|los|san|vereinte[nr]?|weiße[sn]?)[- ](anhalt|westfalen|pfalz|württemberg|vorpommern|holstein|york|angeles|francisco|nationen|haus)/gi;
/** Endungen angleichen: „Länder“/„Ländern“, „Rente“/„Renten“. */
const stem = (w) => (w.length > 5 ? w.replace(/(ern|en|er|es|e|n|s)$/, '') : w);
/** Markante Wörter eines Textes; kurze nur als Abkürzung („AfD“, „UN“, „KI“). Reine Zahlen zählen nicht. */
export function markers(text) {
  const out = new Set();
  for (const w of String(text ?? '').replace(PLACES, '$1$2').match(/[\p{L}\p{N}]+/gu) ?? []) {
    const low = w.toLowerCase();
    if (/^\d+$/.test(w) || STOP.has(low)) continue;
    if (w.length >= 4 || /^\p{Lu}+\p{Ll}?\p{Lu}+$/u.test(w)) out.add(stem(low));
  }
  return out;
}
/** Überblick über mehrere Themen: „News: …“, „Die Lage …“ oder mindestens zwei Aufzählungs-Kommas („A, B, C“). */
export const isRoundup = (title) => /^(News|Die Lage)\b/i.test(title) || (title.match(/, /g) ?? []).length >= 2;

/** Ab so vielen Meldungen verliert ein Wort an Gewicht. */
const COMMON = 6;
/** Vergleich zweier Artikel; ein Wort, das heute in vielen Meldungen steht, zählt weniger. */
function sameStory(a, b, weight) {
  const sum = (x, y) => [...x].reduce((n, w) => n + (y.has(w) ? weight(w) : 0), 0);
  const title = sum(a.title, b.title);
  // Ohne Anreißer auf einer Seite entscheidet allein die Überschrift.
  if (!a.teaser || !b.teaser) return title >= 2;
  const all = sum(a.all, b.all);
  return (title >= 1.5 && all >= 3) || (title >= 1 && all >= 5);
}

/**
 * Dieselbe Geschichte aus mehreren Quellen wird ein Eintrag: Er bleibt an der Stelle des ersten Auftretens,
 * die weiteren Quellen hängen als `also` daran. Gleich heißt: Die Überschriften teilen markante Wörter, und die
 * Anreißer bestätigen es (22.12.2026; vorher reichten zwei beliebige Wörter der Überschrift).
 * Eine Eilmeldung (`eil`) darf sich auch an eine Geschichte derselben Quelle hängen; der Eintrag trägt sie dann als `eil`.
 */
export function mergeStories(items) {
  const out = [];
  const info = new Map(items.map((i) => [i, { title: markers(i.title), all: markers(`${i.title} ${i.teaser ?? ''}`), teaser: !!i.teaser }]));
  const count = new Map();
  for (const { all } of info.values()) for (const w of all) count.set(w, (count.get(w) ?? 0) + 1);
  const weight = (w) => Math.min(1, COMMON / count.get(w));
  for (const item of items) {
    // Sammel-Überblicke („News: A, B, C“) bleiben für sich: kein Zuhause für andere, kein Anschluss an andere.
    if (isRoundup(item.title)) {
      out.push({ entry: { ...item, also: [], groups: [item.source.group] }, parts: [], keys: new Set([item.source.key]) });
      continue;
    }
    const me = info.get(item);
    const home = out.find((p) => (item.eil || !p.keys.has(item.source.key)) && p.parts.some((x) => sameStory(x, me, weight)));
    if (home) home.parts.push(me);
    if (home && item.eil && !home.entry.eil) {
      home.entry.eil = item;
      if (home.keys.has(item.source.key)) continue;
    }
    if (home && rank(item.source.key) < rank(home.entry.source.key)) {
      // Die bevorzugte Quelle übernimmt die Geschichte; die bisherige rückt unter „Auch bei“.
      const old = home.entry;
      home.entry = { ...item, ...(old.eil && { eil: old.eil }), also: [{ source: old.source, title: old.title, link: old.link, paid: old.paid }, ...old.also], groups: old.groups };
      if (!home.entry.groups.includes(item.source.group)) home.entry.groups.push(item.source.group);
      if (!old.tabOnly) delete home.entry.tabOnly;
      home.keys.add(item.source.key);
    } else if (home) {
      home.entry.also.push({ source: item.source, title: item.title, link: item.link, paid: item.paid });
      home.keys.add(item.source.key);
      if (!home.entry.groups.includes(item.source.group)) home.entry.groups.push(item.source.group);
      if (!item.tabOnly) delete home.entry.tabOnly;
    } else {
      out.push({ entry: { ...item, also: [], groups: [item.source.group] }, parts: [me], keys: new Set([item.source.key]) });
    }
  }
  // Auch unter „Auch bei“ gilt dieselbe Reihenfolge.
  for (const p of out) p.entry.also.sort((x, y) => rank(x.source.key) - rank(y.source.key));
  return out.map((p) => p.entry);
}

/**
 * Top-Geschichten (Cedrik, 20.12.2026, nach dem Vorbild von Apple News): Geschichten aus mindestens drei Quellen,
 * die meisten Quellen zuerst, höchstens fünf. Unter zwei Geschichten gibt es keinen Block. Liefert die Stellen in `entries`.
 */
export function topStories(entries, max = 5) {
  const n = (e) => new Set([e.source.key, ...(e.also ?? []).map((a) => a.source.key)]).size;
  const picked = entries
    .map((e, i) => ({ i, n: n(e), ok: !e.tabOnly && !e.eil }))
    .filter((x) => x.ok && x.n >= 3)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, max)
    .map((x) => x.i);
  return picked.length >= 2 ? picked : [];
}
