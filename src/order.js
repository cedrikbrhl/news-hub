const SKIP = /^\/(autor|raetsel|wordle|redaktion|shoppingwelt)\//;

/** Artikel-IDs einer DuMont-Startseite (KStA, Express) in Seitenreihenfolge, ohne Doppelte. */
export function homeOrder(html, host) {
  const ids = [];
  const re = /href="(?:https:\/\/([^/"]+))?(\/[^"#?]*-(\d{6,8}))"/g;
  for (const [, linkHost, path, id] of html.matchAll(re)) {
    if ((linkHost && linkHost !== host) || SKIP.test(path) || ids.includes(id)) continue;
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

/** Eigene Artikel vor Agenturmeldungen; innerhalb beider bleibt die Reihenfolge. */
export const ownFirst = (items, isAgency) => [...items.filter((a) => !isAgency(a)), ...items.filter(isAgency)];
