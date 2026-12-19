# Zeitungsschau

Eine ruhige Handy-Seite mit den Top-Artikeln von Die Zeit, Kölner Stadt-Anzeiger, Der Spiegel, Express und New York Times, den Meldungen von WDR Rheinland, Stadt Köln und Polizei Köln sowie Themen-Seiten (The Decoder für KI, 9to5Mac für Apple, Fuji Rumors für Fujifilm). Alles steht in einer Liste, gemischt nach Wichtigkeit (erst der Top-Artikel jeder Quelle, dann jeweils der zweite …; Themen-Quellen zuletzt, je höchstens 5), oben filterbar nach Alle, Köln, Welt und Themen. Dieselbe Geschichte aus mehreren Quellen erscheint nur einmal, mit allen Quellen-Kürzeln; der Link führt zum ersten Artikel (eine „Auch bei“-Zeile gab es bis 19.12.2026, Cedrik brauchte sie nicht) (gleich heißt: mindestens zwei markante Wörter in Dachzeile und Überschrift gemeinsam). Die Liste ist flach wie ein Social-Media-Feed (kein abgesetzter Kasten, nur Trennlinien); am Desktop eine Spalte von höchstens 52rem Breite. Die Filterleiste ist eine schlichte Textzeile mit Linie darunter. Unter der Liste folgt „Weitere Artikel“ (neueste zuerst, höchstens 40): je Quelle die nächsten Artikel bis zur doppelten Menge; doppelte Geschichten werden auch über beide Teile zusammengefasst. Danach endet die Seite mit „Das war alles“, ohne Endlos-Scrollen. Anreißer stehen immer vollständig da. Kürzt ein Feed selbst (Polizei, Fuji Rumors), endet der Text am letzten ganzen Satz; Datumspunkte wie „18. Dezember“ und „z. B.“ zählen nicht als Satzende. Bei 9to5Mac fällt das angehängte „more…“ weg.

Quellen-Besonderheiten: WDR ist ein Atom-Feed, die Aufmacher der Redaktion stehen vorn, Autor „WDR“ wird weggelassen. Stadt Köln: Sammelmeldungen („Ämter und Stadtbezirke“, „Baustellen in den Stadtteilen“) fallen weg, Anreißer aus nur einem Datum auch. 9to5Mac: Podcast-Rückblicke und Deals fallen weg, Bilder klein (?w=240). The Decoder: ohne Bild, weil es nur 2,4-MB-Originale gibt. Fuji Rumors: die Werbezeile „Join Now …“ wird entfernt. Englische Titel bekommen nur bei kurzen Etiketten (1–2 Wörter vor dem Doppelpunkt) eine Dachzeile.
Antippen öffnet den Originalartikel.

- **Aktualisierung:** jede Stunde automatisch, 7 Minuten nach der vollen Stunde (bis 19.12.2026 einmal täglich; Cedrik wollte es „lieber nur stündlich“ statt alle 30 Minuten).
  GitHub startet geplante Läufe manchmal einige Minuten später.
- **Sofort neu laden:** auf GitHub unter „Actions“ → „Zeitungsschau täglich“ → „Run workflow“.
- **Lokal:** `npm install`, dann `npm test` und `npm run build` – die Seite liegt danach in `dist/index.html`.
- **Hinweis:** Bezahlartikel tragen in der Quellenzeile ein graues „Abo“ mit Schloss (bis 19.12.2026 ein „+“ hinter dem Titel). Erkannt bei KStA und Express (Feed), Spiegel (Artikelseite) und Zeit: Die Zeit sperrt Abrufe ihrer Artikelseiten, deshalb gelten nur Texte aus der gedruckten Ausgabe (Adresse zeit.de/JAHR/NUMMER/…) als Abo; Z+-Texte mit normaler Adresse rutschen durch. Die NYT verrät es nicht.
  Fällt eine Quelle aus, steht über der Liste „Gerade nicht erreichbar: …“, der Rest erscheint normal.

## Einmalige Einrichtung bei GitHub

1. Repository öffentlich anlegen (GitHub Pages ist im kostenlosen Konto nur für öffentliche Repositories möglich) und hochladen.
2. Settings → Pages → Source: „GitHub Actions“ wählen. Ohne diesen Schritt schlägt der erste Lauf fehl.
3. Actions → „Zeitungsschau täglich“ → „Run workflow“. Danach ist die Seite unter `https://<konto>.github.io/zeitungsschau/` erreichbar.
4. Am iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Oben rechts gibt es einen runden Neu-laden-Knopf, weil die Homescreen-Ansicht keine Adressleiste hat, und daneben den Hell/Dunkel-Schalter. Der Schalter ist das einzige JavaScript der Seite: Er merkt sich die Wahl im Browser und folgt wieder der Systemeinstellung, wenn man auf deren Farbe zurückschaltet. Ohne JavaScript bleibt er versteckt.

Der Lauf hält sich selbst aktiv (GitHub würde geplante Läufe sonst nach 60 Tagen ohne Aktivität stilllegen).
Sind alle Quellen nicht erreichbar, bleibt die Seite vom Vortag stehen.

Design und Plan: `docs/design.md`, `docs/plan.md`.

Tab-Symbol (Favicon): `static/favicon-32.png` und `favicon-48.png`, verkleinert aus dem Home-Bildschirm-Symbol. Home-Bildschirm-Symbol: `static/apple-touch-icon.png` (helles „Z“ mit sechs Quellenpunkten; ein dunkler Gegenentwurf vom 19.12.2026 wurde verworfen, Cedrik: „Das alte, danke!“).
