/* GeoGeek readiness telemetry. The browser owns navigation and history restoration. */
(() => {
  'use strict';

  const root = document.documentElement;
  const withTimeout = (promise, ms) => Promise.race([
    promise,
    new Promise(resolve => setTimeout(resolve, ms))
  ]);

  const waitForPreinitEnhancements = () => {
    const hasPreinit = [...document.scripts].some(script => /(?:^|\/)ux-preinit\.js(?:\?|$)/.test(script.src || ''));
    if (!hasPreinit || window.__GEOGEEK_PREINIT_READY__ === true) return Promise.resolve();
    return withTimeout(new Promise(resolve => {
      addEventListener('geogeek:preinit-ready', resolve, { once: true });
    }), 350);
  };

  // Readiness is an observation for consumers, never a condition for visibility.
  const finishReveal = ({ restored = false } = {}) => {
    if (!restored && root.dataset.geogeekBoot === 'ready') return;
    clearTimeout(window.__GEOGEEK_BOOT_WATCHDOG__);
    root.dataset.geogeekBoot = 'ready';
    root.dataset.geogeekBootRestored = restored ? 'true' : 'false';
    window.__GEOGEEK_VISUAL_READY__ = true;
    window.__GEOGEEK_VISUAL_READY_AT__ = performance.now();
    dispatchEvent(new CustomEvent('geogeek:visual-ready', { detail: { restored } }));
  };

  addEventListener('pageshow', event => {
    if (event.persisted) finishReveal({ restored: true });
  });

  const start = async () => {
    const fonts = document.fonts?.ready || Promise.resolve();
    await Promise.all([waitForPreinitEnhancements(), withTimeout(fonts, 120)]);
    finishReveal();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
