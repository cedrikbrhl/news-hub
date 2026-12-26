import { pullScript } from './pull.js';
import { mixByRank, mixFeed, mergeStories, rank, TOPICS, topStories } from './mix.js';
import { renderSide, weatherChip } from './side.js';
import { swipeScript } from './swipe.js';
import { bahnScript } from './bahn.js';
import { liveScript } from './live.js';
import { barScript } from './bar.js';
import { seenScript } from './seen.js';
import { syncScript } from './sync.js';
import { backScript } from './back.js';

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const TZ = 'Europe/Berlin';
const fmt = (opts) => new Intl.DateTimeFormat('de-DE', { timeZone: TZ, ...opts });
const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const clock = (d) => fmt({ hour: '2-digit', minute: '2-digit' }).format(d);

function dateParts(d) {
  return { weekday: fmt({ weekday: 'long' }).format(d), day: fmt({ day: 'numeric', month: 'long' }).format(d), time: clock(d) };
}

/** Zeitangabe zum Artikel, bezogen auf den Bauzeitpunkt: „06:15“, „gestern 21:40“, „17. Dez.“. */
export function formatWhen(iso, now) {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  if (ymd(d) === ymd(now)) return clock(d);
  const [y, m, day] = ymd(now).split('-').map(Number);
  if (ymd(d) === ymd(new Date(Date.UTC(y, m - 1, day - 1, 12)))) return `gestern ${clock(d)}`;
  return fmt({ day: 'numeric', month: 'short' }).format(d);
}

