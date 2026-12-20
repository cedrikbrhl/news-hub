/**
 * Seitenspalte am breiten Bildschirm: Wetter, Luftqualität und Rheinpegel in Köln.
 * Die Daten holt der stündliche Lauf mit; fällt ein Dienst aus, fehlt nur sein Kasten.
 */
const LAT = 50.94, LON = 6.96;
export const WEATHER_URL = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=Europe%2FBerlin&forecast_days=3`;
export const AIR_URL = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${LAT}&longitude=${LON}&current=european_aqi,pm2_5,nitrogen_dioxide&timezone=Europe%2FBerlin`;
const PEGEL = 'https://www.pegelonline.wsv.de/webservices/rest-api/v2/stations/K%C3%96LN/W';
export const RHINE_URL = `${PEGEL}.json?includeCurrentMeasurement=true`;
export const RHINE_DAY_URL = `${PEGEL}/measurements.json?start=P1D`;
/** Bitcoin-Kurs (Cedrik, 20.12.2026): kostenlose Schnittstelle von CoinGecko, abgefragt im stündlichen Lauf (die Seite selbst ruft niemanden an). */
// Amtliche Warnungen des Deutschen Wetterdiensts über Bright Sky (offene DWD-Daten); dwd.de selbst sperrt Abrufe per robots.txt.
export const ALERTS_URL = 'https://api.brightsky.dev/alerts?lat=50.94&lon=6.96';
export const BTC_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur&include_24hr_change=true';

/** WMO-Wettercodes in einfachen Worten. */
const WMO = {
  0: 'Klar', 1: 'Überwiegend klar', 2: 'Teils bewölkt', 3: 'Bedeckt', 45: 'Nebel', 48: 'Nebel mit Reif',
  51: 'Nieselregen', 53: 'Nieselregen', 55: 'Starker Nieselregen', 56: 'Gefrierender Niesel', 57: 'Gefrierender Niesel',
  61: 'Leichter Regen', 63: 'Regen', 65: 'Starker Regen', 66: 'Gefrierender Regen', 67: 'Gefrierender Regen',
  71: 'Leichter Schnee', 73: 'Schnee', 75: 'Starker Schnee', 77: 'Schneegriesel',
  80: 'Regenschauer', 81: 'Regenschauer', 82: 'Heftige Schauer', 85: 'Schneeschauer', 86: 'Schneeschauer',
  95: 'Gewitter', 96: 'Gewitter mit Hagel', 99: 'Gewitter mit Hagel',
};
/** Symbol zum Wettercode; klar und leicht bewölkt nachts mit Mond. */
function iconKind(code, isDay) {
  const night = isDay === 0;
  if (code <= 1) return night ? 'moon' : 'sun';
  if (code === 2) return night ? 'moon-cloud' : 'sun-cloud';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}

const DAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const r = (n) => Math.round(n) || 0; // ohne „-0“
const hm = (iso) => iso.slice(11, 16);

export function parseWeather(j) {
  const d = j.daily;
  return {
    now: { temp: r(j.current.temperature_2m), text: WMO[j.current.weather_code] ?? '', icon: iconKind(j.current.weather_code, j.current.is_day) },
    days: d.time.map((t, i) => ({
      label: i === 0 ? 'Heute' : DAYS[new Date(`${t}T12:00:00Z`).getUTCDay()],
      text: WMO[d.weather_code[i]] ?? '',
      icon: iconKind(d.weather_code[i], 1),
      min: r(d.temperature_2m_min[i]),
      max: r(d.temperature_2m_max[i]),
      rain: d.precipitation_probability_max[i],
    })),
    sun: { rise: hm(d.sunrise[0]), set: hm(d.sunset[0]) },
  };
}

/** Europäischer Luftqualitätsindex (EAQI), Stufen der Europäischen Umweltagentur. */
const AQI = [[20, 'sehr gut'], [40, 'gut'], [60, 'mäßig'], [80, 'schlecht'], [100, 'sehr schlecht'], [Infinity, 'extrem schlecht']];
export function parseAir(j) {
  const c = j.current;
  const index = r(c.european_aqi);
  return { index, label: AQI.find(([max]) => index <= max)[1], pm25: c.pm2_5, no2: c.nitrogen_dioxide };
}

