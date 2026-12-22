import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mixByRank } from '../src/mix.js';

const sec = (key, group, n, extra = {}) => ({
  key, short: key.toUpperCase(), group, lang: 'de', error: false,
  articles: Array.from({ length: n }, (_, i) => ({ id: `${key}${i + 1}`, title: `${key}${i + 1}` })), ...extra,
});

test('mixByRank takes round by round in source order', () => {
  const out = mixByRank([sec('a', 'welt', 3), sec('b', 'koeln', 1), sec('c', 'welt', 2)]);
  assert.deepEqual(out.map((x) => x.id), ['a1', 'b1', 'c1', 'a2', 'c2', 'a3']);
});

test('each mixed item knows its source', () => {
  const [first] = mixByRank([sec('nyt', 'welt', 1, { lang: 'en' })]);
  assert.deepEqual(first.source, { key: 'nyt', short: 'NYT', group: 'welt', lang: 'en' });
});

test('failed and empty sources are simply skipped', () => {
  const out = mixByRank([sec('a', 'welt', 0, { error: true }), sec('b', 'koeln', 1), sec('c', 'welt', 0)]);
  assert.deepEqual(out.map((x) => x.id), ['b1']);
});

import { mergeStories } from '../src/mix.js';
const it = (key, group, title, extra = {}) => ({ id: title, title, link: `https://${key}.de/${encodeURIComponent(title)}`, paid: null,
  source: { key, short: key.toUpperCase(), group, lang: 'de' }, ...extra });

