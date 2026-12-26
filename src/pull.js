/**
 * Herunterziehen zum Neuladen (Cedrik, 26.12.2026), nur in der App vom iPhone-Homescreen: Browser haben das selbst.
 * Gezogen wird mit dem Gummiband des iPhones: Oberhalb des Anfangs wird scrollY negativ, der Pfeil steht in der Lücke darüber.
 * So bleibt alles flüssig, und die Seite selbst wird nicht verschoben. Losgelassen wird genau das geladen, was der Kreispfeil lädt.
 */
export const PULL_NEED = 75;

/** Wie weit ist gezogen? 0 bis 1. */
export function pullShare(d) { return Math.min(1, Math.max(0, d / PULL_NEED)); }

export const pullScript = () => `(function () {
  if (!navigator.standalone || !window.nhFresh) return;
  var PULL_NEED = ${PULL_NEED};
  ${pullShare.toString()}
  var el = document.createElement('div'), from = false, ready = false, busy = false;
  el.className = 'pull';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>';
  document.body.appendChild(el);
  // Nur wer schon oben steht und mit einem Finger zieht; das Nachfedern nach schnellem Scrollen zählt nicht.
  addEventListener('touchstart', function (e) {
    from = !busy && e.touches.length === 1 && scrollY <= 0 && !document.querySelector('dialog[open]');
    ready = false;
  }, { passive: true });
  addEventListener('scroll', function () {
    if (busy) return;
    var p = from ? pullShare(-scrollY) : 0;
    ready = p === 1;
    el.style.opacity = p;
    el.style.transform = 'rotate(' + Math.round(p * 270) + 'deg)';
    el.classList.toggle('ready', ready);
  }, { passive: true });
  addEventListener('touchend', function () {
    if (busy || !from || !ready) return;
    busy = true;
    el.style.opacity = ''; el.style.transform = '';
    el.classList.add('busy');
    window.nhFresh();
  }, { passive: true });
  addEventListener('touchcancel', function () { ready = false; }, { passive: true });
})();`;
