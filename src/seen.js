/**
 * Ungesehenes zuerst (Cedrik, 21.12.2026): „Beiträge, die ich noch nicht gesehen habe“ sollen „mit der Zeit nach oben
 * rutschen“. Eine Kachel gilt als gesehen, wenn sie 3 Sekunden größtenteils auf dem Bildschirm war („nimm gerne
 * 3 oder 5 Sekunden“); geöffnete Artikel gelten als gelesen. Umsortiert wird nur beim Öffnen der Seite, nie beim
 * Scrollen; nach 30 Minuten Pause lädt die Seite neu. Kommt kurz nach dem Öffnen der Abgleich vom anderen Gerät
 * (src/sync.js, 22.12.2026), wird noch einmal sortiert, solange du nicht gescrollt oder getippt hast. Alles bleibt in diesem Browser (localStorage), nichts wird verschickt.
 * Die Funktionen sind eigenständig, weil sie als Text ins Seitenskript kopiert werden.
 */
import { bigPlan, largeImage } from './render.js';
import { backSpot } from './back.js';

export const SEEN_MS = 3000;
/** So lange nach dem Öffnen darf der Abgleich noch umsortieren. */
export const SETTLE_MS = 5000;

/** Reihenfolge der Plätze: erst ungesehen (0), dann gesehen (1), dann gelesen (2); innerhalb bleibt die Mischung. */
export function seenOrder(states) {
  var out = [];
  [0, 1, 2].forEach(function (s) { states.forEach(function (x, i) { if (x === s) out.push(i); }); });
  return out;
}

/** So lange bleibt Gelesenes gemerkt: länger, als ein Artikel auf der Seite stehen kann (Rezepte 14 Tage). Gesehenes ist viel mehr, dort reichen 4. */
export const READ_DAYS = 16;

/** Vergisst alte Einträge (ohne Angabe nach vier Tagen) und behält höchstens die 3000 neuesten. */
export function pruneSeen(map, now, days) {
  var keep = Object.keys(map || {}).filter(function (k) { return now - map[k] < (days || 4) * 864e5; });
  keep.sort(function (a, b) { return map[b] - map[a]; });
  var out = {};
  keep.slice(0, 3000).forEach(function (k) { out[k] = map[k]; });
  return out;
}

