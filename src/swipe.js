/**
 * Wischen zwischen den Rubriken auf breiten Bildschirmen mit Finger (ab 1180 px, z. B. iPad quer). Darunter macht das src/bahn.js.
 * swipeTarget ist eigenständig, weil es als Text ins Seitenskript kopiert wird.
 * Nach links wischen = nächste Rubrik, nach rechts = vorige; kein Umlauf an den Enden.
 * Kurze oder eher senkrechte Bewegungen (Scrollen) und Wischer vom Bildschirmrand (iOS „zurück“) zählen nicht.
 */
export function swipeTarget(order, current, { dx, dy, startX, width }) {
  var i = order.indexOf(current);
  if (i < 0 || Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return null;
  if (startX < 24 || startX > width - 24) return null;
  var j = dx < 0 ? i + 1 : i - 1;
  return j >= 0 && j < order.length ? order[j] : null;
}

/** Seitenskript: hört auf der Artikelliste, wählt die Rubrik, hält Liste und Reiter im Blick. */
export const swipeScript = (order) => `(function () {
  ${swipeTarget.toString()}
  var order = ${JSON.stringify(order)}, main = document.querySelector('main'), nav = document.querySelector('nav'), s = null;
  if (!main) return;
  main.addEventListener('touchstart', function (e) {
    s = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  main.addEventListener('touchend', function (e) {
    if (!s || document.body.classList.contains('searching') || getComputedStyle(main.parentNode).display === 'flex') return; // dort rollt die Bahn (src/bahn.js)
    var t = e.changedTouches[0], on = document.querySelector('input[name=f]:checked');
    var cur = on ? on.id.slice(2) : null;
    var next = swipeTarget(order, cur, { dx: t.clientX - s.x, dy: t.clientY - s.y, startX: s.x, width: innerWidth });
    s = null;
    if (!next) return;
    var box = document.getElementById('f-' + next);
    box.checked = true;
    var top = main.getBoundingClientRect().top + scrollY - nav.offsetHeight;
    if (scrollY > top) scrollTo(0, top);
    var lab = document.querySelector('label[for="f-' + next + '"]');
    if (lab) lab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    main.classList.remove('swipe-l', 'swipe-r');
    void main.offsetWidth;
    main.classList.add(order.indexOf(next) > order.indexOf(cur) ? 'swipe-l' : 'swipe-r');
  }, { passive: true });
})();`;
