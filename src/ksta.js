const SKIP = /^\/(autor|raetsel|wordle)\//;

/** Artikel-IDs der KStA-Startseite in Seitenreihenfolge, ohne Doppelte. */
export function kstaOrder(html) {
  const ids = [];
  const re = /href="(?:https:\/\/www\.ksta\.de)?(\/[^"#?]*-(\d{6,8}))"/g;
  for (const [, path, id] of html.matchAll(re)) {
    if (SKIP.test(path) || ids.includes(id)) continue;
    ids.push(id);
  }
  return ids;
}

/** Erst Feed-Artikel in Startseiten-Reihenfolge, dann mit den neuesten auffüllen. */
export function pickByOrder(items, ids, n) {
  const byId = new Map(items.map((a) => [a.id, a]));
  const picked = ids.map((id) => byId.get(id)).filter(Boolean);
  for (const a of items) {
    if (picked.length >= n) break;
    if (!picked.includes(a)) picked.push(a);
  }
  return picked.slice(0, n);
}
