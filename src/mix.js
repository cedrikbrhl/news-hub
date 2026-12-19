/**
 * Eine Liste aus allen Quellen: erst der wichtigste Artikel jeder Quelle, dann jeweils der zweite usw.
 * So bleibt die Gewichtung der Redaktionen erhalten und keine Quelle drängt die anderen nach unten.
 */
export function mixByRank(sections) {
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

/** Wörter, die in vielen Kölner Meldungen vorkommen und deshalb nichts über die Geschichte sagen. */
const STOP = new Set(
  ('köln kölner kölnerin kölnerinnen kölns polizei jährige jähriger jährigen nach über eine einer einem einen sich wird werden ' +
    'wurde sind haben auch noch jetzt mehr beim unter gegen durch dass neue neuer neues erste ersten jahr jahre jahren heute ' +
    'with from that this have will about after their what')
    .split(' '),
);
const words = (title) => new Set((title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length >= 4 && !STOP.has(w)));
const sharedCount = (a, b) => [...a].filter((w) => b.has(w)).length;

/**
 * Dieselbe Geschichte aus mehreren Quellen wird ein Eintrag: Er bleibt an der Stelle des ersten Auftretens,
 * die weiteren Quellen hängen als `also` daran. Gleich heißt: mindestens zwei markante Wörter gemeinsam.
 */
export function mergeStories(items) {
  const out = [];
  for (const item of items) {
    const w = words(item.title);
    const home = out.find((p) => !p.keys.has(item.source.key) && sharedCount(p.words, w) >= 2);
    if (home) {
      home.entry.also.push({ source: item.source, title: item.title, link: item.link, paid: item.paid });
      home.keys.add(item.source.key);
      if (!home.entry.groups.includes(item.source.group)) home.entry.groups.push(item.source.group);
    } else {
      out.push({ entry: { ...item, also: [], groups: [item.source.group] }, words: w, keys: new Set([item.source.key]) });
    }
  }
  return out.map((p) => p.entry);
}
