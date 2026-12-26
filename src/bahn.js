/**
 * Rubriken wischen, die Seite folgt dem Finger (Cedrik, 24.12.2026, wie zwischen den Läden der Einkaufs-App).
 * Bewegt wird mit dem Rollen des iPhones (scroll-snap): Das bleibt flüssig, auch wenn die Seite gerade rechnet.
 *
 * In .bahn liegen nebeneinander <main> und je Rubrik eine Seite. <main> ist die echte Liste und zeigt immer die gewählte Rubrik;
 * die Seiten daneben sind Vorschauen mit den ersten Meldungen. Kommt eine an, nimmt <main> ihren Platz ein (nur die Zahl in `order`
 * ändert sich, gerollt wird nichts zurück) und zeigt dasselbe. Ab 1180 px Breite gibt es keine Bahn, dort bleibt swipe.js zuständig.
 */

/** Welche Seite ist vorn? Die, von der mehr zu sehen ist. */
export function frontPage(left, width, count) {
  return Math.min(count - 1, Math.max(0, Math.round(left / Math.max(1, width))));
}

/** Gehört eine Meldung in die Rubrik? Dieselbe Regel wie FILTER_CSS in render.js. */
export function inView(view, groups, tab, top) {
  return view === 'alle' ? !tab && !top : groups.indexOf(view) >= 0;
}

