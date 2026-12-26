// Keep the mobile gate cheap, including when opened directly at a fragment.
(() => {
  const entry = document.currentScript;
  const base = new URL('.', entry.src);
  const desktop = matchMedia('(min-width: 768px)');
  const load = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(src, base).href;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Unavailable: ' + src));
    document.head.append(script);
  });
  let started = false;
  function start() {
    if (!desktop.matches || started) return;
    started = true;
    desktop.removeEventListener('change', start);
    if (entry.dataset.page === 'about') {
      load('about-chrome.js').catch(console.warn);
      return;
    }
    load('site.js?v=2').catch(console.warn);
    const section = document.getElementById('frame-03');
    const atlas = document.getElementById('v12Atlas');
    const retry = document.getElementById('map-retry');
    let observer, pending = false, geodesic;
    let attempts = 0;
    async function openMap() {
      if (pending || !desktop.matches) return;
      pending = true;
      const moduleURL = new URL('commons.js?v=2', base);
      if (attempts++) moduleURL.searchParams.set('retry', attempts);
      observer?.disconnect();
      section.removeEventListener('focusin', openMap);
      retry.hidden = true;
      section.setAttribute('aria-busy', 'true');
      try {
        // Only static markup from this release is inserted. There is no user SVG.
        const [svg, module] = await Promise.all([
          fetch(new URL('commons-map.svg', base)).then(response => {
            if (!response.ok) throw new Error('Map HTTP ' + response.status);
            return response.text();
          }),
          import(moduleURL.href),
          geodesic ??= load('geographiclib-geodesic.min.js').catch(console.warn)
        ]);
        const map = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
        if (map.id !== atlas.id || !map.querySelector('#v12-cities')) throw new Error('Invalid map');
        atlas.replaceChildren(...map.childNodes);
        module.initializeCommons();
        section.querySelector('.v12-info').inert = false;
      } catch (error) {
        console.warn(error);
        pending = false;
        section.classList.add('v18-entered');
        retry.hidden = false;
      } finally {
        section.removeAttribute('aria-busy');
      }
    }
    retry.addEventListener('click', openMap);
    const fragment = () => {
      const target = { '#now':'frame-02', '#commons':'frame-03' }[location.hash];
      if (target) document.getElementById(target).scrollIntoView({behavior:'instant'});
      if (target === 'frame-03' || location.hash === '#frame-03') openMap();
    };
    section.addEventListener('focusin', openMap);
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) openMap();
      }, {rootMargin:'0px 0px 550px'});
      observer.observe(section);
    } else openMap();
    addEventListener('hashchange', fragment);
    fragment();
  }
  desktop.addEventListener('change', start);
  // Let the static hero paint before reading the layout for pointer effects.
  if (location.hash || entry.dataset.page === 'about') start();
  else requestAnimationFrame(() => requestAnimationFrame(start));
})();
