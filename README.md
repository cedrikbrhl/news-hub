# Zeitungsschau

Eine ruhige Handy-Seite mit den Top-Artikeln von Die Zeit, Kölner Stadt-Anzeiger, Der Spiegel, Express und New York Times sowie den neuesten Meldungen der Polizei Köln. Alles steht in einer Liste, gemischt nach Wichtigkeit (erst der Top-Artikel jeder Quelle, dann jeweils der zweite …), oben filterbar nach Alle, Köln und Welt. Dieselbe Geschichte aus mehreren Quellen erscheint nur einmal, mit allen Quellen-Kürzeln und einer Zeile „Auch bei …“ zum zweiten Artikel (gleich heißt: mindestens zwei markante Wörter in Dachzeile und Überschrift gemeinsam). Am Desktop ab 1000 px Breite zweispaltig.
Antippen öffnet den Originalartikel.

- **Aktualisierung:** täglich automatisch um 06:02 Uhr (im Sommer 07:02 Uhr, weil GitHub in UTC rechnet).
  GitHub startet geplante Läufe manchmal einige Minuten später.
- **Sofort neu laden:** auf GitHub unter „Actions“ → „Zeitungsschau täglich“ → „Run workflow“.
- **Lokal:** `npm install`, dann `npm test` und `npm run build` – die Seite liegt danach in `dist/index.html`.
- **Hinweis:** Das Bezahlartikel-„+“ gibt es bei KStA, Express und Spiegel; Zeit und NYT verraten das nicht.
  Fällt eine Quelle aus, steht über der Liste „Gerade nicht erreichbar: …“, der Rest erscheint normal.

## Einmalige Einrichtung bei GitHub

1. Repository öffentlich anlegen (GitHub Pages ist im kostenlosen Konto nur für öffentliche Repositories möglich) und hochladen.
2. Settings → Pages → Source: „GitHub Actions“ wählen. Ohne diesen Schritt schlägt der erste Lauf fehl.
3. Actions → „Zeitungsschau täglich“ → „Run workflow“. Danach ist die Seite unter `https://<konto>.github.io/zeitungsschau/` erreichbar.
4. Am iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Oben auf der Seite gibt es „Neu laden“, weil die Homescreen-Ansicht keine Adressleiste hat.

Der Lauf hält sich selbst aktiv (GitHub würde geplante Läufe sonst nach 60 Tagen ohne Aktivität stilllegen).
Sind alle Quellen nicht erreichbar, bleibt die Seite vom Vortag stehen.

Design und Plan: `docs/design.md`, `docs/plan.md`.
