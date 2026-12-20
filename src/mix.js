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

/** Wörter, die in vielen Kölner Meldungen vorkommen und deshalb nichts über die Geschichte sagen. */
const STOP = new Set(
  ('köln kölner kölnerin kölnerinnen kölns polizei jährige jähriger jährigen nach über eine einer einem einen sich wird werden ' +
    'wurde sind haben auch noch jetzt mehr beim unter gegen durch dass neue neuer neues erste ersten jahr jahre jahren heute ' +
    'with from that this have will about after their what')
    .split(' '),
);
const words = (title) => new Set((title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length >= 4 && !STOP.has(w)));
/** Überblick über mehrere Themen: „News: …“, „Die Lage …“ oder mindestens zwei Aufzählungs-Kommas („A, B, C“). */
export const isRoundup = (title) => /^(News|Die Lage)\b/i.test(title) || (title.match(/, /g) ?? []).length >= 2;
const sharedCount = (a, b) => [...a].filter((w) => b.has(w)).length;

/**
 * Dieselbe Geschichte aus mehreren Quellen wird ein Eintrag: Er bleibt an der Stelle des ersten Auftretens,
 * die weiteren Quellen hängen als `also` daran. Gleich heißt: mindestens zwei markante Wörter gemeinsam.
 */
export function mergeStories(items) {
  const out = [];
  for (const item of items) {
    // Sammel-Überblicke („News: A, B, C“) bleiben für sich: kein Zuhause für andere, kein Anschluss an andere.
    if (isRoundup(item.title)) {
      out.push({ entry: { ...item, also: [], groups: [item.source.group] }, words: new Set(), keys: new Set([item.source.key]) });
      continue;
    }
    const w = words(item.title);
    const home = out.find((p) => !p.keys.has(item.source.key) && sharedCount(p.words, w) >= 2);
    if (home && rank(item.source.key) < rank(home.entry.source.key)) {
      // Die bevorzugte Quelle übernimmt die Geschichte; die bisherige rückt unter „Auch bei“.
      const old = home.entry;
      home.entry = { ...item, also: [{ source: old.source, title: old.title, link: old.link, paid: old.paid }, ...old.also], groups: old.groups };
      if (!home.entry.groups.includes(item.source.group)) home.entry.groups.push(item.source.group);
      if (!old.tabOnly) delete home.entry.tabOnly;
      home.keys.add(item.source.key);
    } else if (home) {
      home.entry.also.push({ source: item.source, title: item.title, link: item.link, paid: item.paid });
      home.keys.add(item.source.key);
      if (!home.entry.groups.includes(item.source.group)) home.entry.groups.push(item.source.group);
      if (!item.tabOnly) delete home.entry.tabOnly;
    } else {
      out.push({ entry: { ...item, also: [], groups: [item.source.group] }, words: w, keys: new Set([item.source.key]) });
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
    .map((e, i) => ({ i, n: n(e), ok: !e.tabOnly }))
    .filter((x) => x.ok && x.n >= 3)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, max)
    .map((x) => x.i);
  return picked.length >= 2 ? picked : [];
}