export const bahnScript = (order) => `(function () {
  ${frontPage.toString()}
  ${inView.toString()}
  var order = ${JSON.stringify(order)}, MAX = 12, RUHE = 80;
  var bahn = document.querySelector('.bahn'), main = bahn && bahn.querySelector('main'), nav = document.querySelector('nav'), filter = document.querySelector('.filter');
  if (!main || !nav || !('inert' in main)) return;
  var alle = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var label = function (v) { return document.querySelector('label[for="f-' + v + '"]'); };
  var gewaehlt = function () { var on = document.querySelector('input[name=f]:checked'); return on ? on.id.slice(2) : null; };
  var schmal = function () { return bahn.clientWidth > 0 && getComputedStyle(bahn).display === 'flex'; };
  var offen = null, vorn = null, faehrt = false, breite = 0, uhr = 0, bauUhr = 0, rollUhr = 0;
  var seiten = order.map(function (v, i) {
    var el = document.createElement('div');
    el.className = 'seite'; el.inert = true; el.style.order = i; el._alt = true;
    el.appendChild(document.createElement('div'));
    bahn.appendChild(el);
    return el;
  });

  // Vorschau: die ersten Meldungen der Rubrik, wie <main> sie gleich zeigt
  var kopie = function (li, v, i) {
    var c = li.cloneNode(true), big = (' ' + (li.getAttribute('data-big') || '') + ' ').indexOf(' ' + v + ' ') >= 0;
    c.setAttribute('data-g', order.join(' ')); c.removeAttribute('data-tab'); c.removeAttribute('data-top');
    if (big) c.setAttribute('data-big', v); else c.removeAttribute('data-big');
    alle('details[open]', c).forEach(function (d) { d.open = false; });
    // Die ersten Bilder schon laden, auch in <main>: Sonst blitzt es beim Ankommen
    if (i < 3) [c, li].forEach(function (x) { alle('.pic img', x).forEach(function (img) { img.loading = 'eager'; img.decoding = 'sync'; }); });
    return c;
  };
  var liste = function (ol, v, platz, erste) {
    var neu = document.createElement('ol'), n = 0;
    neu.className = 'feed feed-kopie';
    Array.prototype.some.call(ol ? ol.children : [], function (li) {
      if (li.classList.contains('less-hide') || li.hidden) return false;
      if (platz && !inView(v, (li.getAttribute('data-g') || '').split(' '), li.hasAttribute('data-tab'), li.hasAttribute('data-top'))) return false;
      neu.appendChild(kopie(li, v, erste + n));
      return ++n >= MAX - erste;
    });
    return neu;
  };
  var abschnitt = function (alt, v, platz, erste) {
    var neu = document.createElement('section');
    neu.className = alt.className;
    alle('h2, .more-sub', alt).forEach(function (x) { neu.appendChild(x.cloneNode(true)); });
    neu.appendChild(liste(alt.querySelector('ol'), v, platz, erste));
    return neu;
  };
  var fuelle = function (i) {
    var el = seiten[i], v = order[i], teile = [], n = 0, x;
    if (!el || !el._alt) return;
    el._alt = false;
    var dazu = function (t) { teile.push(t); n += t.querySelectorAll('.feed-kopie > li').length + (t.matches('.feed-kopie') ? t.children.length : 0); };
    if (v === 'gemerkt') {
      x = main.querySelector('.saved');
      if (x) { dazu(abschnitt(x, v, false, 0)); if (!n) teile[0].appendChild(x.querySelector('.saved-empty').cloneNode(true)); }
    } else {
      x = main.querySelector('.notice'); if (x) teile.push(x.cloneNode(true));
      x = main.querySelector('.eil'); if (x && v === 'alle' && !x.hidden) dazu(abschnitt(x, v, false, 0));
      x = main.querySelector('.top'); if (x && v === 'alle' && !x.hidden) dazu(abschnitt(x, v, false, n));
      dazu(liste(main.querySelector('.feed-main'), v, true, n));
      if (!n) { x = document.createElement('p'); x.className = 'seite-leer'; x.textContent = 'Heute keine ' + label(v).textContent + '-Meldungen.'; teile.push(x); }
      x = main.querySelector('.more');
      if (x && n < MAX) { x = abschnitt(x, v, true, n); if (x.querySelector('li')) teile.push(x); }
    }
    el.firstChild.replaceChildren.apply(el.firstChild, teile);
  };
  var nachbarn = function () { var i = order.indexOf(vorn); fuelle(i - 1); fuelle(i + 1); };
  // Alle Seiten vorher in Ruhe füllen, die nächsten zuerst: Wird beim Gleiten etwas umgebaut, bleibt Safari kurz vor dem Ziel stehen (27.3)
  var bereiteVor = function (warte) {
    clearTimeout(bauUhr);
    bauUhr = setTimeout(function () {
      if (!offen || faehrt) return; // geht nach dem Ankommen weiter
      var hier = order.indexOf(offen), i = order.map(function (_, n) { return n; }).filter(function (n) { return n !== hier && seiten[n]._alt; })
        .sort(function (a, b) { return Math.abs(a - hier) - Math.abs(b - hier); })[0];
      if (i !== undefined) { fuelle(i); bereiteVor(30); }
    }, warte || 300);
  };
  var veraltet = function () { seiten.forEach(function (el) { el._alt = true; }); bereiteVor(); };

  // Ist die Liste gerollt, beginnt die Seite daneben trotzdem oben, gleich unter den Reitern.
  // Mit Innenabstand, nicht mit transform: Damit bleibt Safari 27.3 rund 13 px vor dem Ziel stehen (im Simulator gemessen, 24.12.2026).
  var anfang = function () { return bahn.getBoundingClientRect().top + scrollY - nav.offsetHeight; };
  var versetze = function () {
    var y = Math.max(0, Math.round(scrollY - anfang())), t = y ? y + 'px' : '';
    seiten.forEach(function (el) { var s = el.firstChild.style; if (s.paddingTop !== t) s.paddingTop = t; });
  };
  var platz = function (v) {
    offen = vorn = v;
    seiten.forEach(function (el, i) { el.classList.toggle('da', order[i] === v); });
    main.style.order = order.indexOf(v);
    nav.classList.remove('wischt'); alle('.vorn', nav).forEach(function (l) { l.classList.remove('vorn'); });
  };
  /** Rubrik über Reiter, Leiste oder Suche gewählt, oder die Breite hat sich geändert: ohne Bewegung dorthin. */
  var richte = function () {
    var v = gewaehlt(), geht = order.indexOf(v) >= 0 && !document.body.classList.contains('searching');
    faehrt = false; clearTimeout(uhr);
    bahn.classList.toggle('allein', !geht);
    if (!geht || !schmal()) { offen = vorn = null; breite = 0; main.style.order = ''; return; }
    platz(v);
    breite = bahn.clientWidth;
    bahn.scrollLeft = order.indexOf(v) * breite;
    versetze(); bereiteVor();
  };
  var pruefe = function () { setTimeout(function () { var v = gewaehlt(); if (v !== offen && (offen || order.indexOf(v) >= 0)) richte(); }, 0); };

  var zeige = function (v) {
    vorn = v;
    nav.classList.add('wischt'); alle('.vorn', nav).forEach(function (l) { l.classList.remove('vorn'); });
    var l = label(v), f = filter.getBoundingClientRect(), r = l.getBoundingClientRect();
    l.classList.add('vorn');
    if (filter.contains(l)) filter.scrollTo({ left: filter.scrollLeft + r.left - f.left - (f.width - r.width) / 2, behavior: 'smooth' });
  };
  var steht = function () { return Math.abs(bahn.scrollLeft - Math.round(bahn.scrollLeft / breite) * breite) < 1; };
  var ankommen = function () {
    clearTimeout(uhr);
    if (!offen || !faehrt || !steht()) return;
    faehrt = false;
    if (vorn !== offen) {
      var y = anfang();
      document.getElementById('f-' + vorn).checked = true;
      platz(vorn);
      if (scrollY > y) scrollTo(0, y);
    }
    versetze(); bereiteVor();
  };
  bahn.addEventListener('scroll', function () {
    if (!offen) return;
    if (bahn.clientWidth !== breite) { richte(); return; } // gedreht: Das ist kein Wischen
    var v = order[frontPage(bahn.scrollLeft, breite, order.length)], ruht = steht();
    if (!ruht) faehrt = true;
    if (v !== vorn) { faehrt = true; zeige(v); }
    clearTimeout(uhr); if (ruht) uhr = setTimeout(ankommen, RUHE);
  }, { passive: true });
  bahn.addEventListener('scrollend', function () {
    // Doch dazwischen stehen geblieben? Dann den Rest noch gleiten.
    if (offen && faehrt && !steht()) bahn.scrollTo({ left: order.indexOf(vorn) * breite, behavior: 'smooth' }); else ankommen();
  });
  bahn.addEventListener('pointerdown', function () { if (offen && !faehrt) { versetze(); nachbarn(); } }, { passive: true });
  addEventListener('scroll', function () { clearTimeout(rollUhr); rollUhr = setTimeout(function () { if (offen && !faehrt) versetze(); }, 120); }, { passive: true });
  addEventListener('resize', function () { if (bahn.clientWidth !== breite) richte(); });
  document.addEventListener('change', pruefe);
  document.addEventListener('click', function () { pruefe(); veraltet(); });
  ['nh-synced', 'nh-list'].forEach(function (t) { document.addEventListener(t, veraltet); });
  var sucht = document.body.classList.contains('searching');
  new MutationObserver(function () { var s = document.body.classList.contains('searching'); if (s !== sucht) { sucht = s; richte(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  richte();
})();`;
