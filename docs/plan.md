# Zeitungsschau Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Statische, werbefreie Handy-Seite mit den ~8 Top-Artikeln von ZEIT, KStA, SPIEGEL und NYT, täglich neu erzeugt.

**Architecture:** Ein Node-Skript lädt vier RSS-Feeds (KStA zusätzlich die Startseite für die Reihenfolge), normalisiert sie zu Artikel-Objekten und rendert eine einzige `dist/index.html` ohne JavaScript. GitHub Actions führt das täglich aus und veröffentlicht per GitHub Pages.

**Tech Stack:** Node 22 (eingebautes `fetch`, `node:test`), `fast-xml-parser`, GitHub Actions + Pages.

**Spec:** `docs/design.md`

## Global Constraints
- Quellen-URLs exakt wie in `docs/design.md` (ZEIT `https://newsfeed.zeit.de/index`, SPIEGEL `https://www.spiegel.de/index.rss`, NYT `https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml`, KStA-Feed `https://feed.ksta.de/feed/rss/index.rss`, KStA-Startseite `https://www.ksta.de/`).
- 8 Artikel je Zeitung; Reihenfolge der Abschnitte: Zeit · KStA · Spiegel · NYT.
- Kein clientseitiges JavaScript; System-Hell/Dunkel per `prefers-color-scheme`; Serifenschrift; Links mit `target="_blank" rel="noopener"`.
- Ein ausgefallener Feed darf den Build nicht abbrechen.
- Deutsche Oberfläche (Datum „Samstag, 19. Dezember“, „aktualisiert 06:02“, Zeitzone Europe/Berlin).

## Review Focus
1. Feed nicht erreichbar / Timeout (15 s) / kaputtes XML → Abschnitt zeigt „Gerade nicht erreichbar.“, übrige Abschnitte normal, Exit-Code 0.
2. Titel/Teaser mit HTML oder Entities (ZEIT `content:encoded` mit `<img>`, `&quot;`) → als reiner Text, escaped; nie rohes HTML im Ergebnis.
3. Artikel ohne Bild → Karte ohne Bildplatz, kein kaputtes `<img>`.
4. Leerer Teaser (ZEIT „Wetterbericht“) → keine leere Teaserzeile.
5. Doppelte Links im Feed → nur einmal angezeigt.

---

### Task 1: Feed-Parser

**Files:**
- Create: `package.json` (type module, script `test: node --test`, `build: node src/build.js`, dep `fast-xml-parser`)
- Create: `src/feeds.js`
- Test: `test/feeds.test.js`, Fixtures `test/fixtures/{zeit,spiegel,nyt,ksta}.xml` (aus echten Feeds vom 19.12.2026 gekürzt auf je ~10 Items)

**Interfaces:**
- Produces: `parseFeed(xml: string) -> Article[]`, `Article = { id: string, title: string, link: string, teaser: string, image: string|null, paid: boolean|null }`. `id` = guid oder Link; bei KStA die Ziffernfolge am Ende des Links. `paid` nur aus KStA `category[domain*=content-restriction]` (`paid`→true, `free`→false), sonst `null`. Bild aus `enclosure@url`, sonst `media:content@url`, sonst null. Teaser = `description`, HTML-Tags entfernt, Entities dekodiert, getrimmt.
- Produces: `cleanText(s: string) -> string`, `dedupe(items: Article[]) -> Article[]` (nach `link` ohne `#ref=…`).

- [ ] Tests: je Fixture ≥8 Artikel; erstes ZEIT-Item hat Titel „Krankenkassenreform: …“ und Bild-URL `img.zeit.de`; KStA-Item `paid === false`, ID `1444153`; NYT-Item hat Bild aus `media:content`; `cleanText('<a>x</a> &quot;y&quot;') === 'x "y"'`; Item mit leerer description → `teaser === ''`; `dedupe` entfernt Duplikat mit `#ref=rss`-Variante.
- [ ] Test laufen lassen → FAIL. Implementieren. `npm test` → PASS. Commit.

### Task 2: KStA-Reihenfolge

**Files:** Create `src/ksta.js`; Test `test/ksta.test.js`, Fixture `test/fixtures/ksta_home.html` (gekürzte Startseite).