export function parseBitcoin(j) {
  return { eur: Math.round(j.bitcoin.eur), change: Math.round(j.bitcoin.eur_24h_change * 10) / 10 };
}

const STATE = { low: 'niedrig', normal: 'normal', high: 'hoch' };
export function parseRhine(station, series) {
  const cm = r(station.currentMeasurement.value);
  return { cm, state: STATE[station.currentMeasurement.stateMnwMhw] ?? null, diff: series.length ? cm - r(series[0].value) : null };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const de = (n, digits) => n.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Linien-Symbole im Stil der Knöpfe (nach Lucide, ISC-Lizenz), zweifarbig: jede Gruppe färbt das CSS (.w-sun, .w-cloud …; nicht .i-sun, das gehört dem Knopf für hell/dunkel). */
const g = (part, paths) => `<g class="w-${part}">${paths}</g>`;
const RAYS = '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>';
const CLOUD = g('cloud', '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/>');
const ICONS = {
  sun: g('sun', `<circle cx="12" cy="12" r="4"/>${RAYS}`),
  moon: g('moon', '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),
  'sun-cloud': g('sun', '<path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41"/><path d="M15.95 12.65a4 4 0 0 0-5.93-4.13"/>') + g('cloud', '<path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/>'),
  'moon-cloud': g('moon', '<path d="M10.1 9A6 6 0 0 1 16 4a4 4 0 0 0 6 6 6 6 0 0 1-3 5.2"/>') + g('cloud', '<path d="M13 16a3 3 0 1 1 0 6H7a5 5 0 1 1 4.9-6Z"/>'),
  cloud: g('cloud', '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>'),
  fog: CLOUD + g('cloud', '<path d="M16 17H7M17 21H9"/>'),
  rain: CLOUD + g('drop', '<path d="M16 14v6M8 14v6M12 16v6"/>'),
  snow: CLOUD + g('snow', '<path d="M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01"/>'),
  storm: g('cloud', '<path d="M6 16.3A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 .5 9"/>') + g('bolt', '<path d="m13 12-3 5h4l-3 5"/>'),
  drop: g('drop', '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>'),
  sunrise: g('sun', '<path d="M12 2v8M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M8 6l4-4 4 4M16 18a4 4 0 0 0-8 0"/>'),
  sunset: g('sun', '<path d="M12 10V2M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M16 6l-4 4-4-4M16 18a4 4 0 0 0-8 0"/>'),
};
/** Symbol als SVG; mit Beschriftung ist es ein Bild für Vorleseprogramme, sonst nur Schmuck. */
function icon(kind, label, cls = '') {
  const a11y = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';
  return `<svg class="wxi${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${ICONS[kind] ?? ICONS.cloud}</svg>`;
}

/** Kleines Wetter für den Seitenkopf am Handy (dort fehlt die Seitenspalte). */
const SEVERITY = ['extreme', 'severe', 'moderate', 'minor'];

/** Warnungen aus Bright Sky: nur die deutschen Texte, schlimmste zuerst. */
export function parseAlerts(j) {
  const rank = (a) => { const i = SEVERITY.indexOf(a.severity); return i < 0 ? SEVERITY.length : i; };
  return (j.alerts ?? [])
    .map((a) => ({ severity: a.severity, event: a.event_de, headline: a.headline_de, text: a.description_de, onset: a.onset, expires: a.expires }))
    .sort((a, b) => rank(a) - rank(b));
}

const current = (alerts, now) => (alerts ?? []).filter((a) => !a.expires || new Date(a.expires) > now);
const WARN = '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>';
const warnIcon = (sev) => `<svg class="warn-i sev-${esc(sev)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WARN}</svg>`;

export function weatherChip(w, alerts, now = new Date()) {
  if (!w) return '';
  const [warn] = current(alerts, now);
  return `<span class="wxchip" role="img" aria-label="Köln: ${esc(w.now.text)}, ${w.now.temp}°${warn ? ', Unwetterwarnung' : ''}">${warn ? warnIcon(warn.severity) : icon(w.now.icon)}${w.now.temp}°</span>`;
}

/** „heute 19:00 Uhr“, „morgen 10:00 Uhr“ oder „Mo., 22.12. 10:00 Uhr“, in Kölner Zeit. */
function when(iso, now) {
  const tz = 'Europe/Berlin', d = new Date(iso);
  const day = (x) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(x);
  const clock = new Intl.DateTimeFormat('de-DE', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(d);
  if (day(d) === day(now)) return `heute ${clock} Uhr`;
  if (day(d) === day(new Date(now.getTime() + 864e5))) return `morgen ${clock} Uhr`;
  return `${new Intl.DateTimeFormat('de-DE', { timeZone: tz, weekday: 'short', day: '2-digit', month: '2-digit' }).format(d)} ${clock} Uhr`;
}

/** „ORKANARTIGE BÖEN“ in normaler Schreibung, damit die Warnung nicht schreit. */
const calm = (s) => String(s ?? '').toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

/** Unwetterwarnungen für Köln über dem Wetter (Cedrik, 20.12.2026: „Gerne alles umsetzen“). */
function warnBox(alerts, now) {
  const list = current(alerts, now);
  if (!list.length) return '';
  return `<div class="warns">${list.map((a) => {
    const span = a.onset && new Date(a.onset) > now ? `ab ${when(a.onset, now)}${a.expires ? ` bis ${when(a.expires, now)}` : ''}` : a.expires ? `bis ${when(a.expires, now)}` : '';
    return `<div class="warn sev-${esc(a.severity)}" role="note"${a.expires ? ` data-end="${esc(a.expires)}"` : ''}><p class="warn-h">${warnIcon(a.severity)}<b>${esc(calm(a.event))}</b>${span ? `<span class="warn-t">${esc(span)}</span>` : ''}</p>${a.text ? `<p class="warn-d">${esc(a.text)}</p>` : ''}</div>`;
  }).join('')}</div>\n`;
}

/** Wetter mit Symbolen statt Worten (Cedrik, 20.12.2026); die Worte bleiben als Beschriftung. */
function weatherBox(w) {
  const [today] = w.days;
  const rain = (p) => `${icon('drop', '', 'drop')}${p} %`;
  const row = (d) => `<tr><th>${esc(d.label)}</th><td class="i">${icon(d.icon, d.text)}</td><td class="r">${rain(d.rain)}</td><td class="t"><span class="lo">${d.min}°</span> ${d.max}°</td></tr>`;
  return `<section class="wx">
<p class="now">${icon(w.now.icon, w.now.text, 'big')}<span class="temp">${w.now.temp}°</span><span class="sub rain-now" aria-label="Regenrisiko heute ${today.rain} %">${rain(today.rain)}</span></p>
<table class="days">${w.days.map(row).join('')}</table>
<p class="sub sunline"><span>${icon('sunrise', 'Sonnenaufgang')}${esc(w.sun.rise)}</span><span>${icon('sunset', 'Sonnenuntergang')}${esc(w.sun.set)}</span></p>
</section>`;
}
function airRow(a) {
  const step = AQI.findIndex(([, label]) => label === a.label) + 1;
  const detail = `Index ${a.index}, Feinstaub ${de(a.pm25, 1)} µg/m³, Stickstoffdioxid ${de(a.no2, 0)} µg/m³`;
  return `<div><dt>Luftqualität</dt><dd><span class="aqi aqi-${step}">${esc(a.label)}</span></dd><dd class="fine">${esc(detail)}</dd></div>`;
}
function rhineRow(p) {
  const change = p.diff == null ? '' : p.diff === 0 ? 'wie gestern' : `${Math.abs(p.diff)} cm ${p.diff > 0 ? 'mehr' : 'weniger'} als gestern`;
  // „normal“ ist keine Nachricht; nur ungewöhnliche Stände werden genannt.
  const line = [p.state && p.state !== 'normal' ? `Wasserstand ${p.state}` : '', change].filter(Boolean).join(', ');
  return `<div><dt>Rhein</dt><dd><b>${de(p.cm / 100, 2)} m</b></dd>${line ? `<dd class="fine">${esc(line)}</dd>` : ''}</div>`;
}

const btcChange = (c) => (c === 0 ? 'wie vor 24 Stunden' : `${de(Math.abs(c), 1)} % ${c > 0 ? 'mehr' : 'weniger'} als vor 24 Stunden`);
function btcRow(b) {
  return `<div class="btc"><dt>Bitcoin</dt><dd><b class="btc-eur">${de(b.eur, 0)} €</b></dd><dd class="fine btc-change">${esc(btcChange(b.change))}</dd></div>`;
}

export function renderSide(side, now = new Date()) {
  const warns = warnBox(side?.alerts, now);
  if (!side || (!side.weather && !side.air && !side.rhine && !side.bitcoin && !warns)) return '';
  const credit = [warns ? 'Warnungen: Deutscher Wetterdienst über Bright Sky' : '', side.weather || side.air ? 'Wetter und Luft: Open-Meteo' : '', side.rhine ? 'Pegel: PEGELONLINE (WSV)' : '', side.bitcoin ? 'Bitcoin: CoinGecko' : ''].filter(Boolean).join('. ');
  const facts = [side.air && airRow(side.air), side.rhine && rhineRow(side.rhine), side.bitcoin && btcRow(side.bitcoin)].filter(Boolean);
  return `<aside class="side" aria-label="Köln heute">
<h2>Köln heute</h2>
${warns}${side.weather ? weatherBox(side.weather) : ''}
${facts.length ? `<dl class="facts">${facts.join('')}</dl>` : ''}
<p class="credit">${esc(credit)}.</p>
</aside>`;
}

/** Wie lange ein Wert vom letzten Lauf noch gezeigt wird, wenn ein Dienst ausfällt. */
const KEEP = 4 * 60 * 60 * 1000;

/**
 * Holt Wetter, Luft, Pegel und Bitcoin. Ein Dienst, der nicht antwortet, bekommt einen zweiten Versuch;
 * klappt auch der nicht, bleibt sein Wert vom letzten Lauf stehen, solange er höchstens vier Stunden alt ist.
 * (Open-Meteo antwortet GitHubs geteilten Servern manchmal mit HTTP 429.)
 */
export async function loadSide(fetchText, { retryDelay = 5000, now = new Date(), previous = {} } = {}) {
  const get = async (url) => JSON.parse(await fetchText(url));
  const jobs = {
    weather: async () => parseWeather(await get(WEATHER_URL)),
    air: async () => parseAir(await get(AIR_URL)),
    rhine: async () => parseRhine(await get(RHINE_URL), await get(RHINE_DAY_URL)),
    bitcoin: async () => parseBitcoin(await get(BTC_URL)),
    alerts: async () => parseAlerts(await get(ALERTS_URL)),
  };
  const side = { at: {} };
  await Promise.all(Object.entries(jobs).map(async ([key, job]) => {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        side[key] = await job();
        side.at[key] = now.toISOString();
        return;
      } catch (err) {
        console.warn(`Seitenspalte ${key}: ${err.message}${attempt === 1 ? ' – zweiter Versuch' : ''}`);
        if (attempt === 1) await new Promise((r) => setTimeout(r, retryDelay));
      }
    }
    const at = previous?.at?.[key];
    if (previous?.[key] && at && now - new Date(at) <= KEEP) {
      side[key] = previous[key];
      side.at[key] = at;
      console.warn(`Seitenspalte ${key}: Wert vom letzten Lauf (${at})`);
    } else {
      side[key] = null;
    }
  }));
  return side;
}
