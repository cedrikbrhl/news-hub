/**
 * Zurück vom Artikel an dieselbe Stelle (Cedrik, 25.12.2026: „jetzt springt die Seite wieder nach oben, wenn ich auf einen
 * Artikel geklickt habe und zurück gehen“). Zwei Fälle:
 * 1. Das iPhone hat die Seite behalten: Es stellt die Höhe selbst wieder her. Dafür muss scrollRestoration beim Verlassen auf
 *    `auto` stehen; mit `manual` landete Safari 27.3 oben (im Simulator gemessen: 2337 px wurden 0). Sonst bleibt es `manual`:
 *    Mit `auto` springt Safari beim Neuladen nachträglich zur alten Höhe, obwohl die Liste neu sortiert ist.
 * 2. Es hat sie verworfen und lädt neu: Dann gelten der angetippte Artikel, der Reiter und die Reihenfolge von vorher (src/seen.js).
 * Gemerkt wird das nur in diesem Browser-Tab (sessionStorage) und höchstens 30 Minuten, so lange wie ein Besuch.
 * backSpot ist eigenständig, weil es als Text ins Seitenskript kopiert wird.
 */
export function backSpot(raw, now) {
  try {
    var s = JSON.parse(raw);
    return s && now - s.t < 30 * 60 * 1000 ? s : null;
  } catch (e) { return null; }
}

/** Kommt als letztes Skript: Reihenfolge, Reiter und Bahn stehen dann schon. */
export const backScript = () => `(function () {
  ${backSpot.toString()}
  var KEY = 'nh-spot', store = null;
  try { store = sessionStorage; } catch (e) {}
  var drop = function () { try { store.removeItem(KEY); } catch (e) {} };
  var href = function (li) { var a = li.querySelector('.item'); return a ? a.getAttribute('href') : null; };

  var spot = null;
  try { spot = backSpot(store.getItem(KEY), Date.now()); } catch (e) {}
  drop();
  var touched = false;
  var go = function () {
    if (!spot || touched) return;
    var there = Array.prototype.filter.call(document.querySelectorAll('main .feed > li'), function (li) { return href(li) === spot.h && li.getClientRects().length; });
    var li = there.filter(function (x) { return x.parentNode.className.split(' ').indexOf(spot.l) >= 0; })[0] || there[0];
    var y = li ? Math.max(0, Math.round(scrollY + li.getBoundingClientRect().top - spot.top)) : spot.y;
    if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
  };
  ['pointerdown', 'wheel', 'keydown'].forEach(function (t) { addEventListener(t, function () { touched = true; }, { passive: true }); });
  go();
  // Safari 27.3 setzt die Höhe kurz nach dem Laden noch einmal auf 0 (im Simulator gemessen), deshalb danach erneut hin.
  addEventListener('load', function () {
    [50, 200, 500].forEach(function (ms) { setTimeout(go, ms); });
  });

  var keep = function (how) { if ('scrollRestoration' in history) history.scrollRestoration = how; };
  // Noch da, also nichts zu suchen. Safari stellt die Höhe erst nach pageshow her, deshalb mit Abstand zurückschalten.
  addEventListener('pageshow', function (e) { if (e.persisted) { drop(); setTimeout(function () { keep('manual'); }, 1500); } });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') drop(); });
  addEventListener('pointerdown', drop, { passive: true });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.item'), li = a && a.closest('li'), on = document.querySelector('input[name=f]:checked');
    if (!li || e.metaKey || e.ctrlKey || e.shiftKey) return;
    keep('auto');
    try {
      store.setItem(KEY, JSON.stringify({
        t: Date.now(), o: window.nhOpened || Date.now(), v: on ? on.id : 'f-alle', h: href(li),
        l: li.parentNode.className.split(' ').pop(), top: Math.round(li.getBoundingClientRect().top), y: Math.round(scrollY),
      }));
    } catch (err) {}
  });
})();`;
