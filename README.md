# News Hub

(Bis 19.12.2026 hieß die Seite „Zeitungsschau“; Cedrik wollte den Namen „News Hub“. Adresse und Ordner heißen weiter `zeitungsschau`, damit Lesezeichen und Home-Bildschirm-Verknüpfung weiter funktionieren.)

Eine ruhige Handy-Seite mit den Top-Artikeln von Die Zeit, Kölner Stadt-Anzeiger, Der Spiegel, Express und New York Times, den Meldungen von WDR Rheinland, Stadt Köln und Polizei Köln sowie Technik (The Decoder für KI, 9to5Mac für Apple, Fuji Rumors für Fujifilm) und Umwelt (taz Ökologie, Utopia, Klimareporter°, vegconomist für vegane Wirtschaft und Ernährung, Eat this! für vegane Rezepte; seit 19.12.2026 auf Cedriks Wunsch nach mehr Umwelt und veganem Leben). Alles steht in einer Liste, gemischt nach Wichtigkeit (erst der Top-Artikel jeder Quelle, dann jeweils der zweite …), oben filterbar nach Alle, Köln, Welt, Technik und Umwelt. Technik und Umwelt (je Quelle höchstens 5, Eat this! höchstens 3 aus den letzten 14 Tagen, weil der Blog etwa wöchentlich schreibt) erscheinen unter „Alle“ seltener: nur die besten 2 je Quelle, nach jeder 5. Nachricht einer, solange Nachrichten folgen; alle übrigen nur unter ihrem Reiter (Cedriks Wunsch vom 19.12.2026). Bei der taz zählt nur das Ressort „Ökologie“, weil „Öko“ auch Wirtschaft enthält. Dieselbe Geschichte aus mehreren Quellen erscheint nur einmal, mit allen Quellen-Kürzeln; der Link führt zum ersten Artikel (eine „Auch bei“-Zeile gab es bis 19.12.2026, Cedrik brauchte sie nicht) (gleich heißt: mindestens zwei markante Wörter in Dachzeile und Überschrift gemeinsam). Die Liste ist flach wie ein Social-Media-Feed (kein abgesetzter Kasten, nur Trennlinien); am Desktop eine Spalte von höchstens 52rem Breite. Ab 1180 px Breite stehen die Filter links untereinander, rechts eine Spalte „Köln heute“ (beide seit 19.12.2026 auf Cedriks Wunsch am äußeren Fensterrand, die Liste bleibt in der Mitte): Wetter (jetzt, heute, zwei Tage, Sonne), Luftqualität (Europäischer Index mit Feinstaub und Stickstoffdioxid, Daten Open-Meteo) und Rheinpegel Köln (PEGELONLINE, mit Änderung seit gestern). Die Daten kommen mit dem stündlichen Lauf; fällt ein Dienst aus, fehlt nur sein Kasten. Am Handy gibt es die Spalten nicht. Die Filterleiste ist eine schlichte Textzeile mit Linie darunter. Unter der Liste folgt „Weitere Artikel“ (neueste zuerst, höchstens 40): je Quelle die nächsten Artikel bis zur doppelten Menge; doppelte Geschichten werden auch über beide Teile zusammengefasst. Danach endet die Seite mit „Das war alles“, ohne Endlos-Scrollen. Anreißer stehen immer vollständig da. Kürzt ein Feed selbst (Polizei, Fuji Rumors), endet der Text am letzten ganzen Satz; Datumspunkte wie „18. Dezember“ und „z. B.“ zählen nicht als Satzende. Bei 9to5Mac fällt das angehängte „more…“ weg.

Quellen-Besonderheiten: WDR ist ein Atom-Feed, die Aufmacher der Redaktion stehen vorn, Autor „WDR“ wird weggelassen. Stadt Köln: Sammelmeldungen („Ämter und Stadtbezirke“, „Baustellen in den Stadtteilen“) fallen weg, Anreißer aus nur einem Datum auch. 9to5Mac: Podcast-Rückblicke und Deals fallen weg, Bilder klein (?w=240). The Decoder: ohne Bild, weil es nur 2,4-MB-Originale gibt. Fuji Rumors: die Werbezeile „Join Now …“ wird entfernt. Englische Titel bekommen nur bei kurzen Etiketten (1–2 Wörter vor dem Doppelpunkt) eine Dachzeile.
Antippen öffnet den Originalartikel.

- **Aktualisierung:** jede Stunde automatisch, 7 Minuten nach der vollen Stunde (bis 19.12.2026 einmal täglich; Cedrik wollte es „lieber nur stündlich“ statt alle 30 Minuten).
  GitHub startet geplante Läufe manchmal einige Minuten später.
- **Sofort neu laden:** auf GitHub unter „Actions“ → „News Hub stündlich“ → „Run workflow“.
- **Lokal:** `npm install`, dann `npm test` und `npm run build` – die Seite liegt danach in `dist/index.html`.
- **Hinweis:** Bezahlartikel tragen in der Quellenzeile ein graues „Abo“ mit Schloss (bis 19.12.2026 ein „+“ hinter dem Titel). Erkannt bei KStA und Express (Feed), Spiegel (Artikelseite) und Zeit: Die Zeit sperrt Abrufe ihrer Artikelseiten, deshalb gelten nur Texte aus der gedruckten Ausgabe (Adresse zeit.de/JAHR/NUMMER/…) als Abo; Z+-Texte mit normaler Adresse rutschen durch. Die NYT verrät es nicht.
  Fällt eine Quelle aus, steht über der Liste „Gerade nicht erreichbar: …“, der Rest erscheint normal.

## Einmalige Einrichtung bei GitHub

1. Repository öffentlich anlegen (GitHub Pages ist im kostenlosen Konto nur für öffentliche Repositories möglich) und hochladen.
2. Settings → Pages → Source: „GitHub Actions“ wählen. Ohne diesen Schritt schlägt der erste Lauf fehl.
3. Actions → „News Hub stündlich“ → „Run workflow“. Danach ist die Seite unter `https://<konto>.github.io/zeitungsschau/` erreichbar.
4. Am iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Oben rechts gibt es einen runden Neu-laden-Knopf, weil die Homescreen-Ansicht keine Adressleiste hat, und daneben den Hell/Dunkel-Schalter. Der Schalter ist das einzige JavaScript der Seite: Er merkt sich die Wahl im Browser und folgt wieder der Systemeinstellung, wenn man auf deren Farbe zurückschaltet. Ohne JavaScript bleibt er versteckt.

Der Lauf hält sich selbst aktiv (GitHub würde geplante Läufe sonst nach 60 Tagen ohne Aktivität stilllegen).
Sind alle Quellen nicht erreichbar, bleibt die Seite vom Vortag stehen.

Design und Plan: `docs/design.md`, `docs/plan.md`.

Tab-Symbol (Favicon): `static/favicon-32.png` und `favicon-48.png`, verkleinert aus dem Home-Bildschirm-Symbol. Home-Bildschirm-Symbol: `static/apple-touch-icon.png` (seit der Umbenennung „N“ statt „Z“, sonst gleich) (helles „Z“ mit sechs Quellenpunkten; ein dunkler Gegenentwurf vom 19.12.2026 wurde verworfen, Cedrik: „Das alte, danke!“).
