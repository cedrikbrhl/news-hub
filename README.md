# News Hub

(Bis 19.12.2026 hieß die Seite „Zeitungsschau“; Cedrik wollte den Namen „News Hub“. Seit 19.12.2026 heißt auch das Repository `news-hub`, die Seite liegt unter https://cedrikbrhl.github.io/news-hub/. Die alte Adresse …/zeitungsschau/ leitet über ein eigenes kleines Repository `cedrikbrhl/zeitungsschau` dorthin weiter. Nur der lokale Ordner heißt noch `zeitungsschau`.)

Eine ruhige Handy-Seite mit den Top-Artikeln von Die Zeit, Kölner Stadt-Anzeiger, Der Spiegel, Express, New York Times, Süddeutscher Zeitung und Welt (SZ und Welt seit 19.12.2026, damit dieselbe Geschichte öfter aus mehreren Blickwinkeln erscheint; SZ Plus und WELTplus erkennt die Seite an der Artikelseite. Die FAZ war auch gewünscht, sperrt aber Abrufe von GitHubs Servern mit HTTP 302; die Welt ersetzt sie. Die NZZ wurde geprüft und verworfen: Feed ohne Bilder, jeder Artikel als Abo markiert, viel Schweiz), den Meldungen von WDR Rheinland, Stadt Köln und Polizei Köln sowie Technik (The Decoder für KI, 9to5Mac für Apple, Fuji Rumors für Fujifilm) und Umwelt (taz Ökologie, Utopia, Klimareporter°, vegconomist für vegane Wirtschaft und Ernährung, Eat this! für vegane Rezepte; seit 19.12.2026 auf Cedriks Wunsch nach mehr Umwelt und veganem Leben). Alles steht in einer Liste, gemischt nach Wichtigkeit (erst der Top-Artikel jeder Quelle, dann jeweils der zweite …), oben filterbar nach Alle, Köln, Welt, Technik und Umwelt. Technik und Umwelt (je Quelle höchstens 5, Eat this! höchstens 3 aus den letzten 14 Tagen, weil der Blog etwa wöchentlich schreibt) erscheinen unter „Alle“ seltener: nur die besten 2 je Quelle, nach jeder 5. Nachricht einer, solange Nachrichten folgen; alle übrigen nur unter ihrem Reiter (Cedriks Wunsch vom 19.12.2026). Bei der taz zählt nur das Ressort „Ökologie“, weil „Öko“ auch Wirtschaft enthält. Dieselbe Geschichte aus mehreren Quellen erscheint nur einmal, mit allen Quellen-Kürzeln; der Link führt zum ersten Artikel (eine „Auch bei“-Zeile gab es bis 19.12.2026, Cedrik brauchte sie nicht) (gleich heißt: mindestens zwei markante Wörter in Dachzeile und Überschrift gemeinsam). Die Liste ist flach wie ein Social-Media-Feed (kein abgesetzter Kasten, nur Trennlinien); am Desktop eine Spalte von höchstens 52rem Breite. Ab 1180 px Breite stehen die Filter links untereinander, rechts eine Spalte „Köln heute“ (beide seit 19.12.2026 auf Cedriks Wunsch am äußeren Fensterrand, die Liste bleibt in der Mitte): Wetter (jetzt, heute, zwei Tage, Sonne), Luftqualität (Europäischer Index mit Feinstaub und Stickstoffdioxid, Daten Open-Meteo) und Rheinpegel Köln (PEGELONLINE, mit Änderung seit gestern). Seit 19.12.2026 (Cedrik wollte die Leiste übersichtlicher) ist sie ein ruhiger Block: oben Temperatur und Wetter, darunter eine Tabelle für heute und zwei Tage, dann je eine Zeile für Luftqualität (mit Index, Feinstaub und Stickstoffdioxid als kleine Zeile darunter; Cedrik wollte die Details sichtbar behalten) und Rhein (Stand „normal“ wird nicht extra genannt). Die Daten kommen mit dem stündlichen Lauf; fällt ein Dienst aus, fehlt nur sein Kasten. Am Handy gibt es die Spalten nicht. Die Filterleiste ist eine schlichte Textzeile mit Linie darunter. Unter der Liste folgt „Weitere Artikel“ (neueste zuerst, höchstens 40): je Quelle die nächsten Artikel bis zur doppelten Menge; doppelte Geschichten werden auch über beide Teile zusammengefasst. Danach endet die Seite mit „Das war alles“, ohne Endlos-Scrollen. Anreißer stehen immer vollständig da. Kürzt ein Feed selbst (Polizei, Fuji Rumors), endet der Text am letzten ganzen Satz; Datumspunkte wie „18. Dezember“ und „z. B.“ zählen nicht als Satzende. Bei 9to5Mac fällt das angehängte „more…“ weg.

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
3. Actions → „News Hub stündlich“ → „Run workflow“. Danach ist die Seite unter `https://<konto>.github.io/news-hub/` erreichbar.
4. Am iPhone in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Oben rechts gibt es einen runden Neu-laden-Knopf, weil die Homescreen-Ansicht keine Adressleiste hat, und daneben den Hell/Dunkel-Schalter. Der Schalter ist das einzige JavaScript der Seite: Er merkt sich die Wahl im Browser und folgt wieder der Systemeinstellung, wenn man auf deren Farbe zurückschaltet. Ohne JavaScript bleibt er versteckt.

Der Lauf hält sich selbst aktiv (GitHub würde geplante Läufe sonst nach 60 Tagen ohne Aktivität stilllegen).
Sind alle Quellen nicht erreichbar, bleibt die Seite vom Vortag stehen.

Design und Plan: `docs/design.md`, `docs/plan.md`.

Tab-Symbol (Favicon): `static/favicon-32.png` und `favicon-48.png` (helles N, unverändert). Home-Bildschirm-Symbol seit 21.12.2026: `static/apple-touch-icon-dunkel.png`, helles N mit sechs Quellenpunkten auf dunklem Grund. Grund: Im transparenten iPhone-Modus wirkte das dunkle N auf hellem Grund schwächer als die anderen Icons (Cedrik, 21.12.2026). Das bisherige helle Symbol liegt in `docs/apple-touch-icon-hell-bis-2026-12-21.png`; erzeugt mit Iowan Old Style Bold über Pillow.

**Seit 19.12.2026:** Am Handy und Tablet zeigt der Kopf ein kleines Wetter-Symbol mit Temperatur (Köln). Am breiten Bildschirm hat die linke Leiste die Überschriften „Rubriken“ und „Quellen“; jede Quelle lässt sich dort einzeln filtern (reines CSS mit `:has()`, wie die Reiter). Die Farbpunkte im Kopf sind kleiner und blasser und fehlen am breiten Bildschirm. Dort stehen zuerst die sieben Zeitungen (`paper: true` in `SOURCES`), der Rest klappt mit „Mehr anzeigen“ auf (Checkbox, kein JavaScript).

**Seit 20.12.2026:** Am Handy wechselt ein Wisch über die Artikelliste die Rubrik (nach links: nächste, nach rechts: vorige; kein Umlauf). Kurze oder eher senkrechte Bewegungen und Wischer vom Bildschirmrand (iOS „zurück“) zählen nicht; bei gewählter Quelle passiert nichts. Danach springt die Liste nach oben und der Reiter wird sichtbar; eine sanfte Einblendung (12 px, 0,28 s; seit Cedriks Rückmeldung „das Bild hüpft“ weicher, und die Seite kann nicht mehr seitlich verrutschen) nur ohne „Bewegung reduzieren“. Der graue Hover-Hintergrund der Einträge gilt nur mit Maus (`@media (hover:hover)`); am Handy blieb er beim Scrollen hängen. Lange Webadressen in Anreißern (Polizei-Nachträge) brechen um (`overflow-wrap:anywhere`), die Seite ist seitlich gesperrt (`overflow-x:clip`) und die Liste lässt seitliche Fingerbewegungen dem Wischen (`touch-action:pan-y pinch-zoom`); vorher verschob sich die Seite am iPhone beim Wischen um 20 px. Überschriften trennen lange Wörter (`hyphens:auto`, Sprache aus `lang`) und verteilen ihre Zeilen gleichmäßig (`text-wrap:balance`, Cedriks Wunsch vom 20.12.2026); Anreißer bleiben ungetrennt, weil Safari dort fast jede Zeile trennte.

**Lebendiger (20.12.2026, Cedrik: „Alle umsetzen“):** „Neu“-Kennzeichen und „N neu seit deinem letzten Besuch“ (gemerkt wird, welche Artikel beim vorigen Besuch zu sehen waren; ein Besuch endet nach 30 Minuten Pause), große Bilder im Wechsel je Reiter (erste Meldung mit Bild, danach frühestens nach vier normalen; `bigPlan`), „In N Quellen“ ab drei Quellen, Lesezeichen mit Reiter „Gemerkt“ (bis 100, als Kopie gespeichert, bleibt also nach dem Verschwinden aus dem Feed), „vor N Min.“ in der ersten Stunde. Alles nur im Browser (`src/live.js`, localStorage), nichts wird verschickt. Auf Cedriks Wunsch (20.12.2026) sitzt „Merken“ in einer Aktionszeile unter dem Anreißer, und „Gemerkt“ ist ein Lesezeichen fest am rechten Rand der Rubrikleiste (scrollt nicht mit; in der breiten Ansicht eine eigene Zeile unter den Rubriken).

App-Anmutung (20.12.2026, Cedrik: „Reddit und News App etwas vermischen“, erst „gerne mal testen“, dann „Mach das gerne so als Hauptseite!“): fette Überschriften ohne Serifen, großes Datum, gefüllte Rubrik-Knöpfe und am Handy eine Leiste unten (Heute, Gemerkt, Köln heute, Quellen). Ein Wechsel über die Leiste springt an den Seitenanfang (`src/bar.js`). In der Home-Bildschirm-App hat die Leiste seitlich denselben Abstand wie unten und ist etwas höher, damit sie zur Bildschirmrundung passt; gerechnet wird über `env(safe-area-inset-bottom)`, weil iOS die App ohne Manifest nicht als `standalone` meldet. Die frühere Testadresse `/test/` leitet auf die Hauptseite weiter. Achtung: Regeln für die obere Leiste nie auf jedes `nav` schreiben, sonst verliert die Leiste unten ihre feste Position (Fehler vom 20.12.2026 auf „Köln heute“ und „Quellen“).

**Ausfälle (seit 19.12.2026):** Ein Feed, der nicht antwortet, wird nach 5 s noch einmal geladen. Scheitert auch das, nimmt der Bau die Artikel dieser Quelle aus dem letzten Lauf (`https://cedrikbrhl.github.io/news-hub/data.json`, wird bei jedem Bau neu geschrieben), sofern sie jünger als das Alterslimit der Quelle sind. Sammel-Überblicke (`isRoundup` in `src/mix.js`) werden nie zusammengefasst.

Nachrangige Quellen (`LAST` in `src/mix.js`, 20.12.2026, Cedrik: „Express nicht als erste Quelle nehmen, die anderen bevorzugen“): Express steht in jeder Runde des Mischens hinten; berichten andere Quellen dieselbe Geschichte, führt eine von ihnen, Express steht unter „Auch bei“.

## App am iPhone (seit 20.12.2026)

- `static/manifest.webmanifest` legt fest, dass alles unter /news-hub/ zur App gehört (start_url und scope `./`). So erscheint in der Home-Bildschirm-App keine Browser-Leiste mehr, auch wenn ein Icon von einer Unterseite gespeichert wurde.
- `static/sw.js` ist ein Zwischenspeicher: Seiten kommen immer zuerst frisch aus dem Netz. Nur ohne Netz (oder nach mehr als 4 Sekunden Wartezeit) erscheint der zuletzt gespeicherte Stand. Artikel und Bilder anderer Seiten fasst er nicht an. Getestet in `test/offline.test.js`.
- Überschriften nutzen `text-wrap:pretty` statt `balance`: Die Zeilen werden gefüllt, nur ein einzelnes Schlusswort wird vermieden.

## Reihenfolge der Quellen bei gemeinsamen Geschichten (seit 20.12.2026)

KStA zuerst (immer kostenlos), dann Welt, dann Zeit, dann alle übrigen, Express zuletzt (`rank` in `src/mix.js`). Das gilt für die Hauptquelle und die Zeile „Auch bei“. Die Quellen-Liste bleibt alphabetisch.

## Top-Geschichten und „Weniger davon“ (seit 20.12.2026, nach dem Vorbild von Apple News)

- **Top-Geschichten:** Über dem Feed unter „Alle“ stehen bis zu 5 Geschichten aus mindestens 3 Quellen, die mit den meisten Quellen zuerst (`topStories` in `src/mix.js`, auch aus „Weitere Artikel“). Unter zwei Geschichten gibt es keinen Block. Unter „Alle“ erscheinen sie nicht doppelt (`data-top`), in den anderen Reitern stehen sie an ihrem normalen Platz. Achtung: Das Feld `top` der WDR-Meldungen ist etwas anderes (WDR-Hervorhebung), deshalb heißt die Markierung `inTop`.
- **Weniger davon:** Jede Kachel hat ein Menü (⋯) mit „Weniger von <Quelle>“. Danach bleibt von dieser Quelle nur jede dritte Einzelmeldung stehen (`lessPlan` in `src/live.js`). Geschichten mehrerer Quellen bleiben immer. Das gilt nur in den Heute-Reitern und wird nur im Browser gespeichert (`nh-less`). Zurück geht es im selben Menü („Wieder normal: …“) oder im Quellen-Tab („Wieder alle normal anzeigen“).

## Bitcoin, Krypto-News und ohne Fußball (seit 20.12.2026)

Cedrik am 20.12.2026: „Kannst du in die Seitenleiste noch den aktuellen Bitcoin-Kurs einbauen? Und kannst du Fußballthemen rausfiltern? Das interessiert mich gar nicht“ und „Kannst du auch Bitcoin und Kryptnews mit rein nehmen z.B. vom Blocktrainer oder BTC Echo?“

- **Bitcoin-Kurs:** eine Zeile in „Köln heute“ (Seitenspalte bzw. Reiter am Handy) mit Kurs in Euro und Änderung seit 24 Stunden. Quelle CoinGecko (kostenlos, ohne Schlüssel), abgefragt im stündlichen Lauf. Die Seite selbst ruft den Kurs nicht ab, damit sie weiterhin niemanden anruft (der Test in `lively.test.js` sichert das); der Kurs ist also bis zu einer Stunde alt.
- **Ohne Fußball:** `isFootball` in `src/feeds.js` entfernt Fußball beim Laden, zuerst an der Adresse (`/fussball/`, `/1-fc-koeln/`, `/bayer-leverkusen/` …), sonst an Begriffen im Titel; auf Sportseiten auch an Wörtern wie Trainer, Tor, Transfer, Leverkusen. Andere Sportarten (Handball, Hockey, Radsport …) bleiben.
- **Krypto-Quellen:** Blocktrainer und BTC-ECHO als Technik-Quellen (je höchstens 5, unter „Alle“ seltener, im Reiter Technik alle). BTC-ECHO-Bezahlartikel erkennt die Seite an der Feed-Kategorie „Plus+“; das angehängte „Source: BTC-ECHO“ fällt aus den Anreißern weg. Jetzt 20 Quellen.

## Wetter mit Symbolen und ohne Lücken (seit 20.12.2026)

- Das Wetter in „Köln heute“ zeigt Symbole statt Worten. Die Wolken sind grau, Tropfen blau, Sonne und Blitz warm, der Mond hellgelb. Das gilt für jetzt, für drei Tage mit Regenrisiko und für Sonnenauf- und -untergang. Die Worte bleiben als Beschriftung für Vorleseprogramme (`aria-label`).
- Die Wetter-Teile heißen `w-sun`, `w-cloud` usw. Die Klassen `i-sun` und `i-moon` gehören dem Knopf für hell/dunkel und werden dort je nach Modus ausgeblendet.
- Open-Meteo antwortet GitHubs geteilten Servern manchmal mit HTTP 429. Deshalb bekommt jeder Dienst der Seitenspalte einen zweiten Versuch. Klappt auch der nicht, bleibt sein Wert vom letzten Lauf stehen, solange er höchstens vier Stunden alt ist. Der Bau veröffentlicht dafür `side.json` mit Zeitstempeln je Dienst.
- Weil GitHubs stündlicher Zeitplan oft ausfällt, gibt es eine geplante Aufgabe in der Claude-App auf Cedriks Mac: „News Hub aktualisieren“. Sie läuft von 6:37 bis 23:37 Uhr jede Stunde und stößt den Lauf nur an, wenn der letzte älter als 50 Minuten ist.

## Suche, Unwetterwarnungen und Hinweis auf alten Stand (seit 20.12.2026)

Cedrik, 20.12.2026: „Gerne alles umsetzen. Und die Benachrichtigungszahl bei "Gemerkt" weg, da es aussieht sieht als hätte man etwas ungelesenes“, dazu: „Ein X um die Suche zu leeren wäre noch gut“.

- **Gemerkt ohne Zahl:** Die Zahl am Lesezeichen ist weg, oben links und in der Leiste unten.
- **Alter Stand:** Die Seite kennt ihre Bauzeit (`data-built`). Ist sie älter als zwei Stunden, erscheint unter „Stand … Uhr“ ein farbiger Hinweis „Seit N Std. nicht aktualisiert“. Das rechnet nur der Browser, es wird nichts abgerufen.
- **Unwetterwarnungen:** Der Bau holt stündlich die amtlichen DWD-Warnungen für Köln über Bright Sky (`api.brightsky.dev/alerts?lat=50.94&lon=6.96`, offene DWD-Daten). dwd.de selbst sperrt automatische Abrufe per robots.txt, deshalb nicht direkt. Laufende Warnungen stehen farbig nach DWD-Stufe über dem Wetter in „Köln heute“. Am Handy ersetzt ein Warndreieck das Wettersymbol im Kopf. Abgelaufene Warnungen blendet der Browser selbst aus.
- **Suche:** Die Lupe im Kopf öffnet ein Suchfeld. Gesucht wird über alle Artikel, egal welche Rubrik gewählt ist. Jedes Wort muss vorkommen, Groß- und Kleinschreibung sowie Umlaute sind egal. Das X leert die Suche. Die Suche läuft nur im Browser, und Wischen ist während einer Suche aus.

## Zweiter Zeitplan (seit 20.12.2026)

GitHub lässt Läufe des Stunden-Zeitplans oft aus. Deshalb gibt es jetzt zwei Zeitpläne: um :07 und um :37 jeder Stunde. Fällt einer aus, springt meist der andere ein. Cedrik, 20.12.2026: „Ja, mach den zweiten Zeitplan“. Die geplante Aufgabe auf dem Mac bleibt als Reserve. Sie stößt nur an, wenn der letzte Lauf älter als 50 Minuten ist.

## Gleiche Geschichten erkennen (neu seit 22.12.2026)

Vorher reichten zwei gemeinsame Wörter der Überschrift; so hing ein Kölner Kriminalfall an der UN-Generalsekretärin („soll“, „Frau“). Jetzt (`mergeStories` in `src/mix.js`):

- Allerweltswörter, Monate und Zahlen zählen nicht, Doppelnamen wie „Sachsen-Anhalt“ nur einmal, Abkürzungen wie „AfD“ zählen mit.
- Wörter, die heute in mehr als sechs Meldungen stehen, zählen weniger.
- Die Anreißer müssen es bestätigen. Fehlt einer, entscheidet allein die Überschrift.
- Echte Fälle vom 22.12.2026 stehen als Tests in `test/mix.test.js`.

## Ungesehenes zuerst (seit 21.12.2026)

Cedrik, 21.12.2026: Beiträge, die er „noch nicht gesehen habe“, sollen „mit der Zeit nach oben rutschen“. Zur Dauer: „nimm gerne 3 oder 5 Sekunden“.

- **Gesehen:** Eine Kachel war 3 Sekunden lang größtenteils auf dem Bildschirm (`src/seen.js`, `SEEN_MS`). Das zählt nur, solange die Seite sichtbar ist.
- **Gelesen:** Der Artikel wurde angetippt.
- **Reihenfolge beim Öffnen:** erst ungesehen, dann gesehen, dann gelesen. Innerhalb jeder Gruppe bleibt die gewohnte Mischung.
- **Trennlinie:** „Ab hier schon gesehen“ erscheint nur in Rubriken, die beides enthalten.
- **Große Kachel:** Die großen Kacheln werden danach neu verteilt.
- **Kein Springen:** Beim Scrollen wird nie umsortiert. Nach 30 Minuten im Hintergrund lädt die Seite neu.
- **Mit Abgleich (seit 22.12.2026):** Kommt der Stand vom anderen Gerät in den ersten 5 Sekunden (`SETTLE_MS`) und hast du noch nicht gescrollt oder getippt, wird sofort neu sortiert. Was erst seit dem Öffnen auf dem Bildschirm war, bleibt dabei oben. Auf dem anderen Gerät Gelesenes wird grau (Klasse `is-read`).
- **Speicherung:** Alles liegt nur im Browser (`nh-seen`, `nh-read` in localStorage). Einträge verfallen nach 4 Tagen, es werden höchstens 3000 behalten. Ohne Abgleich merkt sich das jedes Gerät für sich.

## Platzhalter für Bilder, die nicht laden (seit 21.12.2026)

Cedrik, 21.12.2026: „Kannst du noch ein Fallback Bild einrichten, falls eines nicht lädt?“ Wenn ein Bild nicht lädt, wird es ausgeblendet (`onerror` → Klasse `nopic`). An seiner Stelle zeigt die graue Fläche in gleicher Größe ein kleines Bild-Symbol.

## App frisch laden (seit 21.12.2026)

Cedrik, 21.12.2026: „App frisch laden.“ Seit 22.12.2026 ist das der runde Kreispfeil oben (Cedrik: „App frisch laden ist hier oben ein bisschen Prominent, oder? Brauchen wir den refresh Button oben dann eigentlich überhaupt noch?“); der eigene Kasten ist entfallen. Der Kreispfeil löscht den gespeicherten Offline-Stand des News Hub (nur Speicher mit `news-hub`; Bücherregal und Turm-Training liegen unter derselben Adresse und bleiben unberührt), meldet den eigenen Offline-Helfer ab und lädt die Seite mit `?frisch=…` am Zwischenspeicher vorbei neu. Danach wird die Adresse wieder bereinigt. Gemerktes, Gesehenes und Einstellungen in localStorage bleiben erhalten. GitHub wird dabei nicht angestoßen: Geladen wird der zuletzt gebaute Stand.

## Kette statt Zeitplan (seit 22.12.2026)

Cedrik, 22.12.2026: „Können wir den Feed nicht irgendwie laufend aktuell halten?“ GitHubs Zeitplan ließ in der Nacht zum 22.12. nach 02:18 Uhr alle Läufe aus. Seitdem gibt es im Workflow den Schritt `next`: Er wartet 54 Minuten und startet dann selbst den nächsten Lauf (`gh workflow run` mit dem eingebauten GitHub-Schlüssel des Laufs, kein eigener Schlüssel nötig). Das ergibt etwa einen Lauf pro Stunde, rund um die Uhr, ohne den Mac. Durch `concurrency` bricht jeder neue Lauf (Push, Zeitplan, Hand) den wartenden alten ab, darum gibt es immer nur eine Kette. Reißt sie doch ab, startet der nächste geplante Lauf sie neu. Das Repo ist öffentlich, die Wartezeit kostet also nichts.

## Abgleich zwischen Geräten (seit 22.12.2026)

Cedrik, 22.12.2026: „Kann man die Daten zwischen Mac und iPhone hier auch per Git Repository synchronisieren?“ Zum Schutz: „Mir reicht, dass meine Daten privat sind“. Die Seite bleibt also ohne Sperre offen.

- Gemerktes, Gelesenes, Gesehenes und „Weniger von …“ werden mit `daten.json` im privaten Repository `cedrikbrhl/news-hub-daten` abgeglichen (`src/sync.js`). Merken und „Weniger von …“ bekommen je Eintrag einen Zeitstempel (`nh-marks`), damit die jüngste Änderung gewinnt. Entfernungen werden 60 Tage behalten.
- Abgeglichen wird beim Öffnen, beim Verlassen und Zurückkehren und während des Lesens höchstens einmal pro Minute, wenn sich etwas geändert hat.
- Das ist das einzige Skript der Seite, das etwas verschickt, und nur an `api.github.com`. Ohne Schlüssel tut es nichts.

### Einrichten (einmal)

1. Auf GitHub einen fein abgestuften Token anlegen: https://github.com/settings/personal-access-tokens/new
   - Repository access: Only select repositories → `news-hub-daten`
   - Permissions → Repository → Contents: Read and write
2. Im News Hub unter „Quellen“ (am Desktop links unter der Quellenliste) „Abgleich“ öffnen und einfügen.
3. Weitere Geräte: dort „Schlüssel kopieren“ und auf dem anderen Gerät einfügen. Am iPhone hat die App auf dem Home-Bildschirm einen eigenen Speicher; der Schlüssel muss dort eingegeben werden, nicht in Safari.
