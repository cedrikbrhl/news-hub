# Zeitungsschau v2 Implementation Plan

> Inline ausgeführt (superpowers:executing-plans), TDD je Schritt.

**Goal:** Sechs Quellen in einer nach Rang gemischten Liste mit Filter Alle/Köln/Welt, Autor, Zeit, Dachzeile.
**Architecture:** Wie v1: Node-Skript baut statisches HTML; neu `src/mix.js` (Mischen), Startseiten-Reihenfolge allgemein für DuMont-Seiten.
**Tech Stack:** Node 22, fast-xml-parser, node:test.
**Spec:** docs/design-v2.md

## Global Constraints
- Kein JavaScript auf der Seite; Filter per `:has()` und Radio-Knöpfen.
- Gruppen: Köln = ksta, express, polizei; Welt = zeit, spiegel, nyt.
- Je Quelle 8, Polizei höchstens 5 aus den letzten 24 h.
- Alle Texte escaped; Links nur http(s).

## Review Focus
1. Quelle mit 0 Polizei-Meldungen in 24 h → kein Fehlerhinweis, Rest normal.
2. Spiegel-Artikelseite nicht erreichbar → paid bleibt null, Spiegel trotzdem da.
3. Titel mit Doppelpunkt in Anführungszeichen oder sehr langem Vorspann → keine kaputte Dachzeile.
4. Filter „Köln“ bei ausgefallenem KStA → Liste zeigt Express/Polizei, keine leere Karte ohne Hinweis.
5. Ungültiges oder fehlendes Datum → keine Zeitangabe statt „Invalid Date“.

### Task 1: Feeds – Autor, Datum, Aufräumen
Files: src/feeds.js, test/feeds.test.js
- Article bekommt `author` (string|null) und `date` (ISO-String|null).
- Autor aus `dc:creator`: Zeit „DIE ZEIT: Ressort - Name“ → „Name“ (leer → null); Kürzel in Klammern am Ende weg.
- Express-Links bekommen die Ziffern-ID wie KStA.
- Polizei: „POL-K: 261218-6-K “ aus Titel, „Köln (ots) - “ aus Anreißer entfernen.
- Startseiten-Links (`/`, `/index`) fallen raus.
- `skipAds(items)`: ohne `/shoppingwelt/` und `/redaktion/`.
- `paidFromPage(html) -> true|false|null` aus `"isAccessibleForFree"`.
Tests: je Regel ein Test mit Fixture-Werten.

### Task 2: Reihenfolge
Files: src/ksta.js → src/order.js, test/order.test.js
- `homeOrder(html, host)` ersetzt `kstaOrder`; überspringt autor, raetsel, wordle, redaktion, shoppingwelt.
- `ownFirst(items, isAgency)`: eigene Artikel vor Agenturmeldungen, sonst Reihenfolge stabil.
Tests: Express-Startseite (Fixture) → IDs in Seitenreihenfolge ohne Doppelte/Redaktion/Shopping; Zeit ohne /news/ zuerst.

### Task 3: Build
Files: src/build.js, test/build.test.js
- SOURCES mit `group`, sechs Quellen; `buildSections(fetchText, now)`.
- Spiegel: Artikelseiten der Top 8 laden, `paid` setzen, Fehler → null.
- Polizei: nur `date` ≥ now − 24 h, höchstens 5; leer ist kein Fehler.
Tests: sechs Quellen in Reihenfolge; Polizei-Filter; Spiegel paid aus Fake-Seite; Spiegel-Seitenfehler; KStA/Express ohne Shopping.

### Task 4: Mischen und Seite
Files: src/mix.js, src/render.js, test/mix.test.js, test/render.test.js, static/apple-touch-icon.png, .github/workflows/daily.yml
- `mixByRank(sections)` → Liste, Runde für Runde in Quellen-Reihenfolge, mit `source` je Eintrag.
- `splitKicker(title)` → `{kicker, title}`; nur wenn Vorspann ≤ 40 Zeichen, kein offenes Anführungszeichen.
- `formatWhen(date, now)` → „06:15“ / „gestern 21:40“ / „17. Dez.“ / '' bei ungültig.
- Seite: Filter-Radios, `data-g` je Eintrag, Meta-Zeile, Dachzeile, `lang="en"` für NYT, „+“ mit aria-hidden,
  kein target=_blank, Ausfallzeile, apple-touch-icon; Build kopiert static/ nach dist/.
Tests: je Regel; kein `<script`.

### Abschluss
`npm test` grün, `npm run build` live, Handy-Breite hell/dunkel ansehen, frischer Reviewer, Fixes, merge main, push.
