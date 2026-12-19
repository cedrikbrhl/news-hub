# Zeitungsschau – Design (2026-12-19)

## Wozu
Eine ruhige, werbefreie Seite fürs Handy, die einmal am Tag die wichtigsten Artikel aus
DIE ZEIT, Kölner Stadt-Anzeiger, DER SPIEGEL und New York Times zeigt. Morgens in wenigen
Minuten wissen, was los ist, ohne vier Seiten zu besuchen. Antippen öffnet den Originalartikel.

## Ziele / Nicht-Ziele
- Ziel: pro Zeitung die ~8 Top-Artikel, so wie die Redaktion sie gewichtet.
- Ziel: täglich automatisch aktualisiert, unabhängig vom Mac, feste Adresse im Handy-Browser.
- Nicht-Ziel: Volltexte anzeigen (rechtlich/technisch nicht möglich), KI-Zusammenfassungen
  (Variante B, evtl. später), Login, Personalisierung.
- Anti-Ziel: Seite wird unruhig, langsam oder bricht still ab, wenn ein Feed ausfällt.

## Ansätze
- **A (gewählt):** Top-Artikel je Zeitung aus offiziellen RSS-Feeds, statisch erzeugt. Einfach, robust, kostenlos.
- B: KI-Tagesbriefing über alle vier Zeitungen (Themen gebündelt, zusammengefasst). Schöner, aber
  braucht täglichen Claude-Lauf, störanfälliger. Vom Nutzer zurückgestellt.

## Quellen (getestet 19.12.2026)
- ZEIT: https://newsfeed.zeit.de/index (Startseite, ~15 Items, Bild + Teaser)
- SPIEGEL: https://www.spiegel.de/index.rss (Startseite, Reihenfolge = Gewichtung)
- NYT: https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml (Top Stories, Bild via media:content)
- KStA: Feed https://feed.ksta.de/feed/rss/index.rss ist chronologisch („Alle Artikel“, mit
  `content-restriction` free/paid). Reihenfolge daher von https://www.ksta.de/ (Artikel-Links in
  Seitenreihenfolge, ohne /autor/, /raetsel/, /wordle/), per Artikel-ID mit Feed verknüpft;
  auffüllen mit neuesten Feed-Artikeln.

## Seite
- Kopf: Datum + „aktualisiert HH:MM“; Sprungleiste Zeit · KStA · Spiegel · NYT (bleibt oben stehen).
- Je Zeitung ein Abschnitt mit 8 Karten: kleines Bild, Überschrift, 2 Zeilen Teaser.
- „+“-Marke bei Bezahlartikeln, wo der Feed es verrät (derzeit nur KStA).
- Tippen öffnet Original in neuem Tab. Serifenschrift, viel Weißraum, Hell/Dunkel nach System.
- Fällt ein Feed aus: Abschnitt zeigt kurzen Hinweis, Rest der Seite bleibt.
- Eine statische HTML-Datei, kein JavaScript nötig, Bilder direkt von den Verlagsservern.

## Betrieb
- Node-Skript erzeugt `index.html`; GitHub Actions führt es täglich ~6:00 (Köln) aus und
  veröffentlicht per GitHub Pages. Braucht ein (kostenloses) GitHub-Konto des Nutzers.

## Dem Bauenden überlassen
Feinheiten von Typografie/Farben, Parser-Details, Tests.
