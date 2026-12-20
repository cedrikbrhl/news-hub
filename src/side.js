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

/** Linien-Symbole im Stil der Knöpfe (nach Lucide, ISC-Lizenz). */
const CLOUD = '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/>';
const ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  'sun-cloud': '<path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41"/><path d="M15.95 12.65a4 4 0 0 0-5.93-4.13"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/>',
  'moon-cloud': '<path d="M13 16a3 3 0 1 1 0 6H7a5 5 0 1 1 4.9-6Z"/><path d="M10.1 9A6 6 0 0 1 16 4a4 4 0 0 0 6 6 6 6 0 0 1-3 5.2"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  fog: `${CLOUD}<path d="M16 17H7M17 21H9"/>`,
  rain: `${CLOUD}<path d="M16 14v6M8 14v6M12 16v6"/>`,
  snow: `${CLOUD}<path d="M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01"/>`,
  storm: '<path d="M6 16.3A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 .5 9"/><path d="m13 12-3 5h4l-3 5"/>',
};

/** Kleines Wetter für den Seitenkopf am Handy (dort fehlt die Seitenspalte). */
export function weatherChip(w) {
  if (!w) return '';
  const svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[w.now.icon] ?? ICONS.cloud}</svg>`;
  return `<span class="wxchip" role="img" aria-label="Köln: ${esc(w.now.text)}, ${w.now.temp}°">${svg}${w.now.temp}°</span>`;
}

function weatherBox(w) {
  const [today] = w.days;
  const row = (d) => `<tr><th>${esc(d.label)}</th><td>${esc(d.text)}</td><td class="t"><span class="lo">${d.min}°</span> ${d.max}°</td></tr>`;
  return `<section class="wx">
<p class="now"><span class="temp">${w.now.temp}°</span><span><span class="cond">${esc(w.now.text)}</span><span class="sub">Regen heute ${today.rain} %</span></span></p>
<table class="days">${w.days.map(row).join('')}</table>
<p class="sub">Sonne ${esc(w.sun.rise)} bis ${esc(w.sun.set)}</p>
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

export function renderSide(side) {
  if (!side || (!side.weather && !side.air && !side.rhine && !side.bitcoin)) return '';
  const credit = [side.weather || side.air ? 'Wetter und Luft: Open-Meteo' : '', side.rhine ? 'Pegel: PEGELONLINE (WSV)' : '', side.bitcoin ? 'Bitcoin: CoinGecko' : ''].filter(Boolean).join('. ');
  const facts = [side.air && airRow(side.air), side.rhine && rhineRow(side.rhine), side.bitcoin && btcRow(side.bitcoin)].filter(Boolean);
  return `<aside class="side" aria-label="Köln heute">
<h2>Köln heute</h2>
${side.weather ? weatherBox(side.weather) : ''}
${facts.length ? `<dl class="facts">${facts.join('')}</dl>` : ''}
<p class="credit">${esc(credit)}.</p>
</aside>`;
}

const tryJson = async (fn) => {
  try {
    return await fn();
  } catch (err) {
    console.warn(`Seitenspalte: ${err.message}`);
    return null;
  }
};

export async function loadSide(fetchText) {
  const get = async (url) => JSON.parse(await fetchText(url));
  const [weather, air, rhine, bitcoin] = await Promise.all([
    tryJson(async () => parseWeather(await get(WEATHER_URL))),
    tryJson(async () => parseAir(await get(AIR_URL))),
    tryJson(async () => parseRhine(await get(RHINE_URL), await get(RHINE_DAY_URL))),
    tryJson(async () => parseBitcoin(await get(BTC_URL))),
  ]);
  return { weather, air, rhine, bitcoin };
}
