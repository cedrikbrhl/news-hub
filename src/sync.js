/**
 * Abgleich zwischen Geräten (Cedrik, 22.12.2026) über die Datei daten.json im privaten Repository
 * cedrikbrhl/news-hub-daten. Der Schlüssel (fein abgestufter Token, nur dieses Repository, nur Inhalte)
 * liegt nur auf dem Gerät (localStorage 'nh-token'). Das ist das einzige Skript der Seite, das etwas verschickt,
 * und es spricht nur mit api.github.com. Ohne Schlüssel tut es nichts.
 *
 * Abgeglichen werden: Gemerktes (nh-saved), „Weniger von …“ (nh-less), Gesehenes (nh-seen), Gelesenes (nh-read).
 * Merken und „Weniger von …“ hinterlassen je Eintrag einen Zeitstempel (nh-marks: 's|<url>' bzw. 'l|<quelle>'),
 * damit eine Entfernung auf dem einen Gerät eine ältere Speicherung auf dem anderen schlägt.
 */
import { readFileSync } from 'node:fs';
import { pruneSeen, READ_DAYS } from './seen.js';

/** src/blatt.js als Text fürs Seitenskript, ohne Kommentare. Dieselbe Datei liegt in Duo und Bücherregal. */
const BLATT = readFileSync(new URL('./blatt.js', import.meta.url), 'utf8')
  .replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/^export /gm, '').replace(/\n\s*\n+/g, '\n');

export const SYNC_REPO = 'cedrikbrhl/news-hub-daten';

/** Zwei Stände zusammenführen; das Ergebnis hängt nicht von der Reihenfolge ab. */
export function mergeSync(a, b, now) {
  a = a || {}; b = b || {};
  var marks = {}, k, DAY = 864e5;
  [a.marks || {}, b.marks || {}].forEach(function (m) {
    for (var key in m) if (m[key] && (!marks[key] || m[key].t > marks[key].t)) marks[key] = m[key];
  });
  for (k in marks) if (!marks[k].on && now - marks[k].t > 60 * DAY) delete marks[k];
  var on = function (key) { return !marks[key] || marks[key].on; };
  var at = function (s) { var m = marks['s|' + s.u]; return m ? m.t : 0; };
  var have = {}, saved = [];
  (a.saved || []).concat(b.saved || []).forEach(function (s) {
    if (s && s.u && !have[s.u] && on('s|' + s.u)) { have[s.u] = 1; saved.push(s); }
  });
  saved = saved.map(function (s, i) { return [s, i]; })
    .sort(function (x, y) { return at(y[0]) - at(x[0]) || x[1] - y[1]; })
    .map(function (x) { return x[0]; }).slice(0, 100);
  var less = [];
  (a.less || []).concat(b.less || []).forEach(function (s) { if (s && less.indexOf(s) < 0 && on('l|' + s)) less.push(s); });
  var latest = function (x, y) {
    var o = {}, u;
    for (u in x || {}) o[u] = x[u];
    for (u in y || {}) if (!(o[u] >= y[u])) o[u] = y[u];
    return o;
  };
  // feste Reihenfolge der Schlüssel, damit gleiche Stände auch als Text gleich sind
  var sorted = function (o) { var r = {}; Object.keys(o).sort().forEach(function (key) { r[key] = o[key]; }); return r; };
  return { v: 1, saved: saved, marks: sorted(marks), less: less.sort(), seen: sorted(pruneSeen(latest(a.seen, b.seen), now)), read: sorted(pruneSeen(latest(a.read, b.read), now, READ_DAYS)) };
}

