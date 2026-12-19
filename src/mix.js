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