const count = (s, re) => (s.match(re) ?? []).length;
const quotesBalanced = (s) =>
  count(s, /»/g) === count(s, /«/g) &&
  count(s, /"/g) % 2 === 0 &&
  (count(s, /„/g) === count(s, /“/g) || (count(s, /„/g) === 0 && count(s, /“/g) === count(s, /”/g)));

/** Dachzeile wie in der Zeitung: kurzer Vorspann vor dem ersten „: “ wandert über die Überschrift. */
export function splitKicker(title, lang = 'de') {
  const i = title.indexOf(': ');
  const none = { kicker: null, title };
  if (i <= 0 || i > 40) return none;
  const kicker = title.slice(0, i).trim();
  const rest = title.slice(i + 2).trim();
  if (!rest || !quotesBalanced(kicker)) return none;
  // Englische Titel nutzen den Doppelpunkt oft mitten im Satz; nur kurze Etiketten wie „Opinion“ oder „RUMOR“.
  if (lang === 'en' && kicker.split(/\s+/).length > 2) return none;
  return { kicker, title: rest };
}

const LOCK = '<svg class="lock" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.6 5.6V4a2.4 2.4 0 0 1 4.8 0v1.6" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2" y="5.4" width="8" height="5.6" rx="1.3" fill="currentColor"/></svg>';
const paidMark = (paid) => (paid === true ? `<span class="paid">${LOCK}Abo<span class="sr">, Bezahlartikel</span></span>` : '');
const badge = (s) => `<span class="src src-${esc(s.key)}">${esc(s.short)}</span>`;
const langOf = (s) => (s.lang && s.lang !== 'de' ? ` lang="${esc(s.lang)}"` : '');


/** Breite Bildversion bei Bildservern mit Größenparameter (KStA/Express, 9to5Mac); sonst unverändert. */
export function largeImage(url) {
  if (/^https:\/\/9to5mac\.com\//.test(url)) return url.replace(/\?w=\d+$/, '?w=1000');
  return /image\.ds\.dumont\.de/.test(url) ? url.replace(/([?&])w=\d+/, '$1w=1000') : url;
}

/**
 * Große Bilder im Wechsel, je Reiter gezählt: die erste Meldung mit Bild wird groß,
 * danach frühestens wieder nach vier normalen Meldungen. Liefert je Eintrag die Reiter, in denen er groß ist.
 */
export function bigPlan(entries, views) {
  const plan = entries.map(() => []);
  for (const v of views) {
    let since = null;
    entries.forEach((e, i) => {
      const visible = v === 'alle' ? !e.tabOnly && !e.inTop : (e.groups ?? [e.source?.group]).includes(v);
      if (!visible) return;
      if (e.image && (since === null || since >= 4)) { plan[i].push(v); since = 0; }
      else if (since !== null) since++;
    });
  }
  return plan;
}

const BOOKMARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/></svg>';

const DOTS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';

function renderItem(a, now, big = [], attrs = '') {
  const src = a.source;
  const { kicker, title } = splitKicker(a.title, src.lang);
  const by = a.author ? `<span class="by">${esc(a.author)}</span>` : '';
  const when = formatWhen(a.date, now);
  const time = when ? `<time datetime="${esc(a.date)}">${esc(when)}</time>` : '';
  const paid = paidMark(a.paid);
  const img = a.image ? `<span class="pic"><img src="${esc(big.length ? largeImage(a.image) : a.image)}" alt="" loading="lazy" decoding="async" width="76" height="76" onerror="this.parentNode.classList.add('nopic')"><span class="veil"></span></span>` : '';
  const lang = langOf(src);
  const also = a.also ?? [];
  const groups = a.groups ?? [src.group];
  const teaser = a.teaser ? `<p class="teaser"${lang}>${esc(a.teaser)}</p>` : '';
  const n = new Set([src.key, ...also.map((o) => o.source.key)]).size;
  const hot = n >= 3 ? `<p class="hot">In ${n} Quellen</p>` : '';
  return `<li data-g="${esc(groups.join(' '))}"${a.tabOnly ? ' data-tab' : ''}${big.length ? ` data-big="${big.join(' ')}"` : ''}${a.inTop ? ' data-top' : ''}${attrs}><a class="item" href="${esc(a.link)}">
<p class="meta">${[src, ...also.map((o) => o.source)].map(badge).join('')}${by}${paid}${time}</p>
<div class="row"><div class="head">${hot}${kicker ? `<p class="kicker"${lang}>${esc(kicker)}</p>` : ''}<h3${lang}>${esc(title)}</h3></div>${img}</div>
${teaser}</a><div class="act"><button class="save" type="button" aria-pressed="false">${BOOKMARK}<span class="save-t">Merken</span></button><details class="opts"><summary aria-label="Weitere Optionen">${DOTS}</summary><div class="menu"><button class="less" type="button" data-src="${esc(src.key)}" data-name="${esc(src.short ?? src.name)}">Weniger von ${esc(src.short ?? src.name)}</button></div></details></div></li>`;
}

const DARK_VARS = '--bg:#14181E;--surface:#14181E;--ink:#E3E7ED;--muted:#9AA4B2;--line:#2A313B;--accent:#8DB4DE;--zeit:#B4BCC8;--ksta:#7DB3E8;--spiegel:#F0895A;--express:#F27BA8;--nyt:#D6B06A;--polizei:#6FCF9F;--wdr:#4FC3CC;--stadt:#F7867B;--decoder:#B69CFF;--mac:#A5A8F5;--fuji:#B5D35C;--taz:#5BC27A;--utopia:#E3B341;--klima:#5CC8DC;--diewelt:#9DB7D5;--sz:#5FC4B8;--veg:#9BCB5A;--eatthis:#F59563;--blocktrainer:#F7A440;--btcecho:#6FB2E6;--hover:rgb(227 231 237/.05);--read:#6A7482;--wx-sun:#F5B83D;--wx-moon:#E8D28A;--wx-cloud:#A7B2C1;--wx-drop:#6AB0F0;--wx-snow:#A8D4F2;--wx-bolt:#F5C04A;--warn-fg:#F5A35C;--sev-minor:#F2C94C;--sev-moderate:#F59A4A;--sev-severe:#F27272;--sev-extreme:#C79BF2;color-scheme:dark';
const darkRules = (sel) => `${sel}{${DARK_VARS}}
${sel} .veil{background-color:rgb(255 255 255/.55);mix-blend-mode:multiply}
${sel} .item:visited .veil{background-color:rgb(20 24 30/.55)}
${sel} .is-read .item .veil{background-color:rgb(20 24 30/.55)}
${sel} .i-moon{display:none}${sel} .i-sun{display:block}`;
/** Dunkel, wenn das System dunkel ist und nicht „hell“ gewählt wurde, oder wenn „dunkel“ gewählt wurde. */
const DARK = `@media (prefers-color-scheme:dark){${darkRules(':root:not([data-theme=light])')}}
${darkRules(':root[data-theme=dark]')}`;

/** Reiter unter „Alle“; Technik und Umwelt zeigen dort nur ihre besten Artikel (siehe mixFeed). */
const GROUPS = [['koeln', 'Köln'], ['welt', 'Welt'], ['technik', 'Technik'], ['umwelt', 'Umwelt']];
const FILTER_CSS = [
  GROUPS.map(([g]) => `body:has(#f-${g}:checked) .feed li:not([data-g~="${g}"]),body:has(#f-${g}:checked) .more:not(:has([data-g~="${g}"]))`).join(',\n')
    + ',\nbody:has(#f-alle:checked) .feed li[data-tab],body:has(#f-alle:checked) .more:not(:has(li:not([data-tab]))){display:none}',
  '.feed-main::after{display:block;padding:1rem;color:var(--muted)}',
  ...GROUPS.map(([g, label]) => `body:has(#f-${g}:checked) .feed-main:not(:has([data-g~="${g}"]))::after{content:"Heute keine ${label}-Meldungen."}`),
  'body:has(#f-gemerkt:checked) .feed-main,body:has(#f-gemerkt:checked) .more,body:has(#f-gemerkt:checked) .end,body:has(#f-gemerkt:checked) .notice{display:none}',
  '.saved{display:none}body:has(#f-gemerkt:checked) .saved{display:block}.has-saved .saved-empty{display:none}',
  'body:not(:has(#f-alle:checked)) main :is(.top,.eil){display:none}body:has(#f-alle:checked) .feed li[data-top]{display:none}',
  `body:has(${['alle', ...GROUPS.map(([g]) => g)].map((v) => `#f-${v}:checked`).join(',')}) .feed li.less-hide{display:none}`,
].join('\n');

const VIEWS = ['alle', ...GROUPS.map(([g]) => g)];
/** Große Meldung nur im Reiter, für den sie eingeplant ist (siehe bigPlan). */
const bigSel = (part) => [...VIEWS.map((v) => `body:has(#f-${v}:checked) .feed-main li[data-big~="${v}"]${part}`), `.feed-top li[data-big]${part}`, `.feed-kopie li[data-big]${part}`].join(',');
const BIG_CSS = `${bigSel(' .row')}{flex-direction:column-reverse;gap:.8rem}
${bigSel(' .pic')}{width:100%;margin:.15rem 0 0;border-radius:10px}
${bigSel(' .item img')}{width:100%;height:auto;aspect-ratio:16/9}
${bigSel(' h3')}{font-size:1.3rem;line-height:1.28}
@media (min-width:760px){${bigSel(' .item')}{grid-template-columns:minmax(0,1fr)}
${bigSel(' .pic')}{grid-column:1;grid-row:2;margin:0 0 .9rem}
${bigSel(' .head')}{grid-row:3}
${bigSel(' .teaser')}{grid-row:4}
${bigSel(' .item img')}{aspect-ratio:2/1}
${bigSel(' h3')}{font-size:1.55rem}}`;

const CSS = `
:root{--card-pad:1rem;--bg:#FFFFFF;--surface:#FFFFFF;--ink:#1C2430;--muted:#5B6675;--line:#E1E6EC;--accent:#2F5D8A;--wx-sun:#D98E04;--wx-moon:#A8861C;--wx-cloud:#8391A3;--wx-drop:#2B7BC8;--wx-snow:#4A9AD0;--wx-bolt:#D98E04;--warn-fg:#B54708;--sev-minor:#B38300;--sev-moderate:#D9620B;--sev-severe:#C62828;--sev-extreme:#7B1FA2;
--zeit:#4B5563;--ksta:#1F6FB2;--spiegel:#C9480F;--express:#C2185B;--nyt:#8A6420;--polizei:#2E7D5B;
--wdr:#0E7C86;--stadt:#B42318;--decoder:#6D28D9;--mac:#4338CA;--fuji:#5F7F0E;--taz:#15803D;--utopia:#A16207;--klima:#0E7490;--diewelt:#1E3A5F;--sz:#0F766E;--veg:#4D7C0F;--eatthis:#C2410C;--blocktrainer:#B45309;--btcecho:#0369A1;--hover:rgb(28 36 48/.04);--read:#8D97A4;
--serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
--sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color-scheme:light}
${DARK}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 var(--sans)}
html,body{overflow-x:clip}
main{touch-action:pan-y pinch-zoom}
.teaser,.kicker{overflow-wrap:anywhere}
.wrap{max-width:42rem;margin:0 auto;padding:0 1rem 4rem}
header{padding:.9rem .25rem 1.4rem}
@media (max-width:759px){header{padding-top:calc(.9rem + env(safe-area-inset-top))}}
.bar{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin:0 0 2rem}
.brand{display:flex;align-items:center;gap:.6rem;margin:0;white-space:nowrap;font:600 1.05rem/1 var(--serif);letter-spacing:.01em}
.mark{display:grid;place-items:center;width:1.9rem;height:1.9rem;border-radius:.5rem;background:color-mix(in srgb,var(--ink) 7%,transparent);font:600 1.2rem/1 var(--serif)}
.tools{display:flex;align-items:center;gap:.4rem}
.wxchip{display:flex;align-items:center;gap:.3rem;margin-right:.35rem;font:600 .95rem/1 var(--sans);font-variant-numeric:tabular-nums}
.wxchip svg{width:1.25rem;height:1.25rem;color:var(--muted)}
.wxchip .warn-i{width:1.1rem;height:1.1rem;color:var(--sev)}
.sev-minor{--sev:var(--sev-minor)}.sev-moderate{--sev:var(--sev-moderate)}.sev-severe{--sev:var(--sev-severe)}.sev-extreme{--sev:var(--sev-extreme)}
.warns{display:grid;gap:.6rem;margin:0 0 1.3rem}
.warns[hidden],.warn[hidden]{display:none}
.warn{padding:.7rem .85rem;border-left:3px solid var(--sev);border-radius:.6rem;background:color-mix(in srgb,var(--sev) 12%,transparent)}
.warn-h{display:flex;flex-wrap:wrap;align-items:center;gap:.15rem .45rem;margin:0;font-size:.92rem;line-height:1.3}
.warn-i{width:1.1rem;height:1.1rem;flex:none;color:var(--sev)}
.warn-t{width:100%;padding-left:1.55rem;color:var(--muted);font-size:.8rem}
.warn-d{margin:.4rem 0 0;font-size:.85rem;line-height:1.45}
.stale{width:fit-content;margin:.6rem 0 0;padding:.3rem .75rem;border-radius:999px;background:color-mix(in srgb,var(--warn-fg) 14%,transparent);color:var(--warn-fg);font-size:.875rem;font-weight:600}
.stale[hidden]{display:none}
.search{margin:-1rem 0 1.6rem}
.search[hidden]{display:none}
.sfield{position:relative}
.search input::-webkit-search-cancel-button{display:none}
.search-x{position:absolute;top:50%;right:.35rem;display:grid;place-items:center;width:2.25rem;height:2.25rem;padding:0;border:0;border-radius:50%;background:color-mix(in srgb,var(--ink) 9%,transparent);color:var(--ink);cursor:pointer;transform:translateY(-50%)}
.search-x[hidden]{display:none}
.search-x svg{width:1rem;height:1rem}
.search-x:focus-visible{outline:3px solid var(--accent);outline-offset:1px}
.search input{width:100%;min-height:46px;padding:0 3rem 0 1.1rem;border:1px solid var(--line);border-radius:999px;background:color-mix(in srgb,var(--ink) 4%,transparent);color:var(--ink);font:16px/1.2 var(--sans)}
.search input:focus-visible{outline:3px solid var(--accent);outline-offset:1px}
.hits{margin:.55rem .5rem 0;color:var(--muted);font-size:.875rem}
.hits:empty{display:none}
/* Ab hier schon gesehen (Cedrik, 21.12.2026) */
.feed li.seen-sep{display:flex;align-items:center;gap:.8rem;padding:1.2rem 0 .6rem;border:0;color:var(--muted);font-size:.8rem;letter-spacing:.01em;background:none}
.seen-sep::before,.seen-sep::after{content:"";flex:1;height:1px;background:var(--line)}
body.searching .feed-main>li:not(.hit),body.searching .feed-more>li:not(.hit){display:none!important}
body.searching .feed-main>li.hit,body.searching .feed-more>li.hit{display:list-item!important}
body.searching .more{display:block!important}
body.searching .eil,body.searching .top,body.searching .more-head,body.searching .more-sub,body.searching .saved,body.searching .notice{display:none!important}
.tool{display:grid;place-items:center;width:2.75rem;height:2.75rem;padding:0;border:0;border-radius:50%;background:color-mix(in srgb,var(--ink) 6%,transparent);color:var(--ink);cursor:pointer}
.tool:hover{background:color-mix(in srgb,var(--ink) 11%,transparent)}
.tool:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.tool[hidden]{display:none}
.tool svg{width:1.2rem;height:1.2rem}
@media (max-width:430px){.bar{gap:.5rem}.tools{gap:.3rem}.tool{width:2.5rem;height:2.5rem}.wxchip{margin-right:.15rem}}
.i-sun{display:none}
.reload svg{transition:transform .45s ease}
.reload:active svg{transform:rotate(160deg)}
@media (prefers-reduced-motion:reduce){.reload svg{transition:none}}
/* Herunterziehen zum Neuladen (src/pull.js) */
.pull{position:fixed;z-index:6;top:calc(env(safe-area-inset-top) + .5rem);left:50%;display:grid;place-items:center;width:2.4rem;height:2.4rem;margin-left:-1.2rem;border-radius:50%;background:color-mix(in srgb,var(--ink) 8%,var(--bg));color:var(--muted);opacity:0;pointer-events:none}
.pull svg{width:1.2rem;height:1.2rem}
.pull.ready,.pull.busy{color:var(--accent)}
.pull.busy{opacity:1;animation:spin .8s linear infinite}
@media (prefers-reduced-motion:reduce){.pull.busy{animation:none}}
@media (prefers-reduced-motion:no-preference){@keyframes sw-l{from{opacity:0;transform:translateX(12px)}}@keyframes sw-r{from{opacity:0;transform:translateX(-12px)}}main.swipe-l{animation:sw-l .28s cubic-bezier(.2,.7,.2,1)}main.swipe-r{animation:sw-r .28s cubic-bezier(.2,.7,.2,1)}}
.weekday{font:600 clamp(2.6rem,12vw,3.6rem)/1 var(--serif);letter-spacing:-0.02em;margin:0}
.day{font:400 1.35rem/1.3 var(--serif);margin:.35rem 0 0}
.updated{display:flex;flex-direction:column;align-items:flex-start;gap:.55rem;color:var(--muted);font-size:.875rem;margin:1rem 0 0}
.dots{display:flex;gap:.3rem}
.dot{width:.42rem;height:.42rem;border-radius:50%;background:var(--c);opacity:.5}
nav{position:sticky;top:0;z-index:2;margin:0 -1rem;padding:.4rem 1rem;background:color-mix(in srgb,var(--bg) 88%,transparent);
border-bottom:1px solid var(--line);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
.filter{display:flex;gap:.25rem;margin:0 -.4rem;padding:0;border:0;min-width:0;overflow-x:auto;scrollbar-width:none}
.pin input,.filter input{position:absolute;opacity:0;pointer-events:none}
.pin label,.filter label{display:flex;align-items:center;flex:none;min-height:44px;padding:0 .85rem;border-radius:999px;
font:600 .95rem/1 var(--sans);color:var(--muted);cursor:pointer}
.pin label:hover,.filter label:hover{color:var(--ink)}
.pin input:checked+label,.filter input:checked+label{background:color-mix(in srgb,var(--ink) 9%,transparent);color:var(--ink)}
.pin input:focus-visible+label,.filter input:focus-visible+label{outline:3px solid var(--accent);outline-offset:1px}
${FILTER_CSS}
.nav-h,.by-src{display:none}
.cats{display:flex;align-items:center}
.cats .filter{flex:1}
.pin{flex:none;margin-left:.35rem;padding-left:.35rem;border-left:1px solid var(--line)}
.pin label{gap:.35rem;padding:0 .75rem}
.pin svg{width:1.1rem;height:1.1rem}
.pin .t{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sw{flex:none;width:.5rem;height:.5rem;margin-right:.6rem;border-radius:50%;background:var(--c)}
.more{margin-top:2.25rem}
.more-head{display:flex;align-items:center;gap:.75rem;margin:0;font:600 1.15rem/1.2 var(--serif)}
.more-head::after{content:"";flex:1;border-top:1px solid var(--line)}
.more-sub{color:var(--muted);font-size:.85rem;margin:.2rem 0 .4rem}
.end{color:var(--muted);font-size:.9rem;text-align:center;margin:2.5rem 0 0}
main{margin-top:.5rem}
/* Rubriken nebeneinander, gerollt wie auf dem iPhone üblich (src/bahn.js) */
.bahn{display:contents}
.seite{display:none}
.seite .saved{display:block}
.seite-leer{padding:1rem;margin:0;color:var(--muted)}
/* position:relative hält die unsichtbaren Vorlesetexte (.sr) der Vorschauen in der Bahn. Sonst wird die Seite auf dem iPhone breiter als der Bildschirm und lässt sich herauszoomen. */
@media (max-width:1179px){
.bahn{display:flex;position:relative;align-items:flex-start;margin:.5rem -1rem 0;min-height:100vh;min-height:100dvh;overflow:auto hidden;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;scrollbar-width:none}
.bahn::-webkit-scrollbar{display:none}
.bahn>*{flex:none;width:100%;margin:0;padding:0 1rem;overflow-x:clip;scroll-snap-align:start;scroll-snap-stop:always}
.bahn>main{touch-action:pan-x pan-y pinch-zoom}
/* Chrome: ohne contain bleibt nach dem Wischen das senkrechte Rollen stehen. iPhone (Safari 27.3): mit contain oder transform rastet die Bahn 13 px vor dem Ziel ein. Beides gemessen am 24.12.2026. */
.bahn>.seite{display:block;align-self:stretch;contain:strict}
@supports (-webkit-touch-callout:none){.bahn>.seite{align-self:flex-start;height:0;contain:none}}
.bahn>.seite.da,.bahn.allein>.seite,body.searching .seite{display:none}}
.feed{list-style:none;margin:0 -1rem;padding:0}
.feed li{border-bottom:1px solid var(--line)}
.item{display:block;padding:1.15rem var(--card-pad) 1.25rem;color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent}
@media (hover:hover){.feed li:hover{background:var(--hover)}}
.meta{display:flex;align-items:baseline;gap:.55rem;margin:0 0 .5rem;font-size:.78rem;line-height:1.3;color:var(--muted);min-width:0}
.src{flex:none;font-weight:650;color:var(--c,var(--accent))}
.src::before{content:"";display:inline-block;width:.5rem;height:.5rem;border-radius:2px;background:currentColor;margin-right:.35rem;vertical-align:.05em}
.src-zeit{--c:var(--zeit)}.src-ksta{--c:var(--ksta)}.src-spiegel{--c:var(--spiegel)}
.src-express{--c:var(--express)}.src-nyt{--c:var(--nyt)}.src-polizei{--c:var(--polizei)}
.src-wdr{--c:var(--wdr)}.src-stadt{--c:var(--stadt)}.src-decoder{--c:var(--decoder)}.src-mac{--c:var(--mac)}.src-fuji{--c:var(--fuji)}.src-taz{--c:var(--taz)}.src-utopia{--c:var(--utopia)}.src-klima{--c:var(--klima)}.src-diewelt{--c:var(--diewelt)}.src-sz{--c:var(--sz)}.src-veg{--c:var(--veg)}.src-eatthis{--c:var(--eatthis)}.src-blocktrainer{--c:var(--blocktrainer)}.src-btcecho{--c:var(--btcecho)}
.by{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.meta time{flex:none;margin-left:auto;font-variant-numeric:tabular-nums}
.row{display:flex;gap:.9rem;align-items:flex-start}
.head{flex:1;min-width:0}
.kicker{margin:0 0 .1rem;font:600 .85rem/1.3 var(--sans);color:var(--muted)}
h3{font:600 1.1rem/1.32 var(--serif);margin:0;overflow-wrap:break-word;text-wrap:pretty}
h3{-webkit-hyphens:auto;hyphens:auto;hyphenate-limit-chars:10 4 4;-webkit-hyphenate-limit-before:4;-webkit-hyphenate-limit-after:4}
.item:visited .paid,.item:visited h3,.item:visited .kicker,.item:visited .teaser,.item:visited .src,.item:visited .by,.item:visited time{color:var(--read)}
/* auf dem anderen Gerät gelesen (Abgleich) */
.is-read .item .paid,.is-read .item h3,.is-read .item .kicker,.is-read .item .teaser,.is-read .item .src,.is-read .item .by,.is-read .item time{color:var(--read)}
.pic{position:relative;flex:none;align-self:start;margin-top:.1rem;border-radius:8px;overflow:hidden;line-height:0}
.item img{display:block;width:76px;height:76px;object-fit:cover;background:var(--line)}
/* Platzhalter, wenn ein Bild nicht lädt (Cedrik, 21.12.2026) */
.pic.nopic{background:var(--line)}
.pic.nopic img{visibility:hidden}
.pic.nopic::before{content:"";position:absolute;inset:0;margin:auto;width:30%;max-width:44px;aspect-ratio:1;background:var(--muted);opacity:.45;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.6' stroke-linejoin='round' stroke-linecap='round'%3E%3Crect x='3' y='4.5' width='18' height='15' rx='2.5'/%3E%3Ccircle cx='8.5' cy='9.5' r='1.6'/%3E%3Cpath d='m3.5 17 5-5 4 4 2.5-2.5 5.5 5.5'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.6' stroke-linejoin='round' stroke-linecap='round'%3E%3Crect x='3' y='4.5' width='18' height='15' rx='2.5'/%3E%3Ccircle cx='8.5' cy='9.5' r='1.6'/%3E%3Cpath d='m3.5 17 5-5 4 4 2.5-2.5 5.5 5.5'/%3E%3C/svg%3E") center/contain no-repeat}
.veil{position:absolute;inset:0;background-color:rgb(0 0 0/.55);mix-blend-mode:screen;pointer-events:none}
.item:visited .veil{background-color:rgb(255 255 255/.55)}
.is-read .item .veil{background-color:rgb(255 255 255/.55)}
.teaser{margin:.55rem 0 0;color:var(--muted);font-size:.95rem;line-height:1.55}
.hot{display:inline-flex;margin:0 0 .4rem;padding:.15rem .55rem;border-radius:999px;background:color-mix(in srgb,var(--accent) 14%,transparent);color:var(--accent);font:650 .75rem/1.3 var(--sans)}
.feed li>.item{padding-bottom:.4rem}
.act{display:flex;justify-content:flex-end;padding:0 .4rem .5rem}
.save{display:inline-flex;align-items:center;gap:.35rem;min-height:2.5rem;padding:0 .65rem;border:0;border-radius:999px;background:none;color:var(--muted);font:600 .8rem/1 var(--sans);cursor:pointer;-webkit-tap-highlight-color:transparent}
.save svg{width:1rem;height:1rem}
.opts{position:relative}
.opts summary{display:inline-flex;align-items:center;justify-content:center;width:2.5rem;height:2.5rem;border-radius:999px;color:var(--muted);cursor:pointer;list-style:none;-webkit-tap-highlight-color:transparent}
.opts summary::-webkit-details-marker{display:none}
.opts summary svg{width:1.1rem;height:1.1rem}
.opts summary:focus-visible{outline:3px solid var(--accent);outline-offset:-3px}
.opts[open] summary{color:var(--ink);background:color-mix(in srgb,var(--ink) 8%,transparent)}
.menu{position:absolute;right:0;bottom:calc(100% + .3rem);z-index:6;min-width:12rem;padding:.3rem;border:1px solid var(--line);border-radius:12px;background:var(--surface);box-shadow:0 8px 24px rgb(0 0 0/.14)}
.menu button{display:block;width:100%;min-height:2.6rem;padding:0 .8rem;border:0;border-radius:8px;background:none;color:var(--ink);font:500 .9rem/1.2 var(--sans);text-align:left;cursor:pointer}
.menu button:focus-visible{outline:3px solid var(--accent);outline-offset:-3px}
@media (hover:hover){.opts summary:hover{color:var(--ink)}.menu button:hover{background:var(--hover)}}
.top{margin-bottom:1.5rem}
/* Eilmeldung (Cedrik, 25.12.2026): „ganz oben und markiert“ */
.eil{margin:0 0 1.75rem;padding-top:1rem;border-radius:16px;background:color-mix(in srgb,var(--sev-severe) 11%,transparent)}
.eil-h{display:flex;width:fit-content;align-items:center;gap:.35rem;margin:0 var(--card-pad);padding:.32rem .75rem .32rem .55rem;border-radius:999px;background:var(--sev-severe);color:var(--bg);font:700 .85rem/1.2 var(--sans)}
.eil-h svg{width:.95rem;height:.95rem}
.eil .feed{margin:0}
.eil .feed li:last-child{border-bottom:0}
.eil .item{padding-top:.8rem}
.top :is(.feed-top,.feed-kopie){border-bottom:1px solid var(--line)}.top .more-head::after{content:none}
.less-box{margin:1rem .4rem;padding:.8rem 1rem;border:1px solid var(--line);border-radius:12px;color:var(--muted);font-size:.9rem}
.less-box p{margin:0 0 .5rem}
.less-list{color:var(--ink);font-weight:600}
.less-reset{min-height:2.5rem;padding:0 .9rem;border:1px solid var(--line);border-radius:999px;background:none;color:var(--ink);font:600 .85rem/1 var(--sans);cursor:pointer}
.less-reset:focus-visible{outline:3px solid var(--accent)}
.reload[aria-busy="true"] svg{animation:spin 1s linear infinite}
/* Abgleich zwischen Geräten (Cedrik, 22.12.2026): nur unter „Quellen“ und am Desktop unten in der Seitenleiste */
.sync-box{display:none;margin:1.6rem .4rem 1rem}
body:has(#f-quellen:checked) .sync-box{display:block}
.sync-open{display:inline-flex;align-items:center;gap:.5rem;min-height:2.6rem;padding:0 .2rem;border:0;background:none;color:var(--muted);font:500 .85rem/1 var(--sans);cursor:pointer;-webkit-tap-highlight-color:transparent}
.sync-open .cloud{flex:none;position:relative}
.sync-box[data-state="off"] .cloud{opacity:.55}
.sync-box[data-state="on"] .cloud{color:var(--accent)}
.sync-box[data-state="busy"] .cloud{animation:sync-breathe 1.4s ease-in-out infinite}
.sync-box[data-state="error"] .sync-sum::before{content:"";display:inline-block;width:.45rem;height:.45rem;margin-right:.4rem;border-radius:50%;background:var(--sev-severe);vertical-align:.08em}
@keyframes sync-breathe{50%{opacity:.35}}
.sync-sheet{margin:auto auto 0;width:100%;max-width:100%;max-height:85vh;padding:1.4rem 1.25rem calc(1.4rem + env(safe-area-inset-bottom));border:0;border-radius:22px 22px 0 0;background:var(--bg);color:var(--ink);box-shadow:0 -8px 40px rgb(0 0 0/.18)}
.sync-sheet:focus{outline:none}
.sync-sheet[open]::backdrop{animation:sheet-dim .46s cubic-bezier(.24,.23,.16,1)}
@keyframes sheet-dim{from{opacity:0}}
@media (max-width:759px){.sync-sheet{overscroll-behavior:contain;will-change:transform}.sync-sheet::before{content:"";position:absolute;top:.5rem;left:50%;width:38px;height:5px;margin-left:-19px;border-radius:3px;background:var(--line)}
/* Schon zu, das Bild gleitet nur noch hinaus (src/blatt.js) */
.sync-sheet.geht{display:block;position:fixed;inset:auto 0 0;z-index:20;pointer-events:none}
.sync-veil{position:fixed;inset:0;z-index:19;background:rgb(10 14 20/.35);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);pointer-events:none}}
.sync-sheet::backdrop{background:rgb(10 14 20/.35);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
@media (min-width:760px){.sync-sheet{margin:auto;max-width:26rem;padding:1.6rem 1.5rem;border-radius:18px;box-shadow:0 20px 60px rgb(0 0 0/.22)}.sync-sheet[open]{animation:sheet-in .2s ease-out}}
@keyframes sheet-in{from{opacity:0;transform:scale(.97)}}
@media (prefers-reduced-motion:reduce){.sync-sheet[open],.sync-box[data-state="busy"] .cloud{animation:none}}
.sync-sheet h2{margin:0 2.5rem .6rem 0;font:700 1.2rem/1.2 var(--sans)}
.sync-x{position:absolute;top:1rem;right:1rem;display:grid;place-items:center;width:2.2rem;height:2.2rem;border:0;border-radius:50%;background:color-mix(in srgb,var(--ink) 7%,transparent);color:var(--ink);cursor:pointer}
.sync-what{margin:0 0 .9rem;color:var(--muted);font-size:.9rem;line-height:1.45}
.sync-state{margin:0 0 1rem;font:600 .9rem/1.4 var(--sans)}
.sync-state:empty{display:none}
.sync-form,.sync-on{display:flex;flex-wrap:wrap;gap:.6rem}
.sync-form[hidden],.sync-on[hidden]{display:none}
.sync-form input{flex:1 1 10rem;min-width:0;min-height:2.75rem;padding:0 .9rem;border:1px solid var(--line);border-radius:12px;background:none;color:var(--ink);font:400 1rem var(--sans)}
.sync-form button,.sync-on button{min-height:2.75rem;padding:0 1.1rem;border:1px solid var(--line);border-radius:999px;background:none;color:var(--ink);font:600 .9rem/1 var(--sans);cursor:pointer}
.sync-form button{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.sync-on .sync-off{color:var(--sev-severe)}
.sync-open:focus-visible,.sync-sheet button:focus-visible,.sync-form input:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
@keyframes spin{to{transform:rotate(360deg)}}
.save[aria-pressed=true]{color:var(--accent)}
.save[aria-pressed=true] svg{fill:currentColor}
.save:focus-visible{outline:3px solid var(--accent);outline-offset:-3px}
@media (hover:hover){.save:hover{color:var(--ink)}}
li.new .meta time::before{content:"Neu";display:inline-block;margin-right:.45rem;padding:.05rem .4rem;border-radius:999px;background:var(--accent);color:var(--bg);font-weight:650}
.fresh{margin:0;color:var(--accent);font-weight:600}
.fresh[hidden]{display:none}
.saved-empty{padding:1rem;color:var(--muted)}
.paid{display:inline-flex;align-items:center;gap:.25rem;flex:none;padding:.1rem .45rem;border-radius:999px;background:color-mix(in srgb,var(--ink) 7%,transparent);color:var(--ink);font-weight:600}
.lock{display:block;width:.7rem;height:.7rem}
.meta .paid{margin-left:auto}
.meta .paid+time{margin-left:0}
/* Vier Quellen: Die Uhrzeit rückt in die nächste Zeile, statt aus dem Bild zu ragen (24.12.2026) */
.meta:has(.src~.src~.src~.src){flex-wrap:wrap;row-gap:.2rem}
.notice{color:var(--muted);font-size:.875rem;margin:0 .25rem .75rem}
a:focus-visible{outline:3px solid var(--accent);outline-offset:-3px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
footer{color:var(--muted);font-size:.8rem;text-align:center;margin-top:3rem}
@media (min-width:760px){.wrap{max-width:52rem}
header{display:grid;grid-template-columns:1fr auto;column-gap:2rem}
.bar{grid-column:1/-1}
.search{grid-column:1/-1;grid-row:2}
.weekday{grid-row:3}
.fresh{grid-column:1;grid-row:5}
.stale{grid-column:2;grid-row:5;justify-self:end}
.weekday,.day{grid-column:1}
.day{grid-column:1;grid-row:4}
.updated{grid-column:2;grid-row:3/span 2;align-self:end;align-items:flex-end;margin:0 0 .3rem;text-align:right}
.feed{margin:0}
:root{--card-pad:.9rem}
.item{padding:1.35rem var(--card-pad) 1.4rem}
.top .more-head,.top .more-sub{padding-inline:var(--card-pad)}
.meta{margin-bottom:.55rem}
.kicker{margin-bottom:.2rem}
h3{font-size:1.25rem;line-height:1.32}
.teaser{font-size:1rem;line-height:1.6;margin-top:.6rem}
.item img{width:120px;height:90px}
.item{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:1.1rem}
.item .meta{grid-column:1/-1}
.item .row{display:contents}
.item .head{grid-column:1}
.item .pic{grid-column:2;grid-row:2/span 2}
.item .teaser{grid-column:1}
.feed li>.item{padding-bottom:.5rem}
.act{padding:0 .3rem .6rem}}
${BIG_CSS}
.side{display:none}
.side h2{margin:0 0 .9rem;font:600 .8rem/1.2 var(--sans);color:var(--muted)}
.wx{padding-bottom:1rem;border-bottom:1px solid var(--line)}
.now{display:flex;align-items:center;gap:.8rem;margin:0 0 1.1rem}
.temp{font:600 2.4rem/1 var(--serif);letter-spacing:-.02em}
.sub{display:block;margin:.15rem 0 0;color:var(--muted);font-size:.8rem}
.wxi{width:1.35rem;height:1.35rem;flex:none;vertical-align:middle}
.wxi.big{width:2.9rem;height:2.9rem;stroke-width:1.6}
.wxi.drop{width:.85rem;height:.85rem;margin-right:.15rem;vertical-align:-.1em}
.wxi .w-sun{color:var(--wx-sun)}.wxi .w-moon{color:var(--wx-moon)}.wxi .w-cloud{color:var(--wx-cloud)}.wxi .w-drop{color:var(--wx-drop)}.wxi .w-snow{color:var(--wx-snow)}.wxi .w-bolt{color:var(--wx-bolt)}
.wxi .w-sun circle{fill:color-mix(in srgb,var(--wx-sun) 25%,transparent)}
.now .rain-now{margin:0 0 0 auto;font-size:.85rem;font-variant-numeric:tabular-nums}
.days{width:100%;table-layout:fixed;border-collapse:collapse;font-size:.9rem;line-height:1.3}
.days th,.days td{padding:.7rem 0;border-top:1px solid var(--line);vertical-align:middle}
.days th{width:26%;text-align:left;font-weight:600}
.days .i{width:18%;text-align:center}
.days .r{width:26%;padding-left:.6rem;color:var(--muted);font-size:.85rem;white-space:nowrap;font-variant-numeric:tabular-nums}
.days .t{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.days .wxi:not(.drop){width:1.6rem;height:1.6rem}
.lo{color:var(--muted)}
.sunline{display:flex;gap:1.4rem;margin-top:.9rem;font-variant-numeric:tabular-nums}
.sunline span{display:inline-flex;align-items:center;gap:.35rem}
.sunline .wxi{width:1.1rem;height:1.1rem}
.facts{margin:0}
.facts div{display:grid;grid-template-columns:1fr auto;align-items:baseline;column-gap:1rem;padding:.8rem 0;border-bottom:1px solid var(--line)}
.facts dt{font-size:.85rem;font-weight:600}
.facts dd{margin:0;text-align:right}
.facts b{font:600 1.05rem/1.2 var(--serif)}
.facts .fine{grid-column:1/-1;margin-top:.3rem;text-align:left;color:var(--muted);font-size:.75rem;line-height:1.4}
.aqi{display:inline-block;padding:.15rem .6rem;border-radius:999px;font:600 .85rem/1.2 var(--sans);color:var(--q);background:color-mix(in srgb,var(--q) 14%,transparent)}
.aqi-1,.aqi-2{--q:var(--polizei)}.aqi-3{--q:var(--utopia)}.aqi-4,.aqi-5,.aqi-6{--q:var(--stadt)}
.credit{margin:1rem 0 0;color:var(--muted);font-size:.72rem;line-height:1.4}
@media (min-width:1180px){
.wrap{max-width:none;padding:0 2rem 4rem;display:grid;grid-template-columns:minmax(10rem,1fr) minmax(0,52rem) minmax(16rem,1fr);column-gap:2.5rem}
header{grid-column:2}
nav{grid-column:1;justify-self:start;width:10rem;grid-row:2;align-self:start;position:sticky;top:1.5rem;max-height:calc(100vh - 3rem);overflow-y:auto;scrollbar-width:thin;margin:0;padding:0;background:none;border:0;-webkit-backdrop-filter:none;backdrop-filter:none}
.filter{flex-direction:column;gap:.15rem;margin:0;overflow:visible}
.filter label,.pin label{min-height:40px}
.cats{display:block}
.pin{margin:.15rem 0 0;padding:0;border:0}
.pin label{gap:.5rem;padding:0 .85rem}
.pin .t{position:static;width:auto;height:auto;overflow:visible;clip:auto}
.nav-h{display:block;margin:0 0 .5rem .85rem;font:600 .8rem/1.2 var(--sans);color:var(--muted)}
.filter+.nav-h,.cats+.nav-h{margin-top:1.6rem}
.by-src{display:flex}
.sync-box{display:block;margin:1.2rem 0 0 .65rem}
.extra{display:none;flex-direction:column;gap:.15rem}
#more-src:checked~.extra,.extra:has(input:checked){display:flex}
.toggle{position:absolute;opacity:0;pointer-events:none}
.by-src .more-src{display:flex;align-items:center;min-height:32px;padding:0 .85rem;border-radius:999px;font:500 .85rem/1 var(--sans);color:var(--accent);cursor:pointer}
.more-src:hover{text-decoration:underline}
.toggle:focus-visible+.extra+.more-src{outline:3px solid var(--accent);outline-offset:1px}
#more-src:checked~.more-src .m,.more-src .l{display:none}
#more-src:checked~.more-src .l{display:inline}
.by-src .extra:has(input:checked)+.more-src{display:none}
.by-src label{min-height:28px;font-weight:500;font-size:.9rem}
.dots{display:none}
.wxchip{display:none}
main{grid-column:2;grid-row:2;margin-top:0}
.side{display:block;grid-column:3;justify-self:end;width:16rem;grid-row:2;align-self:start;position:sticky;top:1.5rem}
footer{grid-column:2}}
`;

const MORE_MAX = 40;
const stamp = (a) => (a.date ? Date.parse(a.date) : 0);

/**
 * Oben die nach Wichtigkeit gemischte Liste, darunter „Weitere Artikel“ (neueste zuerst, höchstens 40).
 * Doppelte Geschichten werden über beide Teile hinweg zusammengefasst; der obere Eintrag gewinnt.
 */
function splitEntries(sections, breaking) {
  // Dieselbe Seite wie die Eilmeldung (oft ein Liveblog) steht nur einmal da
  const page = (link) => link.replace(/#.*$/, '');
  const urgent = new Set(breaking.map((b) => page(b.link)));
  const rest = (list) => (list ?? []).filter((a) => !urgent.has(page(a.link)));
  sections = sections.map((s) => ({ ...s, articles: rest(s.articles), more: rest(s.more) }));
  const main = mixFeed(sections);
  const more = mixByRank(sections.map((s) => ({ ...s, articles: s.more ?? [] })))
    .sort((a, b) => stamp(b) - stamp(a))
    .slice(0, MORE_MAX)
    .map((a) => ({ ...a, isMore: true, ...(TOPICS.includes(a.source.group) && { tabOnly: true }) }));
  const own = new Set(breaking.map((b) => b.link));
  const all = mergeStories([...main, ...more, ...breaking.map((b) => ({ ...b, source: SZ, eil: true }))])
    .map((e) => (e.eil === true ? { ...e, eil: e } : e));
  const news = all.filter((e) => !e.isMore), alone = (e) => own.has(e.link);
  return {
    main: [...news.filter(alone), ...news.filter((e) => !alone(e))],
    more: all.filter((e) => e.isMore),
    byLink: new Map(sections.flatMap((s) => [...s.articles, ...s.more]).map((a) => [a.link, a])),
  };
}

const SZ = { key: 'sz', short: 'SZ', group: 'welt', lang: 'de' };
/** So lange bleibt eine Eilmeldung oben. */
export const BREAKING_MS = 6 * 3600e3;
/**
 * Was im Eilmeldungs-Block steht: normalerweise die Meldung der SZ. Hat eine bevorzugte Zeitung die Geschichte frei lesbar und
 * ebenso frisch (höchstens eine Stunde älter), gilt Cedriks Reihenfolge: KStA, Welt, Zeit (20.12.2026).
 */
function urgentItem(entry, byLink) {
  const eil = entry.eil, sources = [entry, ...(entry.also ?? [])].map((x) => x.source);
  const [best] = [entry, ...(entry.also ?? [])]
    .map((x) => ({ ...byLink.get(x.link), source: x.source }))
    .filter((a) => a.link && a.paid === false && a.date && Date.parse(a.date) >= Date.parse(eil.date) - 3600e3 && rank(a.source.key) < rank(SZ.key))
    .sort((a, b) => rank(a.source.key) - rank(b.source.key));
  const pick = best ?? { ...eil, source: SZ };
  const others = [...new Map([...sources, SZ].map((s) => [s.key, s])).values()].filter((s) => s.key !== pick.source.key);
  return { ...pick, also: others.map((source) => ({ source })), groups: entry.groups };
}

const icon = (cls, body) => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const TOOLS = `<button class="tool find" type="button" aria-label="Suchen" aria-expanded="false" title="Suchen">${icon('', '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')}</button>`
  + `<a class="tool reload hard-reload" href="./" aria-label="App frisch laden" title="App frisch laden">${icon('', '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>')}</a>`
  + `<button class="tool theme" type="button" hidden aria-label="Hell oder dunkel" title="Hell oder dunkel">`
  + icon('i-moon', '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>')
  + icon('i-sun', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>')
  + '</button>';

/** Hell/Dunkel-Schalter: merkt sich die Wahl; zurück auf die Systemeinstellung, wenn die Wahl ihr entspricht. */
const THEME_SCRIPT = `(function () {
  var r = document.documentElement, b = document.querySelector('.theme'), q = matchMedia('(prefers-color-scheme: dark)');
  var now = function () { return r.dataset.theme || (q.matches ? 'dark' : 'light'); };
  var bar = function () {
    document.querySelectorAll('meta[name=theme-color]').forEach(function (m) {
      var dark = r.dataset.theme ? r.dataset.theme === 'dark' : /dark/.test(m.media);
      m.content = dark ? '#14181E' : '#FFFFFF';
    });
  };
  b.hidden = false;
  b.addEventListener('click', function () {
    var next = now() === 'dark' ? 'light' : 'dark', sys = q.matches ? 'dark' : 'light';
    if (next === sys) delete r.dataset.theme; else r.dataset.theme = next;
    try { if (next === sys) localStorage.removeItem('theme'); else localStorage.setItem('theme', next); } catch (e) {}
    bar();
  });
  bar();
})();`;

// App-Anmutung mit Leiste unten (Cedrik, 20.12.2026: erst „gerne mal testen“, dann „Mach das gerne so als Hauptseite!“;
// volle Breite und Zusammenfassen bleiben). Seit 26.12.2026 nur Symbole; der Name steht unsichtbar für VoiceOver dabei.
const TABS = [
  ['alle', 'Heute', icon('', '<path class="f" d="M4 5.5A1.5 1.5 0 0 1 5.5 4h10A1.5 1.5 0 0 1 17 5.5V18a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M17 9h2.5a.5.5 0 0 1 .5.5V18a2 2 0 0 1-2 2"/><path class="cut" d="M8 8h5M8 12h5M8 16h3"/>')],
  ['gemerkt', 'Gemerkt', BOOKMARK.replace('<path', '<path class="f"')],
  ['koelnheute', 'Köln heute', icon('', '<path class="f" d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle class="loch" cx="12" cy="10" r="2.3"/>')],
  ['quellen', 'Quellen', icon('', '<path d="M10 5.5h11M10 12h11M10 18.5h11"/><circle class="f" cx="4.5" cy="5.5" r="1.6"/><circle class="f" cx="4.5" cy="12" r="1.6"/><circle class="f" cx="4.5" cy="18.5" r="1.6"/>')],
];
const TABBAR = `<nav class="tabbar" aria-label="Bereiche">
<input type="radio" name="f" id="f-koelnheute"><input type="radio" name="f" id="f-quellen">
${TABS.map(([id, label, svg]) => `<label for="f-${id}" class="tab tab-${id}">${svg}<span class="tl">${label}</span></label>`).join('\n')}
</nav>`;
const APP_CSS = `
.app .brand{font:700 1.05rem/1 var(--sans);letter-spacing:-.01em}
.app .mark{font:700 1.15rem/1 var(--sans)}
.app .weekday,.app .day{font:800 clamp(2.3rem,10.5vw,3.1rem)/1.04 var(--sans);letter-spacing:-.035em;margin:0}
.app .day{color:var(--muted)}
.app h3{font:700 1.12rem/1.26 var(--sans);letter-spacing:-.012em}
.app .more-head{font:700 1.2rem/1.2 var(--sans)}
.app .temp,.app .facts b{font-family:var(--sans);font-weight:700}
.tabbar{display:none}
.tabbar input{position:absolute;opacity:0;pointer-events:none}
@media (max-width:1179px){
.app .wrap{padding-bottom:7rem}
.app .filter{gap:.45rem}
.app .filter label{min-height:40px;padding:0 1.05rem;background:color-mix(in srgb,var(--ink) 6%,transparent);color:var(--ink)}
.app .filter input:checked+label{background:var(--ink);color:var(--bg)}
.app .filter label{transition:background .25s,color .25s}
.app .wischt .filter input:checked+label:not(.vorn){background:color-mix(in srgb,var(--ink) 6%,transparent);color:var(--ink)}
.app .wischt .filter label.vorn{background:var(--ink);color:var(--bg)}
.app .pin{display:none}
.tabbar{position:fixed;top:auto;z-index:5;left:max(.75rem,calc(.35rem + env(safe-area-inset-bottom) * .45));right:max(.75rem,calc(.35rem + env(safe-area-inset-bottom) * .45));bottom:calc(.35rem + env(safe-area-inset-bottom) * .45);display:grid;grid-template-columns:repeat(4,1fr);
touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;max-width:30rem;margin:0 auto;padding:calc(.3rem + env(safe-area-inset-bottom) * .1);border:1px solid var(--line);border-radius:999px;background:color-mix(in srgb,var(--bg) 78%,transparent);
-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6);box-shadow:0 6px 28px rgb(0 0 0/.14)}
.tab{position:relative;grid-row:1;display:grid;place-items:center;min-height:3.1rem;border-radius:999px;color:var(--muted);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:color .25s}
.tab svg{pointer-events:none;width:1.65rem;height:1.65rem;transition:transform .15s}.tab svg *{stroke-width:1.8}
.tab:nth-of-type(1){grid-column:1}.tab:nth-of-type(2){grid-column:2}.tab:nth-of-type(3){grid-column:3}.tab:nth-of-type(4){grid-column:4}
.tabbar:not(.zieht) .tab:active svg{transform:scale(.9)}
.tab .f{fill:var(--voll,none)}.tab .cut{stroke:var(--aus,currentColor)}.tab .loch{fill:var(--aus,none);stroke:var(--aus,currentColor)}
.tl{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.tabbar::before{content:"";grid-area:1/1;border-radius:999px;background:color-mix(in srgb,var(--ink) 8%,transparent);transform:translateX(calc(var(--i,0) * 100%));transition:transform .38s cubic-bezier(.3,1.2,.4,1)}
/* Durchwischen (src/leiste.js): Die Fläche folgt dem Finger und hebt sich etwas ab */
.tabbar.zieht::before{transform:translateX(calc(var(--i,0) * 100%)) scale(1.06,1.1);transition:transform .12s ease-out}
body:has(#f-gemerkt:checked) .tabbar{--i:1}
body:has(#f-koelnheute:checked) .tabbar{--i:2}
body:has(#f-quellen:checked) .tabbar{--i:3}
body:has(#f-gemerkt:checked) main::before{content:"Gemerkt";display:block;margin:1.2rem 0 .4rem;font:700 1.2rem/1.2 var(--sans)}
body:has(#f-quellen:checked) .by-src::before{content:"Quellen";margin:0 0 .5rem;font:700 1.2rem/1.2 var(--sans)}
@media (prefers-reduced-motion:reduce){.tabbar::before{transition:none}}
.tabbar .tab.unter,
body:not(:has(#f-gemerkt:checked,#f-koelnheute:checked,#f-quellen:checked)) .tabbar:not(.zieht) .tab-alle,
body:has(#f-gemerkt:checked) .tabbar:not(.zieht) .tab-gemerkt,body:has(#f-koelnheute:checked) .tabbar:not(.zieht) .tab-koelnheute,body:has(#f-quellen:checked) .tabbar:not(.zieht) .tab-quellen{color:var(--ink);--voll:currentColor;--aus:var(--bg)}
.tab:focus-visible{outline:3px solid var(--accent)}
body:has(#f-koelnheute:checked) main,body:has(#f-quellen:checked) main{display:none}
body:has(#f-koelnheute:checked) .bahn,body:has(#f-quellen:checked) .bahn{display:none}
body:has(#f-koelnheute:checked) .side{display:block}
body:has(#f-koelnheute:checked) .cats,body:has(#f-quellen:checked) .cats{display:none}
body:has(#f-koelnheute:checked) nav:not(.tabbar),body:has(#f-quellen:checked) nav:not(.tabbar){position:static;border:0;background:none;-webkit-backdrop-filter:none;backdrop-filter:none}
body:has(#f-quellen:checked) .by-src{display:flex}
.app .by-src,.app .extra{flex-direction:column;gap:.1rem;margin:0}
.app .by-src label{background:none;font-size:1.05rem;min-height:48px;padding:0 .4rem;gap:.7rem}
body:has(#f-quellen:checked) .extra{display:flex}
body:has(#f-quellen:checked) .more-src{display:none}
}
`;

/** Ganze Seite als HTML-String; ein kleines Skript nur für den Hell/Dunkel-Schalter. */
export function renderPage({ sections, updatedAt, side, breaking = [] }) {
  const { weekday, day, time } = dateParts(updatedAt);
  const failed = sections.filter((s) => s.error).map((s) => s.short ?? s.name);
  const notice = failed.length ? `<p class="notice">Gerade nicht erreichbar: ${esc(failed.join(', '))}.</p>\n` : '';
  const { main, more, byLink } = splitEntries(sections, breaking);
  const count = main.length + more.length;
  const live = sections.filter((s) => !s.error && (s.articles.length || s.more?.length));
  const dots = live.map((s) => `<span class="dot src-${esc(s.key)}" title="${esc(s.name)}"></span>`).join('');
  const bySrc = [...live].sort((a, b) => (a.short ?? a.name).localeCompare(b.short ?? b.name, 'de'));
  const srcCss = bySrc.map(({ key: k }) => `body:has(#f-s-${k}:checked) .feed li:not(:has(.src-${k})),body:has(#f-s-${k}:checked) .more:not(:has(.src-${k})){display:none}`).join('\n');
  // Top-Geschichten kommen aus beiden Listen; unter „Alle“ stehen sie dann nur im eigenen Block.
  const both = [...main, ...more];
  const top = topStories(both);
  top.forEach((i) => { both[i] = { ...both[i], inTop: true }; if (i < main.length) main[i] = both[i]; else more[i - main.length] = both[i]; });
  // Eilmeldungen ebenso: unter „Alle“ nur im Block ganz oben
  const urgent = both.filter((e) => e.eil).sort((a, b) => Date.parse(b.eil.date) - Date.parse(a.eil.date));
  [main, more].forEach((list) => list.forEach((e, i) => { if (e.eil) list[i] = { ...e, inTop: true }; }));
  const eilHtml = urgent.length
    ? `<section class="eil">
<h2 class="eil-h"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2 4.5 13.5h6L9.5 22l9.5-12h-6.3z"/></svg>${urgent.length > 1 ? 'Eilmeldungen' : 'Eilmeldung'}</h2>
<ol class="feed feed-eil">
${urgent.map((e) => renderItem(urgentItem(e, byLink), updatedAt, [], ` data-end="${new Date(Date.parse(e.eil.date) + BREAKING_MS).toISOString()}"`)).join('\n')}
</ol>
</section>
`
    : '';
  const plan = bigPlan(main, VIEWS);
  const topHtml = top.length
    ? `<section class="top">
<h2 class="more-head">Top-Geschichten</h2>
<p class="more-sub">Worüber die meisten Quellen berichten</p>
<ol class="feed feed-top">
${top.map((i, n) => renderItem({ ...both[i], inTop: false }, updatedAt, n === 0 && both[i].image ? ['alle'] : [])).join('\n')}
</ol>
</section>
`
    : '';
  const items = main.map((a, i) => renderItem(a, updatedAt, plan[i])).join('\n');
  const moreHtml = more.length
    ? `\n<section class="more">
<h2 class="more-head">Weitere Artikel</h2>
<p class="more-sub">Neueste zuerst</p>
<ol class="feed feed-more">
${more.map((a) => renderItem(a, updatedAt)).join('\n')}
</ol>
</section>`
    : '';
  const radio = (id, label, checked = false) =>
    `<input type="radio" name="f" id="f-${id}"${checked ? ' checked' : ''}><label for="f-${id}">${label}</label>`;
  // Zeitungen zuerst, Portale, Stadt, Polizei und Themenquellen hinter „Mehr anzeigen“
  const srcRadios = (list) => list.map((s) => radio(`s-${esc(s.key)}`, `<span class="sw src-${esc(s.key)}"></span>${esc(s.short ?? s.name)}`)).join('\n');
  const extra = bySrc.filter((s) => !s.paper);
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#14181E" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="News Hub">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon-dunkel.png">
<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">
<link rel="icon" type="image/png" sizes="48x48" href="favicon-48.png">
<title>News Hub – ${esc(weekday)}, ${esc(day)}</title>
<script>if('scrollRestoration' in history)history.scrollRestoration='manual';try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
<style>${CSS}
${srcCss}${APP_CSS}</style>
</head>
<body class="app">
<div class="wrap">
<header>
<div class="bar"><p class="brand"><span class="mark" aria-hidden="true">N</span>News Hub</p><div class="tools">${weatherChip(side?.weather, side?.alerts, updatedAt)}${TOOLS}</div></div>
<div class="search" hidden><div class="sfield"><input type="search" id="q" placeholder="In allen Artikeln suchen" aria-label="In allen Artikeln suchen" autocomplete="off" enterkeyhint="search"><button class="search-x" type="button" aria-label="Suche leeren" hidden>${icon('', '<path d="M18 6 6 18M6 6l12 12"/>')}</button></div><p class="hits" aria-live="polite"></p></div>
<h1 class="weekday">${esc(weekday)}</h1>
<p class="day">${esc(day)}</p>
<p class="updated"><span class="dots" aria-hidden="true">${dots}</span>${count} Artikel aus ${live.length} ${live.length === 1 ? 'Quelle' : 'Quellen'}, Stand ${esc(time)} Uhr</p>
<p class="stale" data-built="${updatedAt.toISOString()}" hidden></p>
<p class="fresh" hidden></p>
</header>
<nav>
<h2 class="nav-h" aria-hidden="true">Rubriken</h2>
<div class="cats">
<fieldset class="filter"><legend class="sr">Rubriken</legend>
${radio('alle', 'Alle', true)}
${GROUPS.map(([g, label]) => radio(g, label)).join('\n')}
</fieldset>
<div class="pin"><input type="radio" name="f" id="f-gemerkt"><label for="f-gemerkt" title="Gemerkt">${BOOKMARK}<span class="t">Gemerkt</span></label></div>
</div>
<h2 class="nav-h" aria-hidden="true">Quellen</h2>
<fieldset class="filter by-src"><legend class="sr">Quellen</legend>
${srcRadios(bySrc.filter((s) => s.paper))}
${extra.length ? `<input type="checkbox" id="more-src" class="toggle">
<div class="extra">
${srcRadios(extra)}
</div>
<label for="more-src" class="more-src"><span class="m">Mehr anzeigen</span><span class="l">Weniger anzeigen</span></label>
` : ''}</fieldset>
<div class="less-box" hidden><p>Seltener angezeigt: <span class="less-list"></span></p><button class="less-reset" type="button">Wieder alle normal anzeigen</button></div>
<div class="sync-box" data-state="off"><button type="button" class="sync-open" aria-haspopup="dialog"><svg class="cloud" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18.5h10.2a4.3 4.3 0 0 0 .5-8.6A6 6 0 0 0 6.2 9.4 4.6 4.6 0 0 0 7 18.5z"/></svg><span class="sync-sum">Abgleich aus</span></button>
<dialog class="sync-sheet" aria-labelledby="sync-h" tabindex="-1">
<button type="button" class="sync-x" aria-label="Schließen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
<h2 id="sync-h">Abgleich</h2>
<p class="sync-what">Gemerktes, Gelesenes, Gesehenes und „Weniger von …“ gleichen sich über dein privates GitHub-Repository zwischen deinen Geräten ab.</p>
<p class="sync-state"></p>
<form class="sync-form"><input type="password" name="t" autocomplete="off" spellcheck="false" placeholder="github_pat_…" aria-label="Schlüssel"><button type="submit">Verbinden</button></form>
<div class="sync-on" hidden><button type="button" class="sync-copy">Schlüssel kopieren</button><button type="button" class="sync-off">Trennen</button></div>
</dialog></div>
</nav>
<div class="bahn"><main>
${eilHtml}${notice}${topHtml}<ol class="feed feed-main">
${items}
</ol>${moreHtml}
<section class="saved"><ol class="feed feed-saved"></ol><p class="saved-empty">Noch nichts gemerkt. Tippe bei einer Meldung auf das Lesezeichen, dann findest du sie hier wieder.</p></section>
<p class="end">Das war alles. Die Seite holt jede Stunde neue Artikel.</p>
</main></div>
${renderSide(side, updatedAt)}
${TABBAR}
<footer>Überschriften und Anreißer aus den öffentlichen Feeds der Zeitungen, Portale, der Stadt Köln und der Polizei Köln.</footer>
</div>
<script>${seenScript(VIEWS)}
${THEME_SCRIPT}
${swipeScript([...VIEWS, 'gemerkt'])}
${liveScript()}
${bahnScript([...VIEWS, 'gemerkt'])}
${barScript()}
${backScript()}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
// App frisch laden (Cedrik, 21.12.2026): gespeicherten Stand löschen, Offline-Helfer abmelden, am Zwischenspeicher vorbei neu laden.
// Nur Eigenes: Bücherregal und Turm-Training liegen unter derselben Adresse. Gemerktes und Gesehenes (localStorage) bleiben. GitHub wird dabei nicht angestoßen.
if (/[?&]frisch=/.test(location.search)) history.replaceState(null, '', location.pathname);
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.hard-reload');
  if (!b) return;
  e.preventDefault();
  b.setAttribute('aria-busy', 'true');
  window.nhFresh();
});
window.nhFresh = function () {
  // Absichtlich neu: nicht zurück an die alte Stelle (src/back.js), sondern oben anfangen und neu sortieren
  try { sessionStorage.removeItem('nh-spot'); } catch (e) {}
  var go = function () { location.replace(location.pathname + '?frisch=' + Date.now()); };
  var jobs = [];
  if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('news-hub') === 0; }).map(function (k) { return caches.delete(k); })); }));
  if ('serviceWorker' in navigator) jobs.push(navigator.serviceWorker.getRegistration().then(function (r) { return r && r.unregister(); }));
  Promise.all(jobs).then(go, go);
  setTimeout(go, 3000);
};
${pullScript()}</script>
<script id="sync">${syncScript()}</script>
</body>
</html>
`;
}