/** JSON → Base64 (UTF-8), wie die GitHub-Schnittstelle es erwartet. */
export function encodeContent(data) {
  var bytes = new TextEncoder().encode(JSON.stringify(data)), bin = '';
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function decodeContent(b64) {
  var bin = atob(String(b64).replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}

export const syncScript = () => `(function () {
  var READ_DAYS = ${READ_DAYS};
  ${pruneSeen.toString()}
  ${mergeSync.toString()}
  ${encodeContent.toString()}
  ${decodeContent.toString()}
  var URL = 'https://api.github.com/repos/${SYNC_REPO}/contents/daten.json';
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var token = function () { try { return localStorage.getItem('nh-token'); } catch (e) { return null; } };
  var local = function () { return { saved: get('nh-saved') || [], marks: get('nh-marks') || {}, less: get('nh-less') || [], seen: get('nh-seen') || {}, read: get('nh-read') || {} }; };
  var write = function (d) {
    put('nh-saved', d.saved); put('nh-marks', d.marks); put('nh-less', d.less); put('nh-seen', d.seen); put('nh-read', d.read);
    document.dispatchEvent(new Event('nh-synced'));
  };

  var box = document.querySelector('.sync-box');
  if (!box) return;
  var sum = box.querySelector('.sync-sum'), state = box.querySelector('.sync-state'), form = box.querySelector('.sync-form'),
    onRow = box.querySelector('.sync-on'), copyBtn = box.querySelector('.sync-copy'), offBtn = box.querySelector('.sync-off'),
    sheet = box.querySelector('.sync-sheet'), openBtn = box.querySelector('.sync-open'), closeBtn = box.querySelector('.sync-x');
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  // kind: off, on, busy, error – die Zeile zeigt es ruhig, das Fenster erklärt es
  var show = function (msg, short, kind) {
    var has = !!token();
    form.hidden = has; onRow.hidden = !has;
    state.textContent = msg;
    sum.textContent = short || (has ? 'Abgleich an' : 'Abgleich aus');
    box.setAttribute('data-state', kind || (has ? 'on' : 'off'));
  };
  var idle = function () {
    show(token() ? 'Verbunden.' : 'Nicht verbunden. Füge den Schlüssel von GitHub ein.');
  };

  var call = function (tok, opts) {
    opts = opts || {};
    return fetch(opts.method === 'PUT' ? URL : URL + '?t=' + Date.now(), {
      method: opts.method || 'GET', body: opts.body, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' }
    });
  };
  var last = null, busy = false;
  var sync = function (tries) {
    var tok = token();
    tries = tries || 0;
    if (!tok || busy) return;
    busy = true;
    box.setAttribute('data-state', 'busy');
    call(tok).then(function (res) {
      if (res.status === 404) return { data: null, sha: null };
      if (res.status === 401 || res.status === 403) throw 'auth';
      if (!res.ok) throw 'other';
      return res.json().then(function (b) { return { data: decodeContent(b.content || ''), sha: b.sha }; });
    }).then(function (r) {
      var mine = local(), merged = mergeSync(mine, r.data, Date.now()), s = JSON.stringify(merged);
      if (s !== JSON.stringify(mine)) write(merged);
      last = JSON.stringify(local());
      if (r.data && s === JSON.stringify(mergeSync(r.data, null, Date.now()))) return 'ok';
      var body = { message: 'Abgleich', content: encodeContent(merged) };
      if (r.sha) body.sha = r.sha;
      return call(tok, { method: 'PUT', body: JSON.stringify(body) }).then(function (res) {
        if (res.ok) return 'ok';
        if (res.status === 409 || res.status === 422) return 'again';
        if (res.status === 401 || res.status === 403 || res.status === 404) throw 'auth';
        throw 'other';
      });
    }).then(function (x) {
      busy = false;
      if (x === 'again' && tries < 3) { sync(tries + 1); return; }
      var d = new Date();
      var hm = two(d.getHours()) + ':' + two(d.getMinutes());
      show('Abgeglichen um ' + hm + ' Uhr.', 'Abgeglichen um ' + hm, 'on');
    }, function (e) {
      busy = false;
      if (e === 'auth') show('Der Schlüssel passt nicht oder darf nicht schreiben. Bitte trennen und neu eingeben.', 'Abgleich gestört', 'error');
      else if (e === 'other') show('GitHub antwortet gerade nicht. Die App versucht es später nochmal.', 'Abgleich später', 'off');
      else show('Offline. Die App gleicht ab, sobald wieder Netz da ist.', 'Offline', 'off');
    });
  };

  if (sheet && sheet.showModal) {
    // Fokus aufs Fenster selbst, damit beim Öffnen kein Fokusring am Schließen-Knopf hängt
    // Am Handy kommt es von unten, geht weich zu und lässt sich herunterziehen (24.12.2026)
    var vonUnten = (function () {${BLATT}
return vonUnten; })();
    var fenster = vonUnten(sheet, { schliesse: function () { zu(); }, gilt: function () { return matchMedia('(max-width:759px)').matches; } });
    var veil = null;
    var zu = function () {
      if (!sheet.open) return;
      var ort = fenster.ort();
      sheet.close();
      if (veil) veil.remove();
      if (matchMedia('(max-width:759px)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
        veil = document.createElement('div'); veil.className = 'sync-veil'; document.body.appendChild(veil);
        veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.24,.23,.16,1)', fill: 'forwards' });
      }
      sheet.classList.add('geht');
      fenster.zu(function () { sheet.classList.remove('geht'); if (veil) { veil.remove(); veil = null; } }, ort);
    };
    openBtn.addEventListener('click', function () {
      sheet.classList.remove('geht'); if (veil) { veil.remove(); veil = null; }
      sheet.showModal(); sheet.focus(); fenster.auf();
    });
    closeBtn.addEventListener('click', zu);
    sheet.addEventListener('cancel', function (e) { e.preventDefault(); zu(); });
    // Tipp neben das Fenster schließt es
    sheet.addEventListener('click', function (e) {
      if (e.target !== sheet) return;
      var r = sheet.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) zu();
    });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = form.querySelector('input').value.trim();
    if (!t) return;
    try { localStorage.setItem('nh-token', t); } catch (err) {}
    form.reset();
    show('Gleicht ab …', 'Gleicht ab …', 'busy');
    sync();
  });
  offBtn.addEventListener('click', function () {
    try { localStorage.removeItem('nh-token'); } catch (err) {}
    idle();
  });
  copyBtn.addEventListener('click', function () {
    var t = token();
    if (t && navigator.clipboard) navigator.clipboard.writeText(t).then(function () { show('Schlüssel kopiert. Auf dem anderen Gerät unter Quellen → Abgleich einfügen.'); });
  });

  idle();
  sync();
  // Während des Lesens höchstens einmal pro Minute, und beim Verlassen und Zurückkehren
  setInterval(function () { if (document.visibilityState === 'visible' && JSON.stringify(local()) !== last) sync(); }, 60000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' || JSON.stringify(local()) !== last) sync();
  });
})();`;
