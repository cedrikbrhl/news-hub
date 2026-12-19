# Zeitungsschau v2 – gemischte Liste (2026-12-19)

Von Cedrik freigegeben: Vorschläge 1–8 („Ja, alles umsetzen“), dazu Express und Polizei Köln,
Autor und Datum, gemischte Liste mit Filter („Ja, gemischt mit Alle/Köln/Welt“).

## Wozu
Eine Liste statt sechs Abschnitten: morgens von oben nach unten lesen, das Wichtigste jeder Quelle zuerst.

## Approaches
- **Gemischt nach Rang (gewählt):** Runde 1 = Top-Artikel jeder Quelle, Runde 2 = jeweils der zweite usw.
  Wichtigkeit bleibt erhalten, keine Quelle dominiert.
- Gemischt nach Zeit: verworfen, Polizei- und Express-Kurzmeldungen spülen Wichtiges weg.
- Abschnitte je Quelle (bisher): bei sechs Quellen zu lang, Leiste passt nicht mehr.

## Quellen und Gruppen
| Quelle | Gruppe | Anzahl | Reihenfolge |
|---|---|---|---|
| Zeit | Welt | 8 | Feed, eigene Artikel vor dpa-Meldungen (`/news/`) |
| Spiegel | Welt | 8 | Feed (Startseite); Spiegel+ aus Artikelseite (`isAccessibleForFree`) |
| NYT | Welt | 8 | Feed |
| KStA | Köln | 8 | Startseite, sonst Feed |
| Express | Köln | 8 | Startseite https://www.express.de/, Feed https://feed.express.de/feed/rss/index.rss |
| Polizei Köln | Köln | max. 5, nur letzte 24 h | Feed https://www.presseportal.de/rss/dienststelle_12415.rss2, neueste zuerst |

- Shopping-Anzeigen (`/shoppingwelt/`) und Redaktions-Eigenwerbung (`/redaktion/`) fliegen raus (KStA, Express).
- Links, die nur auf eine Startseite zeigen (z. B. `zeit.de/index`), fliegen raus.
- Polizei: Präfix „POL-K: 261218-6-K“ und „Köln (ots) - “ werden entfernt. Keine Meldung in 24 h ist kein Fehler.

## Seite
- Kopf wie bisher; darunter feste Leiste mit Filter **Alle · Köln · Welt** (ohne JavaScript, per CSS).
- Jeder Eintrag: Zeile mit farbigem Quellen-Kürzel, Autor (falls vorhanden), Uhrzeit; darunter
  Dachzeile (Teil vor dem ersten „: “, wenn kurz) klein über der Überschrift; Bild rechts daneben;
  Anreißer über volle Breite, drei Zeilen; „+“ bei Bezahlartikeln (KStA, Express, Spiegel).
- Zeitangabe absolut statt „vor 3 Std.“ (die Seite wird nur morgens gebaut, eine relative Angabe wäre beim
  Lesen falsch): „06:15“ heute, „gestern 21:40“, sonst „17. Dez.“.
- Keine Silbentrennung in Überschriften; NYT-Einträge mit `lang="en"`.
- Gelesene Einträge (besucht) erscheinen blasser.
- Artikel öffnen im selben Fenster (Rücksprung vom Homescreen).
- Ausgefallene Quellen: eine Zeile „Gerade nicht erreichbar: …“ über der Liste.
- Eigenes Homescreen-Symbol (apple-touch-icon).

## Nicht-Ziele
Doppelte Geschichten zusammenfassen (später), zweiter Lauf am Abend, „neu seit gestern“.

## Dem Bauenden überlassen
Farben der Quellen-Kürzel, genaue Abstände, Länge der Dachzeile (Regel: höchstens 40 Zeichen).
