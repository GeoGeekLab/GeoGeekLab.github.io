// Do not initialize desktop interactions behind the mobile gate.
(() => {
  const entry = document.currentScript;
  const base = new URL('.', entry.src);
  const desktop = matchMedia('(min-width: 768px)');
  let initialized = false;
  const load = src => new Promise(resolve => {
    const script = document.createElement('script');
    script.src = new URL(src, base).href;
    script.onload = resolve;
    script.onerror = () => { console.warn('GeoGeek optional script unavailable:', src); resolve(); };
    document.head.append(script);
  });
  async function start() {
    if (!desktop.matches || initialized) return;
    initialized = true;
    if (entry.dataset.page === 'about') { await load('about-chrome.js'); return; }
    await load('site.js');
    // Commons has its own spherical-distance fallback if GeographicLib cannot load.
    await load('https://geographiclib.sourceforge.io/scripts/geographiclib-geodesic.min.js');
    await load('commons.js');
  }
  desktop.addEventListener('change', start);
  start();
})();
