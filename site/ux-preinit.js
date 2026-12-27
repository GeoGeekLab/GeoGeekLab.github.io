/* GeoGeek UX v4 — early state bootstrap. */
(() => {
  'use strict';

  // GitHub Pages already serves the same index artifact for `/` and
  // `/index.html`. Do not perform a client-side redirect: it creates a second
  // navigation and can expose a stale first frame on entry/return.
  document.documentElement.lang = 'en';

  // Report enhancement readiness independently of page visibility.
  window.__GEOGEEK_PREINIT_READY__ = false;
  const signalPreinitReady = () => {
    if (window.__GEOGEEK_PREINIT_READY__) return;
    window.__GEOGEEK_PREINIT_READY__ = true;
    dispatchEvent(new CustomEvent('geogeek:preinit-ready'));
  };
  const appendTrackedScript = ({ selector, src, datasetKey }) => {
    if (document.querySelector(selector)) return Promise.resolve();
    return new Promise(resolve => {
      const script = document.createElement('script');
      script.src = src;
      script.dataset[datasetKey] = 'script';
      script.async = false;
      const done = () => {
        script.dataset.geogeekReady = 'true';
        resolve();
      };
      script.addEventListener('load', done, { once: true });
      script.addEventListener('error', done, { once: true });
      document.head.appendChild(script);
    });
  };

  // Only the archived homepage owns Coordinates and Commons. Many articles
  // also end in index.html, so the pathname is not a page type.
  const isHome = document.body?.dataset.pageKind === 'home';

  // Coordinates originally used the section-head component while Commons used
  // page-title. Normalize the Coordinates title band before the interaction
  // layer initializes so both sections share typography, border, reveal motion,
  // and page-title behavior without changing either section's content logic.
  const normalizeHomeConceptHeaders = () => {
    if (!isHome) return;
    const coordinatesHeader = document.querySelector('#now .coordinates-head');
    if (!coordinatesHeader) return;

    coordinatesHeader.classList.add('page-title', 'coordinates-home-title');

    const label = coordinatesHeader.querySelector('.section-label');
    if (label) label.classList.add('eyebrow');

    const intro = coordinatesHeader.querySelector('.concept-section-intro');
    if (intro) intro.classList.add('page-intro');
  };

  const loadInteractions = () => {
    normalizeHomeConceptHeaders();
    const pending = [];

    pending.push(appendTrackedScript({
      selector: 'script[data-geo-interaction="script"]',
      src: '/geo-interactions.js?v=entry20261227',
      datasetKey: 'geoInteraction',
    }));

    // The homepage uses section ownership for its semantic scale. Load this
    // after the DOM and synchronous page scripts are complete so GeoScale and
    // all three homepage sections already exist.
    if (isHome) {
      pending.push(appendTrackedScript({
        selector: 'script[data-home-scale="script"]',
        src: '/home-scale.js?v=20261004a',
        datasetKey: 'homeScale',
      }));
    }

    Promise.allSettled(pending).then(signalPreinitReady);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadInteractions, { once: true });
  else loadInteractions();

  try {
    const y = Number(sessionStorage.getItem('geogeek-ux-scroll-y'));
    if (Number.isFinite(y) && y > 0) {
      sessionStorage.removeItem('geogeek-ux-scroll-y');
      addEventListener('load', () => requestAnimationFrame(() => scrollTo(0, y)), { once: true });
    }
  } catch {}
})();