/** Überschrift als Schlüssel, Satzzeichen und Groß/klein egal. Kurze sind nicht eindeutig genug. */
export function titleKey(title) {
  var t = String(title || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return t.length < 15 ? null : 't|' + t;
}

/**
 * Wann gelesen? 0 = noch nicht. Derselbe Artikel wechselt öfter den Link (dpa-Meldung erst bei der Zeit, dann beim KStA),
 * deshalb zählt auch die Überschrift. Nicht, wenn er erst Stunden nach dem Lesen erschien: Das ist eine neue Ausgabe.
 */
export function readAt(read, link, title, date) {
  if (read[link]) return read[link];
  var k = titleKey(title), t = k && read[k];
  return t && !(Date.parse(date) > t + 6 * 36e5) ? t : 0;
}

/** Reiter, in denen die Trennlinie Sinn ergibt: dort gibt es Ungesehenes und Gesehenes. */
export function sepViews(rows, views) {
  return views.filter(function (v) {
    var mine = rows.filter(function (r) { return v === 'alle' ? !r.tab && !r.top : r.groups.indexOf(v) >= 0; });
    return mine.some(function (r) { return r.state === 0; }) && mine.some(function (r) { return r.state > 0; });
  });
}

export const seenScript = (views) => `(function () {
  ${seenOrder.toString()}
  ${pruneSeen.toString()}
  ${sepViews.toString()}
  ${titleKey.toString()}
  ${readAt.toString()}
  ${bigPlan.toString()}
  ${largeImage.toString()}
  ${backSpot.toString()}
  var VIEWS = ${JSON.stringify(views)}, SEEN_MS = ${SEEN_MS}, READ_DAYS = ${READ_DAYS}, SETTLE_MS = ${SETTLE_MS};
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var href = function (li) { var a = li.querySelector('.item'); return a ? a.getAttribute('href') : null; };
  var kids = function (ol) { return ol ? Array.prototype.filter.call(ol.children, function (li) { return href(li); }) : []; };
  var groups = function (li) { return (li.getAttribute('data-g') || '').split(' ').filter(Boolean); };
  // Zurück vom Artikel und neu geladen (src/back.js): Reihenfolge und Reiter wie vorher
  var back = null;
  try { back = backSpot(sessionStorage.getItem('nh-spot'), Date.now()); } catch (e) {}
  var now = window.nhOpened = back ? back.o : Date.now();
  if (back && document.getElementById(back.v)) document.getElementById(back.v).checked = true;
  var seen = pruneSeen(get('nh-seen'), Date.now()), read = pruneSeen(get('nh-read'), Date.now(), READ_DAYS);
  // Was erst seit dem Öffnen hier auf dem Bildschirm war, zählt beim Sortieren noch nicht: Es soll nicht wegspringen.
  var title = function (li) { var h = li && li.querySelector('h3'); return h ? h.textContent : ''; };
  var wasRead = function (li) { var t = li.querySelector('time'); return readAt(read, href(li), title(li), t && t.getAttribute('datetime')); };
  var state = function (li) { var r = wasRead(li); return r && r < now ? 2 : seen[href(li)] < now ? 1 : 0; };
  // Der Abgleich ändert den Speicher; vor jedem eigenen Eintrag den neuesten Stand holen, sonst ginge der fremde verloren.
  var load = function () { seen = pruneSeen(get('nh-seen') || seen, Date.now()); read = pruneSeen(get('nh-read') || read, Date.now(), READ_DAYS); };
  // Grau auch für Artikel, die auf dem anderen Gerät geöffnet wurden (der Browser kennt nur die eigenen)
  var paint = function () {
    Array.prototype.forEach.call(document.querySelectorAll('.feed > li'), function (li) { li.classList.toggle('is-read', !!wasRead(li)); });
  };

  // Einmal beim Öffnen sortieren; während du liest, springt nichts.
  var sort = function (ol, line) {
    if (!ol) return [];
    var old = ol.querySelector ? ol.querySelector('.seen-sep') : null;
    if (old) old.remove();
    // immer von der ursprünglichen Mischung ausgehen
    var lis = ol._mix || (ol._mix = kids(ol)), st = lis.map(state), order = seenOrder(st);
    order.forEach(function (k) { ol.appendChild(lis[k]); });
    var sorted = order.map(function (k) { return lis[k]; });
    if (line) {
      var rows = order.map(function (k) {
        var li = lis[k];
        return { state: st[k], groups: groups(li), tab: li.hasAttribute('data-tab'), top: li.hasAttribute('data-top') };
      });
      var at = rows.findIndex(function (r) { return r.state > 0; });
      var where = sepViews(rows, VIEWS);
      if (at > 0 && where.length) {
        var sep = document.createElement('li');
        sep.className = 'seen-sep';
        sep.textContent = 'Ab hier schon gesehen';
        sep.setAttribute('data-g', where.filter(function (v) { return v !== 'alle'; }).join(' '));
        if (where.indexOf('alle') < 0) sep.setAttribute('data-tab', '');
        ol.insertBefore(sep, sorted[at]);
      }
    }
    return sorted;
  };
  var bigger = function (li) {
    var img = li.querySelector('.pic img');
    if (img) img.setAttribute('src', largeImage(img.getAttribute('src')));
  };
  var main, more, top;
  var arrange = function () {
    var inMain = document.querySelector('.feed-main'), inMore = document.querySelector('.feed-more'), inTop = document.querySelector('.feed-top');
    // Gelesene Top-Geschichten rutschen auch nach unten: Dort steht jede schon, nur unter „Alle“ unsichtbar.
    top = sort(inTop).filter(function (li) {
      if (state(li) < 2) return true;
      li.hidden = true;
      kids(inMain).concat(kids(inMore)).forEach(function (x) { if (href(x) === href(li)) x.removeAttribute('data-top'); });
      return false;
    });
    if (inTop) inTop.closest('.top').hidden = !top.length;
    main = sort(inMain, true);
    more = sort(inMore);
    // Die große Kachel bekommt wieder der erste Artikel mit Bild, also der erste ungesehene.
    var plan = bigPlan(main.map(function (li) {
      return { image: !!li.querySelector('.pic img'), tabOnly: li.hasAttribute('data-tab'), inTop: li.hasAttribute('data-top'), groups: groups(li) };
    }), VIEWS);
    main.forEach(function (li, i) {
      if (plan[i].length) { li.setAttribute('data-big', plan[i].join(' ')); bigger(li); } else li.removeAttribute('data-big');
    });
    top.forEach(function (li) { li.removeAttribute('data-big'); });
    if (top[0] && top[0].querySelector('.pic img')) { top[0].setAttribute('data-big', 'alle'); bigger(top[0]); }
  };
  arrange();
  paint();

  // Abgleich mit dem anderen Gerät: sofort grau färben; neu sortieren nur direkt nach dem Öffnen und wenn du noch nichts getan hast
  var moved = !!back;
  var move = function () { moved = true; };
  addEventListener('scroll', function () { if (scrollY > 10) moved = true; }, { passive: true });
  ['pointerdown', 'keydown'].forEach(function (t) { addEventListener(t, move, { passive: true }); });
  document.addEventListener('nh-synced', function () {
    load();
    if (!moved && Date.now() - now < SETTLE_MS) arrange();
    paint();
  });
  document.addEventListener('nh-list', paint);

  // Gelesen = geöffnet
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.item');
    if (!a) return;
    load();
    // Beim ersten Mal bleibt es: Sonst gälte er nach der Rückkehr als gerade erst gelesen und stiege wieder auf.
    var h = a.getAttribute('href'), k = titleKey(title(a.closest('li')));
    if (!read[h]) read[h] = Date.now();
    if (k && !read[k]) read[k] = read[h];
    read = pruneSeen(read, Date.now(), READ_DAYS);
    put('nh-read', read);
    paint();
  }, true);

  // Gesehen = 3 Sekunden größtenteils auf dem Bildschirm, nur solange die Seite sichtbar ist
  var on = [];
  var mark = function (li) {
    var h = href(li);
    load();
    if (!h || seen[h]) return;
    seen[h] = Date.now();
    seen = pruneSeen(seen, Date.now());
    put('nh-seen', seen);
  };
  var arm = function (li) {
    if (li._seenT || document.visibilityState !== 'visible') return;
    li._seenT = setTimeout(function () { li._seenT = 0; mark(li); }, SEEN_MS);
  };
  var disarm = function (li) { clearTimeout(li._seenT); li._seenT = 0; };
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var li = e.target, i = on.indexOf(li);
        var yes = e.isIntersecting && (e.intersectionRatio >= 0.6 || e.intersectionRect.height >= innerHeight * 0.5);
        if (yes) { if (i < 0) on.push(li); arm(li); } else { if (i >= 0) on.splice(i, 1); disarm(li); }
      });
    }, { threshold: [0, 0.25, 0.5, 0.6, 0.75, 1] });
    main.concat(more, top, kids(document.querySelector('.feed-eil'))).forEach(function (li) { io.observe(li); });
  }

  // Nach 30 Minuten Pause gilt die Seite als neu geöffnet: neu laden, dann rutscht Ungesehenes nach oben.
  var hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') { hiddenAt = Date.now(); on.forEach(disarm); return; }
    if (hiddenAt && Date.now() - hiddenAt > 30 * 60 * 1000) { location.reload(); return; }
    on.forEach(arm);
  });
})();`;
