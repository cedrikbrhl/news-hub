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
})();`;
