const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const TZ = 'Europe/Berlin';

function dateParts(d) {
  const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: TZ }).format(d);
  const day = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', timeZone: TZ }).format(d);
  const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(d);
  return { weekday, day, time };
}

function renderArticle(a) {
  const img = a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy" decoding="async" width="88" height="88">` : '';
  const plus = a.paid === true ? `<span class="plus" title="Bezahlartikel"><span class="sr">Bezahlartikel</span>+</span>` : '';
  const teaser = a.teaser ? `<p class="teaser">${esc(a.teaser)}</p>` : '';
  return `<li><a class="item" href="${esc(a.link)}" target="_blank" rel="noopener">
<div class="text"><h3>${esc(a.title)}${plus}</h3>${teaser}</div>${img}</a></li>`;
}

function renderSection(s) {
  const body = s.error
    ? `<p class="notice">Gerade nicht erreichbar.</p>`
    : `<ol class="list">${s.articles.map(renderArticle).join('\n')}</ol>`;
  return `<section id="${esc(s.key)}" aria-labelledby="h-${esc(s.key)}">
<h2 id="h-${esc(s.key)}">${esc(s.name)}</h2>
${body}
</section>`;
}

const CSS = `
:root{--bg:#EEF1F4;--surface:#FFFFFF;--ink:#1C2430;--muted:#5B6675;--line:#E1E6EC;--accent:#2F5D8A;
--serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
--sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#13171D;--surface:#1B2028;--ink:#E3E7ED;--muted:#9AA4B2;--line:#2A313B;--accent:#8DB4DE}}
*{box-sizing:border-box}
html{scroll-padding-top:4.25rem;-webkit-text-size-adjust:100%}
@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 var(--sans)}
.wrap{max-width:42rem;margin:0 auto;padding:0 1rem 4rem}
header{padding:2.5rem 0.25rem 1.25rem}
.weekday{font:600 clamp(2.6rem,12vw,3.6rem)/1 var(--serif);letter-spacing:-0.02em;margin:0}
.day{font:400 1.35rem/1.3 var(--serif);margin:.35rem 0 0}
.updated{color:var(--muted);font-size:.875rem;margin:.75rem 0 0}
nav{position:sticky;top:0;z-index:2;margin:0 -1rem;padding:.6rem 1rem;background:color-mix(in srgb,var(--bg) 86%,transparent);
-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
nav ul{display:flex;gap:.4rem;list-style:none;margin:0;padding:0;overflow-x:auto;scrollbar-width:none}
nav a{display:block;padding:.4rem .9rem;border-radius:999px;background:var(--surface);color:var(--ink);text-decoration:none;
font:500 1rem/1.2 var(--serif);white-space:nowrap;border:1px solid var(--line)}
section{margin-top:2rem}
h2{font:600 1.6rem/1.2 var(--serif);margin:0 .25rem .75rem}
.list{list-style:none;margin:0;padding:0;background:var(--surface);border-radius:14px;overflow:hidden;border:1px solid var(--line)}
.list li+li{border-top:1px solid var(--line)}
.item{display:flex;gap:.9rem;align-items:flex-start;padding:.95rem 1rem;color:inherit;text-decoration:none}
.item:active{background:var(--bg)}
.text{flex:1;min-width:0}
h3{font:600 1.08rem/1.32 var(--serif);margin:0;overflow-wrap:anywhere;hyphens:auto}
.teaser{margin:.3rem 0 0;color:var(--muted);font-size:.9rem;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.item img{flex:none;width:88px;height:88px;object-fit:cover;border-radius:8px;background:var(--line)}
.plus{display:inline-grid;place-items:center;width:1.15rem;height:1.15rem;margin-left:.35rem;border-radius:50%;
background:var(--accent);color:var(--surface);font:700 .8rem/1 var(--sans);vertical-align:.12em}
.reload{color:var(--accent);text-decoration:none;margin-left:.35rem}
.notice{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:1rem;color:var(--muted);margin:0}
a:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
footer{color:var(--muted);font-size:.8rem;text-align:center;margin-top:3rem}
`;

/** Ganze Seite als HTML-String, ohne JavaScript. */
export function renderPage({ sections, updatedAt }) {
  const { weekday, day, time } = dateParts(updatedAt);
  const nav = sections.map((s) => `<li><a href="#${esc(s.key)}">${esc(s.short ?? s.name)}</a></li>`).join('');
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#EEF1F4" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#13171D" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Zeitungsschau">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<title>Zeitungsschau – ${esc(weekday)}, ${esc(day)}</title>
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
<header>
<p class="weekday">${esc(weekday)}</p>
<p class="day">${esc(day)}</p>
<p class="updated">Aktualisiert um ${esc(time)} Uhr. <a class="reload" href="./">Neu laden</a></p>
</header>
<nav aria-label="Zeitungen"><ul>${nav}</ul></nav>
<main>
${sections.map(renderSection).join('\n')}
</main>
<footer>Überschriften und Anreißer aus den öffentlichen Feeds der Zeitungen.</footer>
</div>
</body>
</html>
`;
}