test('mergeStories: same story from two sources becomes one entry with both sources', () => {
  const out = mergeStories([
    it('ksta', 'koeln', 'Zum 1. März 2027: „Albtraum für die Kölner Gastronomie“ – Gaffel erhöht Kölschpreise'),
    it('zeit', 'welt', 'Krankenkassenreform: Ärzteverband warnt'),
    it('express', 'koeln', 'Gaffel macht das Kölsch teurer: Albtraum für Kölner Gastro – Wirt warnt', { paid: true }),
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].source.key, 'ksta');
  assert.deepEqual(out[0].also.map((a) => [a.source.key, a.paid]), [['express', true]]);
  assert.match(out[0].also[0].link, /^https:\/\/express\.de\//);
  assert.deepEqual(out[1].also, []);
});

test('mergeStories: groups of both sources, so the story shows under Köln and Welt', () => {
  const out = mergeStories([
    it('spiegel', 'welt', '»ZDF Magazin Royale«: Jan Böhmermann trollt Kritiker in letzter Ausgabe'),
    it('express', 'koeln', 'Satireshow ist Geschichte: Böhmermann beendet „ZDF Magazin Royale“ mit Entschuldigung'),
  ]);
  assert.equal(out.length, 1);
  assert.deepEqual(out[0].groups, ['welt', 'koeln']);
});

test('mergeStories: police report and newspaper about the same escape', () => {
  const out = mergeStories([
    it('ksta', 'koeln', 'Aus dem Maßregelvollzug: 53-Jähriger flüchtet bei Freigang in Kölner Innenstadt'),
    it('polizei', 'koeln', '53-Jähriger bei Freigang aus Maßregelvollzug geflüchtet - Fahndung der Polizei läuft'),
  ]);
  assert.equal(out.length, 1);
});

test('mergeStories: common words like Köln, Polizei or "53-Jährige" alone are not enough', () => {
  const out = mergeStories([
    it('ksta', 'koeln', 'Kölner Polizei: 53-Jähriger in Kalk festgenommen'),
    it('express', 'koeln', 'Polizei Köln sucht 53-Jährige aus Porz'),
    it('zeit', 'welt', 'Kalk: Neue Brücke eröffnet'),
  ]);
  assert.equal(out.length, 3);
});

test('mergeStories: never merges two articles of the same source', () => {
  const out = mergeStories([
    it('ksta', 'koeln', 'Gaffel erhöht Kölschpreise deutlich'),
    it('ksta', 'koeln', 'Kölschpreise: Was Gaffel jetzt plant'),
  ]);
  assert.equal(out.length, 2);
});

test('mergeStories: a third source of the same story joins the first entry', () => {
  const out = mergeStories([
    it('ksta', 'koeln', 'Gaffel erhöht Kölschpreise'),
    it('express', 'koeln', 'Gaffel: Kölschpreise steigen'),
    it('zeit', 'welt', 'Brauerei Gaffel hebt Kölschpreise an'),
  ]);
  assert.equal(out.length, 1);
  assert.deepEqual(out[0].also.map((a) => a.source.key), ['zeit', 'express']); // Express zuletzt (20.12.2026)
  assert.deepEqual(out[0].groups, ['koeln', 'welt']);
});

import { mixFeed } from '../src/mix.js';

test('mixFeed: news by rank, the top 2 of each Technik/Umwelt source spread in after every 5th news item', () => {
  const out = mixFeed([sec('a', 'welt', 10), sec('b', 'koeln', 10), sec('t', 'technik', 4), sec('u', 'umwelt', 3)]);
  const ids = out.map((x) => x.id);
  assert.equal(ids.indexOf('t1'), 5);
  assert.equal(ids.indexOf('u1'), 11);
  assert.equal(ids.indexOf('t2'), 17);
  assert.equal(ids.indexOf('u2'), 23);
  assert.ok(out.slice(0, 24).every((x) => !x.tabOnly));
});

test('mixFeed: the other Technik/Umwelt articles come last and only show under their tab', () => {
  const out = mixFeed([sec('a', 'welt', 10), sec('b', 'koeln', 10), sec('t', 'technik', 4), sec('u', 'umwelt', 3)]);
  assert.deepEqual(out.slice(-3).map((x) => [x.id, x.tabOnly]), [['t3', true], ['u3', true], ['t4', true]]);
  assert.equal(out.length, 27);
});

test('mixFeed: topic articles only in the gaps between news; without news slots they move to their tab', () => {
  const out = mixFeed([sec('a', 'welt', 6), sec('t', 'technik', 3)]);
  assert.deepEqual(out.map((x) => [x.id, !!x.tabOnly]),
    [['a1', false], ['a2', false], ['a3', false], ['a4', false], ['a5', false], ['t1', false], ['a6', false], ['t2', true], ['t3', true]]);
});

test('mergeStories: an entry is only tab-only if every merged article is', () => {
  const [e] = mergeStories([
    it('decoder', 'technik', 'Apple stellt neues Siri-Modell vor', { tabOnly: true }),
    it('spiegel', 'welt', 'Apple stellt Siri-Modell vor'),
  ]);
  assert.ok(!e.tabOnly);
  assert.deepEqual(e.groups, ['technik', 'welt']);
});

test('mergeStories: news roundups with several topics never merge', () => {
  const out = mergeStories([
    it('spiegel', 'welt', 'News: Zehn Jahre Terroranschlag Breitscheidplatz, Aiwanger-Nachfolge bei Freien Wählern, Alkoholkonsum, Manuela Schwesig'),
    it('diewelt', 'welt', 'Zehn Jahre nach dem Terroranschlag am Breitscheidplatz: Merz gedenkt der Opfer'),
    it('klima', 'umwelt', 'Neue Klimaklage aus Peru gegen RWE, Energiewende-Jobs, EU-Parlament kippt Verbrenner-Aus'),
    it('taz', 'umwelt', 'Klimaklage aus Peru: Bauer zieht erneut gegen RWE vor Gericht'),
  ]);
  assert.equal(out.length, 4);
  assert.ok(out.every((e) => e.also.length === 0));
});

test('mergeStories: a roundup does not swallow a later single article either', () => {
  const out = mergeStories([
    it('diewelt', 'welt', 'Zehn Jahre nach dem Terroranschlag am Breitscheidplatz: Merz gedenkt der Opfer'),
    it('spiegel', 'welt', 'Die Lage am Morgen: Zehn Jahre Terroranschlag Breitscheidplatz'),
    it('zeit', 'welt', 'Breitscheidplatz: Zehn Jahre nach dem Terroranschlag'),
  ]);
  assert.equal(out.length, 2);
  assert.deepEqual(out[0].also.map((a) => a.source.key), ['zeit']);
});

test('mergeStories: one comma or a decimal comma is still a normal article', () => {
  const out = mergeStories([
    it('ksta', 'koeln', '3,5 Prozent Zinsen: Tagesgeld-Angebot der Volkswagen Bank'),
    it('express', 'koeln', 'Volkswagen Bank lockt mit Tagesgeld, 3,5 Prozent Zinsen'),
  ]);
  assert.equal(out.length, 1);
});

// Cedrik, 20.12.2026: „Kannst du Express nicht als erste Quelle nehmen, die anderen bevorzugen?“
const story = (key, title, group = 'koeln') => ({ title, link: `https://${key}.de/${title.length}`, source: { key, short: key, group } });

test('a shared story is led by another source, Express only joins as "also"', () => {
  const [one] = mergeStories([story('express', 'Brandserie in Aachen erfasst Weihnachtsmarkt'), story('ksta', 'Brandserie Aachen: Feuer am Weihnachtsmarkt')]);
  assert.equal(one.source.key, 'ksta');
  assert.equal(one.title, 'Brandserie Aachen: Feuer am Weihnachtsmarkt');
  assert.deepEqual(one.also.map((a) => a.source.key), ['express']);
  assert.equal(one.also[0].title, 'Brandserie in Aachen erfasst Weihnachtsmarkt');
});

test('Express alone still leads its own story', () => {
  const [one] = mergeStories([story('express', 'Brandserie in Aachen erfasst Weihnachtsmarkt')]);
  assert.equal(one.source.key, 'express');
});

test('Express comes last in each round of the mix', () => {
  const out = mixByRank([sec('zeit', 'welt', 2), sec('express', 'koeln', 2), sec('nyt', 'welt', 2)]);
  assert.deepEqual(out.map((x) => x.id), ['zeit1', 'nyt1', 'express1', 'zeit2', 'nyt2', 'express2']);
});

// Cedrik, 20.12.2026: „nicht als erstes zitieren, weil die Zeitung manchmal sehr populistisch ist“.
test('Express is named last among the sources of a shared story', () => {
  const [one] = mergeStories([
    story('express', 'Brandserie in Aachen erfasst Weihnachtsmarkt'),
    story('ksta', 'Brandserie Aachen: Feuer am Weihnachtsmarkt'),
    story('wdr', 'Feuer auf Weihnachtsmarkt in Aachen: Brandserie'),
  ]);
  assert.equal(one.source.key, 'ksta');
  assert.deepEqual(one.also.map((a) => a.source.key), ['wdr', 'express']);
});

// Cedrik, 20.12.2026: „gerne ksta als erstes, weil der immer kostenlos ist. Dann welt, dann zeit dann express“.
test('shared stories lead with KStA, then Welt, then Zeit; Express stays last', () => {
  const [one] = mergeStories([
    story('zeit', 'Brandserie in Aachen erfasst Weihnachtsmarkt'),
    story('express', 'Brandserie Aachen: Feuer am Weihnachtsmarkt'),
    story('diewelt', 'Feuer auf Weihnachtsmarkt in Aachen: Brandserie'),
    story('ksta', 'Aachen: Brandserie trifft Weihnachtsmarkt'),
  ]);
  assert.equal(one.source.key, 'ksta');
  assert.deepEqual(one.also.map((a) => a.source.key), ['diewelt', 'zeit', 'express']);
});

test('sources Cedrik did not rank come after Zeit and before Express', () => {
  const [one] = mergeStories([
    story('express', 'Brandserie in Aachen erfasst Weihnachtsmarkt'),
    story('spiegel', 'Brandserie Aachen: Feuer am Weihnachtsmarkt'),
    story('zeit', 'Feuer auf Weihnachtsmarkt in Aachen: Brandserie'),
  ]);
  assert.equal(one.source.key, 'zeit');
  assert.deepEqual(one.also.map((a) => a.source.key), ['spiegel', 'express']);
});

// Falsche und fehlende Zusammenfassungen vom 22.12.2026 (Überschriften und Anreißer aus dem echten Stand, gekürzt).
const real = (key, title, teaser) => ({ ...story(key, title), teaser });
const pairs = (out) => out.filter((e) => e.also.length).map((e) => [e.source.key, ...e.also.map((a) => a.source.key)].sort().join('+'));

test('everyday words like „soll“, „Frau“, „kommt“ or a year do not make two articles one story', () => {
  const out = mergeStories([
    real('ksta', 'Nach 56 Jahren Ehe: Kölner Rentner soll seiner Frau die Kehle durchtrennt haben', 'Vor dem Kölner Landgericht muss sich ein 83-Jähriger wegen Totschlags verantworten. Er soll seine Ehefrau in Rodenkirchen getötet haben.'),
    real('sz', 'Kommissarische UN-Generalsekretärin: Sie soll als erste Frau an der Spitze der Vereinten Nationen stehen', 'Catherine Pollard arbeitet seit mehr als drei Jahrzehnten für die UN. Wer ist die Kandidatin, auf die sich der Sicherheitsrat für eine Übergangsphase einigen konnte?'),
    real('btcecho', 'Altcoin-Season 2027: Kommt nach dem Crash endlich die Wende?', 'Altcoins halten sich besser als Bitcoin und in Stablecoins parkt viel Kapital. Kommt 2027 die nächste Altseason?'),
    real('utopia', 'Änderung bei Müllentsorgung ab 2027: In diesen Landkreisen kommt die Gelbe Tonne', 'In sechs Landkreisen wird 2027 die gelbe Tonne eingeführt. Dabei gibt es geringfügige Unterschiede.'),
  ]);
  assert.deepEqual(pairs(out), []);
});

test('a shared place alone (Sachsen-Anhalt) is one hint, not two', () => {
  const out = mergeStories([
    real('sz', 'Newsblog zu Sachsen-Anhalt: Sternsinger meiden Magdeburger Staatskanzlei', 'Grund ist die Regierungsübernahme der AfD. Völkischer Nationalismus und Christentum seien nicht vereinbar, erklärt das Bistum Magdeburg.'),
    real('klima', 'Energiepaket ohne Impulse, Sachsen-Anhalt ohne Windinvestoren und Mieterstrom ohne sichere Vergütung', 'Kalenderwoche 51: Die Regierung sollte an einer sozial gerechten Wärmewende arbeiten.'),
  ]);
  assert.deepEqual(pairs(out), []);
});

test('the same story with different headlines is found through short names and the teaser', () => {
  const out = mergeStories([
    real('sz', 'Bundespolitik: Merz erteilt Bund-Länder-Arbeitsgruppe zur AfD eine Absage', 'Zwölf von 16 Bundesländern haben die Bundesregierung aufgefordert, eine Bund-Länder-Arbeitsgruppe zur AfD einzurichten. Kanzler Merz sagt nun: Die wird es nicht geben.'),
    real('ksta', '„Wird es nicht geben“: Merz stellt sich gegen AfD-Kommission', 'Im Streit um die Prüfung eines AfD-Verbotsantrags legt sich der Kanzler mit der großen Mehrheit der Ministerpräsidenten der Länder an. Ihren Vorschlag dazu blockt er ab.'),
    real('spiegel', 'Friedrich Merz: CDU-Kanzler lehnt Bund-Länder-Arbeitsgruppe zu AfD-Verbot ab', 'Im Streit über die Prüfung eines AfD-Verbotsantrags legt sich Friedrich Merz mit der großen Mehrheit der Ministerpräsidenten der Länder an. Ihren Vorschlag blockt er ab.'),
    real('diewelt', 'Wie die katholische Kirche Ulrich Siegmund zum Märtyrer macht', 'Das Bistum Magdeburg schickt seine Sternsinger nicht zur Staatskanzlei von AfD-Ministerpräsident Ulrich Siegmund. Das ist maximal unchristlich.'),
  ]);
  assert.deepEqual(pairs(out), ['ksta+spiegel+sz']);
});

test('the same people in the headline are not enough when the teasers tell different stories', () => {
  const out = mergeStories([
    real('sz', 'Merz und Trump telefonieren wegen Zöllen', 'Die Autoindustrie hofft auf eine Einigung mit Washington bis Ostern.'),
    real('spiegel', 'Merz über Trump: »Ich lese seine Bücher nicht«', 'Beim Bürgerdialog in Hannover spricht der Kanzler über Literatur, Schlaf und Fernsehen.'),
  ]);
  assert.deepEqual(pairs(out), []);
});
