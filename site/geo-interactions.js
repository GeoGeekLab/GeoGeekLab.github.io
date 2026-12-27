/* GeoGeek global interaction layer — spatial feedback without false geography. */
(() => {
  'use strict';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches && matchMedia('(hover: hover)').matches;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  document.documentElement.classList.add('geo-ui');
  document.body.classList.add('geo-interactions-ready');
  if (reduced) document.documentElement.classList.add('geo-reduced-motion');

  // Semantic contract pass: keep philosophy at section level and make controls/readouts operational.
  // This runs after the synchronous page scripts and also updates shared UI data used by later renders.
  const semanticPass = () => {
    const data = window.GEOGEEK_DATA?.en?.ui;

    if (location.pathname.endsWith('/lab.html') || location.pathname.endsWith('lab.html')) {
      if (data?.lab) data.lab.principle = 'Each instrument declares its extent, resolution, and limit.';
      const principle = $('#labPrinciple');
      if (principle) principle.textContent = 'Each instrument declares its extent, resolution, and limit.';
    }

    const commons = $('#commons');
    if (commons) {
      const commonsUI = data?.commons;
      if (commonsUI?.map) commonsUI.map.none = 'Select a place to inspect distance, bearing, local time, and observations.';
      if (commonsUI) commonsUI.definitions = 'Visits show presence · observations add traces · Now shows current co-presence · relations connect positions.';
      if (commonsUI?.form) commonsUI.form.placeholder = 'What do you observe here?';

      const definition = $('#commonsDefinition');
      if (definition) definition.textContent = 'Visits show presence · observations add traces · Now shows current co-presence · relations connect positions.';

      const heads = $$('.commons-block-head', commons);
      if (heads[0]) {
        const label = $('span', heads[0]);
        const heading = $('h2', heads[0]);
        if (label) label.textContent = 'POSITION / HOST';
        if (heading) heading.textContent = 'Locate a coarse position to measure distance and bearing.';
      }
      if (heads[1]) {
        const label = $('span', heads[1]);
        const heading = $('h2', heads[1]);
        if (label) label.textContent = 'OBSERVATION';
        if (heading) heading.textContent = 'Add a short observation to this place.';
      }
      const observation = $('#observationText');
      if (observation) observation.placeholder = 'What do you observe here?';

      const inspector = $('#commonsInspector');
      if (inspector && !inspector.querySelector('dl')) {
        const copy = $('p', inspector);
        if (copy) copy.textContent = 'Select a place to inspect distance, bearing, local time, and observations.';
      }
    }
  };
  semanticPass();

  // Retired homepage concepts should never re-enter the rendered interface.
  $$('.orbital-instruction, .orbital-keyboard-note, [data-sheet-link="commons-gateway"]').forEach(node => node.remove());

  const pageLabel = () => {
    const kind = document.body.dataset.pageKind;
    if (kind === 'field-notes') return 'NOTES';
    if (kind === 'lab') return 'LAB';
    if (kind === 'atlas') return 'ATLAS';
    if (kind === 'elsewhere') return 'ELSEWHERE';
    if (kind === 'record') return 'RECORD';
    const path = location.pathname;
    if (/field-notes/i.test(path)) return 'NOTES';
    if (/lab/i.test(path)) return 'LAB';
    if (/atlas/i.test(path)) return 'ATLAS';
    if (/elsewhere/i.test(path)) return 'ELSEWHERE';
    return 'FIELD';
  };

  const depth = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    return Math.max(0, Math.min(100, scrollY / max * 100));
  };

  // A persistent relative-depth ruler makes the spatial system visible even on touch devices.
  const ruler = document.createElement('aside');
  ruler.className = 'geo-depth-ruler';
  ruler.setAttribute('aria-hidden', 'true');
  ruler.innerHTML = '<span class="geo-depth-label">FIELD / 0%</span><i class="geo-depth-track"><b></b></i><small>RELATIVE</small>';
  document.body.appendChild(ruler);
  const depthLabel = $('.geo-depth-label', ruler);
  const depthMarker = $('.geo-depth-track b', ruler);

  let scrollRaf = 0;
  const syncDepth = () => {
    scrollRaf = 0;
    const value = depth();
    depthLabel.textContent = `${pageLabel()} / ${Math.round(value)}%`;
    depthMarker.style.setProperty('--geo-depth', `${value}%`);
    ruler.classList.toggle('is-active', scrollY > 20 || document.documentElement.scrollHeight > innerHeight * 1.25);
  };
  addEventListener('scroll', () => {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(syncDepth);
  }, { passive: true });
  addEventListener('resize', () => requestAnimationFrame(syncDepth), { passive: true });
  syncDepth();

  const reactiveSelectors = [
    '.hero', '.page-title', '.coordinates-workbench', '.commons-summary', '.commons-map-layout',
    '.note-row', '.lab-build-row', '.project-card', '.lab-row', '.atlas-reader', '.atlas-workspace',
    '.elsewhere-card', '.record-heading', '.record-conditions', '.record-detail', '.earth-lab-preview', '.instrument-shell'
  ];

  const revealSelectors = [
    '.page-title', '.commons-summary', '.lab-builds', '.lab-group-block', '.atlas-reader', '.atlas-key',
    '.record-heading', '.record-conditions', '.record-detail', '.elsewhere-grid'
  ];

  const attachReactive = element => {
    if (!element || element.dataset.geoBound === '1') return;
    element.dataset.geoBound = '1';
    element.classList.add('geo-reactive');

    const mark = document.createElement('span');
    mark.className = 'geo-field-mark';
    mark.setAttribute('aria-hidden', 'true');
    element.appendChild(mark);

    const update = event => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = Number.isFinite(event?.clientX) ? event.clientX : rect.left + rect.width / 2;
      const y = Number.isFinite(event?.clientY) ? event.clientY : rect.top + rect.height / 2;
      const localX = Math.max(0, Math.min(100, ((x - rect.left) / rect.width) * 100));
      const localY = Math.max(0, Math.min(100, ((y - rect.top) / rect.height) * 100));
      element.style.setProperty('--geo-local-x', `${localX.toFixed(2)}%`);
      element.style.setProperty('--geo-local-y', `${localY.toFixed(2)}%`);
      element.classList.add('is-geo-active');
    };

    element.addEventListener('pointerenter', update, { passive: true });
    element.addEventListener('pointermove', update, { passive: true });
    element.addEventListener('focusin', update);
    element.addEventListener('pointerleave', () => element.classList.remove('is-geo-active'), { passive: true });
    element.addEventListener('focusout', () => element.classList.remove('is-geo-active'));
  };

  const bindReactive = root => reactiveSelectors.forEach(selector => {
    if (root?.matches?.(selector)) attachReactive(root);
    $$(selector, root || document).forEach(attachReactive);
  });
  bindReactive(document);

  new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType === 1) bindReactive(node);
    }));
  }).observe(document.body, { childList: true, subtree: true });

  if (!reduced && 'IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-geo-visible');
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: .08, rootMargin: '0px 0px -4% 0px' });

    revealSelectors.forEach(selector => $$(selector).forEach((element, index) => {
      if (element.dataset.geoReveal === '1') return;
      element.dataset.geoReveal = '1';
      // Enhancements can arrive after paint. Only animate below the fold.
      if (element.getBoundingClientRect().top < innerHeight) {
        element.classList.add('geo-reveal', 'is-geo-visible');
        return;
      }
      element.classList.add('geo-reveal');
      element.style.transitionDelay = `${Math.min(index, 4) * 36}ms`;
      revealObserver.observe(element);
    }));
  }

  const scale = $('.scale-ui');
  if (scale && !reduced) {
    let pulseTimer = 0;
    const pulseScale = () => {
      clearTimeout(pulseTimer);
      scale.classList.remove('geo-scale-change');
      void scale.offsetWidth;
      scale.classList.add('geo-scale-change');
      pulseTimer = setTimeout(() => scale.classList.remove('geo-scale-change'), 560);
    };
    ['#scaleText', '#scaleLevel'].forEach(selector => {
      const node = $(selector);
      if (node) new MutationObserver(pulseScale).observe(node, { childList: true, characterData: true, subtree: true });
    });
  }

  // Motion contract: reduced-motion turns the global GeoField into a static field.
  // The scale readout remains functional; pointer interpolation and perpetual RAF work stop.
  if (reduced) {
    const freezeGeoField = () => window.GeoField?.pause?.();
    freezeGeoField();
    addEventListener('load', freezeGeoField, { once: true });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) requestAnimationFrame(freezeGeoField);
    });
    return;
  }

  if (!finePointer) return;

  const xAxis = document.createElement('i');
  const yAxis = document.createElement('i');
  const readout = document.createElement('div');
  xAxis.className = 'geo-screen-axis geo-screen-axis-x';
  yAxis.className = 'geo-screen-axis geo-screen-axis-y';
  readout.className = 'geo-survey-readout';
  readout.setAttribute('aria-hidden', 'true');
  document.body.append(xAxis, yAxis, readout);

  let targetX = innerWidth * .5;
  let targetY = innerHeight * .5;
  let x = targetX;
  let y = targetY;
  let pointerTimer = 0;
  let raf = 0;
  let lastReadout = 0;

  const updateReadout = now => {
    if (now - lastReadout < 70) return;
    lastReadout = now;
    const nx = Math.max(0, Math.min(100, x / Math.max(1, innerWidth) * 100));
    const ny = Math.max(0, Math.min(100, y / Math.max(1, innerHeight) * 100));
    readout.textContent = `${pageLabel()} / X ${nx.toFixed(1)} · Y ${ny.toFixed(1)} · DEPTH ${depth().toFixed(0)}% · RELATIVE`;
  };

  const render = now => {
    raf = 0;
    x += (targetX - x) * .26;
    y += (targetY - y) * .26;
    document.documentElement.style.setProperty('--geo-screen-x', `${x.toFixed(2)}px`);
    document.documentElement.style.setProperty('--geo-screen-y', `${y.toFixed(2)}px`);
    updateReadout(now);
    if (Math.abs(targetX - x) + Math.abs(targetY - y) > .4) raf = requestAnimationFrame(render);
  };

  const wake = () => {
    document.body.classList.add('geo-pointer-active');
    clearTimeout(pointerTimer);
    pointerTimer = setTimeout(() => document.body.classList.remove('geo-pointer-active'), 1450);
  };

  addEventListener('pointermove', event => {
    targetX = event.clientX;
    targetY = event.clientY;
    wake();
    if (!raf) raf = requestAnimationFrame(render);
  }, { passive: true });

  addEventListener('scroll', () => {
    if (document.body.classList.contains('geo-pointer-active')) updateReadout(performance.now());
  }, { passive: true });
})();