**Interfaces:**
- Consumes: `Article` aus Task 1.
- Produces: `kstaOrder(html: string) -> string[]` (Artikel-IDs in Seitenreihenfolge, eindeutig; nur `href="/…-<6–8 Ziffern>"`, ausgenommen Pfade `/autor/`, `/raetsel/`, `/wordle/`); `pickByOrder(items: Article[], ids: string[], n: number) -> Article[]` (erst Treffer in ID-Reihenfolge, dann mit neuesten Feed-Items auffüllen, ohne Duplikate).

- [ ] Tests: `kstaOrder` auf Fixture beginnt mit `1443765`, enthält kein Autor-/Rätsel-ID; `pickByOrder` mit 2 Treffern + n=4 liefert 2 Treffer zuerst, dann 2 Feed-Items; leere `ids` → erste n Feed-Items.
- [ ] FAIL → implementieren → PASS → Commit.

### Task 3: Seite rendern

**Files:** Create `src/render.js`; Test `test/render.test.js`.

**Interfaces:**
- Produces: `renderPage({ sections: Section[], updatedAt: Date }) -> string`, `Section = { key: 'zeit'|'ksta'|'spiegel'|'nyt', name: string, articles: Article[], error: boolean }`.
- Aufbau: `<header>` mit Datum (de-DE, Europe/Berlin) und „aktualisiert HH:MM“; `<nav>` sticky mit Ankern `#zeit` usw.; je Abschnitt `<section id=key>` mit `<h2>name</h2>` und `<a class=card>` (Bild `loading=lazy` 88×88 object-fit cover, Titel, Teaser auf 2 Zeilen via `-webkit-line-clamp`, „+“-Marke bei `paid===true`). `error` → `<p>Gerade nicht erreichbar.</p>`. Meta viewport, `theme-color`, `apple-mobile-web-app-capable`, Inline-CSS, max-width ~680px.

- [ ] Tests: Titel `<b>&` erscheint escaped (`&lt;b&gt;&amp;`); Artikel ohne Bild erzeugt kein `<img`; leerer Teaser erzeugt kein Teaser-Element; `paid:true` erzeugt Marke `+`, `null` nicht; `error:true` zeigt „Gerade nicht erreichbar.“; Ausgabe enthält kein `<script`; Datum 19.12.2026 05:02 UTC → „Samstag, 19. Dezember“ und „06:02“.
- [ ] FAIL → implementieren → PASS → Commit.

### Task 4: Build-Skript

**Files:** Create `src/build.js`; Test `test/build.test.js`.

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `buildSections(fetchText: (url) => Promise<string>) -> Promise<Section[]>` (pro Quelle eigenes try/catch, 8 Artikel, `dedupe`); CLI: schreibt `dist/index.html`, Exit 0. `fetchText` real = `fetch` mit Browser-User-Agent und `AbortSignal.timeout(15000)`, wirft bei Status ≠ 200.

- [ ] Tests: mit Fake-`fetchText` aus Fixtures → 4 Abschnitte in Reihenfolge zeit, ksta, spiegel, nyt, je 8 Artikel; Fake, das für NYT wirft → nyt `error:true`, andere ok.
- [ ] FAIL → implementieren → PASS.
- [ ] `npm run build` gegen echte Feeds; `dist/index.html` im Browser bei 375 px prüfen (kein waagerechtes Scrollen, Bilder da, Links öffnen Original, Dunkelmodus). Commit.

### Task 5: Tägliche Veröffentlichung

**Files:** Create `.github/workflows/daily.yml`, `.gitignore` (`node_modules`, `dist`), `README.md` (kurz: was, wo, wie manuell anstoßen).

- Auslöser: `schedule: cron '2 5 * * *'` (06:02 Winterzeit, 07:02 Sommerzeit — im README vermerken), `workflow_dispatch`, `push` auf `main`.
- Job: checkout, setup-node 22, `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact` (path `dist`), `actions/deploy-pages`; Permissions `pages: write`, `id-token: write`.
- [ ] YAML lokal prüfen (parst, Pfade stimmen). Commit.
- [ ] Mit Cedriks GitHub-Konto: Repo anlegen, pushen, Pages-Quelle „GitHub Actions“, Lauf manuell starten, Live-URL am Handy-Format prüfen.
