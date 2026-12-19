# Zeitungsschau

Eine ruhige Handy-Seite mit den Top-Artikeln von Die Zeit, Kölner Stadt-Anzeiger, Der Spiegel und New York Times.
Antippen öffnet den Originalartikel.

- **Aktualisierung:** täglich automatisch um 06:02 Uhr (im Sommer 07:02 Uhr, weil GitHub in UTC rechnet).
  GitHub startet geplante Läufe manchmal einige Minuten später.
- **Sofort neu laden:** auf GitHub unter „Actions“ → „Zeitungsschau täglich“ → „Run workflow“.
- **Lokal:** `npm install`, dann `npm test` und `npm run build` – die Seite liegt danach in `dist/index.html`.
- **Hinweis:** Ein Bezahlartikel-„+“ gibt es nur beim KStA; die anderen Feeds verraten das nicht.
  Fällt eine Zeitung aus, steht dort „Gerade nicht erreichbar.“, der Rest erscheint normal.

Design und Plan: `docs/design.md`, `docs/plan.md`.
