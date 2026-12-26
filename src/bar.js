import { readFileSync } from 'node:fs';

/** src/leiste.js als Text fürs Seitenskript, ohne Kommentare. Dieselbe Datei liegt in Duo und Bücherregal. */
const LEISTE = readFileSync(new URL('./leiste.js', import.meta.url), 'utf8')
  .replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ .*$/gm, '').replace(/^export /gm, '').replace(/\n\s*\n+/g, '\n');

/**
 * Leiste unten (Cedrik, 20.12.2026): „bei Tab-Wechsel wäre es vermutlich gut wenn die Seite oben wieder startet
 * statt mitten drin“. Nur ein Wechsel über die Leiste springt nach oben; Rubriken und Wischen bleiben, wie sie sind.
 */
export const barScript = () => `(function () {
  var bar = document.querySelector('.tabbar');
  if (!bar) return;
  var fromBar = false;
  bar.addEventListener('click', function () { fromBar = true; });
  document.addEventListener('change', function (e) {
    if (e.target.name === 'f' && fromBar) scrollTo(0, 0);
    fromBar = false;
  });
  ${LEISTE}
  leisteWischen(document, '.tabbar', '.tab', {
    zeige: function (l, i) { l.querySelectorAll('.tab').forEach(function (t, n) { t.classList.toggle('unter', n === i && l.classList.contains('zieht')); }); },
    aktuell: function (l) { return +getComputedStyle(l).getPropertyValue('--i') || 0; }
  });
})();`;
