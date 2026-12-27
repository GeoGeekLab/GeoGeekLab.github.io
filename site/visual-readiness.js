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

  // Lab embeds Water and attaches its compact navigation on iframe load.
  // Standalone pages do not receive that enhancement. Never wait for it there.
  const embeddedLayout = () => {
    if (!window.frameElement?.matches('iframe.water-v102-frame')) return;
    return new Promise(resolve => {
      const finish = () => {
        observer.disconnect();
        document.removeEventListener('load', check, true);
        clearTimeout(timer);
        resolve();
      };
      const check = () => {
        if (document.querySelector('.water-attention-switch') &&
            document.querySelector('link[data-water-attention-style]')?.sheet &&
            document.querySelector('link[data-water-award-concept]')?.sheet) finish();
      };
      const observer = new MutationObserver(check);
      const timer = setTimeout(finish, 1200);
      observer.observe(document.body, { childList:true, subtree:true });
      document.addEventListener('load', check, true);
      check();
    });
  };

  const start = async () => {
    const fonts = document.fonts?.ready || Promise.resolve();
    await Promise.all([embeddedLayout(), waitForPreinitEnhancements(), withTimeout(fonts, 120)]);
    finishReveal();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
