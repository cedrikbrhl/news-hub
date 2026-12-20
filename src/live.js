/**
 * Kleine Helfer fürs Handy, die nur im Browser laufen und nur dort speichern (localStorage, nichts wird verschickt):
 * neu seit dem letzten Besuch, „vor 20 Min.“, Merken.
 * Die Funktionen sind eigenständig, weil sie als Text ins Seitenskript kopiert werden.
 */

/** Ein Besuch endet nach 30 Minuten Pause. Neu = beim vorigen Besuch nicht gezeigt. Beim ersten Besuch ist nichts neu. */
export function nextVisit(state, links, now) {
  var GAP = 30 * 60 * 1000, MAX = 600;
  var cap = function (l) { return l.slice(0, MAX); };
  if (!state || !state.cur) return { fresh: [], state: { prev: null, cur: cap(links), t: now } };
  var prev = state.prev, cur = state.cur;
  if (now - state.t > GAP) { prev = cur; cur = links.slice(); }
  else cur = cur.concat(links.filter(function (l) { return cur.indexOf(l) < 0; }));
  var fresh = prev ? links.filter(function (l) { return prev.indexOf(l) < 0; }) : [];
  return { fresh: fresh, state: { prev: prev, cur: cap(cur), t: now } };
}

/** „gerade eben“ / „vor N Min.“ in der ersten Stunde, sonst null (dann bleibt die Uhrzeit). */
export function relTime(t, now) {
  var d = now - t;
  if (!isFinite(d) || d < 0 || d >= 60 * 60 * 1000) return null;
  var m = Math.floor(d / 60000);
  return m < 1 ? 'gerade eben' : 'vor ' + m + ' Min.';
}

/** Merken umschalten: neu vorne anfügen, nochmal = entfernen; höchstens 100. */
export function toggleSaved(list, url, html) {
  var rest = list.filter(function (s) { return s.u !== url; });
  if (rest.length < list.length) return rest;
  return [{ u: url, h: html }].concat(rest).slice(0, 100);
}

export const liveScript = () => `(function () {
  ${nextVisit.toString()}
  ${relTime.toString()}
  ${toggleSaved.toString()}
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var href = function (li) { var a = li.querySelector('.item'); return a ? a.getAttribute('href') : null; };
  var feedLis = $$('.feed-main > li, .feed-more > li');

  // Neu seit deinem letzten Besuch
  var links = feedLis.map(href).filter(Boolean);
  var v = nextVisit(get('nh-visit'), links, Date.now());
  put('nh-visit', v.state);
  var fresh = {};
  v.fresh.forEach(function (l) { fresh[l] = 1; });
  feedLis.forEach(function (li) { if (fresh[href(li)]) li.classList.add('new'); });
  var box = document.querySelector('.fresh');
  if (box && v.fresh.length) { box.textContent = v.fresh.length + ' neu seit deinem letzten Besuch'; box.hidden = false; }

  // Uhrzeiten: frisch relativ, sonst passend zum heutigen Tag
  var tz = 'Europe/Berlin';
  var day = function (d) { return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d); };
  var clock = function (d) { return new Intl.DateTimeFormat('de-DE', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(d); };
  var label = function (t, now) {
    var r = relTime(t, now);
    if (r) return r;
    var d = new Date(t);
    if (day(d) === day(new Date(now))) return clock(d);
    if (day(d) === day(new Date(now - 864e5))) return 'gestern ' + clock(d);
    return new Intl.DateTimeFormat('de-DE', { timeZone: tz, day: 'numeric', month: 'short' }).format(d);
  };
  var times = function () {
    var now = Date.now();
    $$('time[datetime]').forEach(function (el) {
      var t = Date.parse(el.getAttribute('datetime'));
      if (isFinite(t)) el.textContent = label(t, now);
    });
  };
  times();
  setInterval(times, 60000);

  // Merken
  var list = document.querySelector('.feed-saved'), tabs = $$('.pin .n, .tabbar .n');
  var show = function () {
    var saved = get('nh-saved') || [], on = {};
    saved.forEach(function (s) { on[s.u] = 1; });
    if (list) list.innerHTML = saved.map(function (s) { return s.h; }).join('');
    $$('.save').forEach(function (b) {
      var li = b.closest('li'), yes = !!on[href(li)];
      b.setAttribute('aria-pressed', yes ? 'true' : 'false');
      var t = b.querySelector('.save-t');
      if (t) t.textContent = yes ? 'Gemerkt' : 'Merken';
    });
    document.body.classList.toggle('has-saved', saved.length > 0);
    tabs.forEach(function (n) { n.textContent = saved.length ? String(saved.length) : ''; });
    times();
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.save');
    if (!b) return;
    var li = b.closest('li'), copy = li.cloneNode(true);
    copy.classList.remove('new');
    copy.removeAttribute('data-big');
    copy.removeAttribute('data-tab');
    put('nh-saved', toggleSaved(get('nh-saved') || [], href(li), copy.outerHTML));
    show();
  });
  show();
})();`;
