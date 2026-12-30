import { SITE_ASSET_RELEASE, LAB_DOCUMENT_RELEASE } from './site-release-contract.mjs';

const origin = 'https://geogeeklab.github.io/';
const destinations = new Map([
  ['index.html', 'Home'], ['lab.html', 'Lab'], ['field-notes.html', 'Field Notes'],
  ['atlas.html', 'Atlas'], ['elsewhere.html', 'Elsewhere'],
]);
const themeRelease = SITE_ASSET_RELEASE + '-theme2';
const atlasAssets = /^\/(?:atlas\/atlas-v2\.js|round3-accessibility\.js)$/;
const brandIcons = [
  '<link rel="icon" type="image/png" sizes="64x64" href="/assets/brand/favicon-dark.png">',
  '<link rel="icon" type="image/png" sizes="64x64" href="/assets/brand/favicon-light.png" media="(prefers-color-scheme: dark)">',
  '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=weiji1">'
].join('\n');
const themeAssets = /^\/(?:design-tokens|geo-interactions|coordinates-field|elsewhere-page|lab-optimization|stories\/geospatial-ai-limits\/style)\.css$/;
const entryAssets = /^\/(?:(?:app|geo-interactions|runtime-stability|core\/site-model)\.js|(?:styles(?:\.base)?|ux-refinements|atlas-page)\.css)$/;
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2];
const setAttr = (tag, name, value) => tag.replace(new RegExp(`(\\s${name}\\s*=\\s*)(["'])(.*?)\\2`, 'i'), (_match, prefix, quote) => `${prefix}${quote}${value}${quote}`);

export function normalizePageDesign(html, relative = 'index.html') {
  const pageUrl = new URL(relative.replaceAll('\\', '/'), origin);
  const baseTag = html.match(/<base\b[^>]*>/i)?.[0];
  const base = new URL(baseTag && attr(baseTag, 'href') || pageUrl, pageUrl);
  const localUrl = raw => {
    try {
      const url = new URL(raw.replaceAll('&amp;', '&'), base);
      return url.origin === new URL(origin).origin ? url : null;
    } catch { return null; }
  };
  // Put layout styles in the response exactly once. A deferred enhancement
  // must not append an older stylesheet after the page has already painted.
  if (/\b(?:data-idle-)?src=["'][^"']*ux-preinit\.js/i.test(html)) {
    const sheets = [
      '/editorial-layout.css?v=20260930a',
      '/geo-interactions.css',
      ...(relative === 'index.html' ? ['/home-viewport-fit.css?v=20261003f'] : [])
    ];
    const missing = sheets.filter(sheet => !html.includes(sheet.split('?')[0]));
    html = html.replace(/<script\b[^>]*\s(?:data-idle-)?src=["'][^"']*ux-preinit\.js[^>]*>/i, tag => {
      const links = missing.map(sheet => `<link rel="stylesheet" href="${sheet}">\n`).join('');
      return links + (/\s(?:defer|data-idle-src)\b/i.test(tag) ? tag : tag.replace('>', ' defer>'));
    });
  }
  const ref = attr(html.match(/<body\b[^>]*>/i)?.[0] || '', 'data-record-ref');
  const collection = { notes:'field-notes.html', lab:'lab.html', elsewhere:'elsewhere.html' }[ref?.split(':')[0]];
  html = html.replace(/<body\b[^>]*>/i, tag => {
    if (attr(tag, 'data-page-key') !== 'record') return tag;
    const classes = new Set((attr(tag, 'class') || '').split(/\s+/));
    for (const key of ['ux-inner-page','ux-mobile-v5','ux-page-record']) classes.add(key);
    return setAttr(tag, 'class', [...classes].join(' '));
  });
  // Start the shared heading face before deferred scripts and previews compete for bandwidth.
  if (html.includes('class="site-nav"') && !html.includes('instrument-sans-latin-wght-normal.woff2')) {
    html = html.replace(/<head\b[^>]*>/i, tag => tag + '\n<link rel="preload" as="font" href="/assets/fonts/instrument-sans-latin-wght-normal.woff2" type="font/woff2" crossorigin>');
  }
  // Retain independent product icons. Remove stale icon candidates
  // before declaring the same light/dark pair used by the new homepage.
  const iconLink = /<link\b[^>]*\brel=["'](?:shortcut )?(?:icon|apple-touch-icon)["'][^>]*>/gi;
  const customIcon = (html.match(iconLink) || []).some(tag =>
    !/^\/(?:assets\/brand\/favicon-(?:dark|light)\.png|favicon(?:-32\.png|\.ico|\.svg)|apple-touch-icon\.png)(?:[?#]|$)/.test(attr(tag, 'href') || ''));
  if (!customIcon) {
    html = html.replace(iconLink, '').replace(/<\/head>/i, () => brandIcons + '\n</head>');
  }
  // Match mobile browser chrome to the reading surface, including generated records.
  html = html.replace(/<meta\b[^>]*>/gi, tag =>
    attr(tag, 'name') === 'theme-color' && /^#(?:f4f2ea|f6f4ee)$/i.test(attr(tag, 'content'))
      ? setAttr(tag, 'content', '#ffffff') : tag);
  // Only the root index belongs to the site. Nested instruments own their index files.
  html = html.replace(/<a\b[^>]*>/gi, tag => {
    const href = attr(tag, 'href');
    const url = href && localUrl(href);
    if (url?.pathname !== '/index.html' || url.search || url.hash || href.startsWith('#')) return tag;
    return setAttr(tag, 'href', '/');
  });
  html = html.replace(/(<nav\b[^>]*>)([\s\S]*?)(<\/nav>)/gi, (nav, open, links, close) => {
    if (attr(open, 'id') !== 'primaryNav' && !(attr(open, 'class') || '').split(/\s+/).includes('nav-links')) return nav;
    // Reorder whole links so keyboard order and current-page markers follow the visible navigation.
    const parts = links.split(/(<a\b[^>]*>[\s\S]*?<\/a>)/gi);
    const slots = [];
    const items = new Map();
    for (let i = 1; i < parts.length; i += 2) {
      let tag = parts[i].match(/^<a\b[^>]*>/i)[0];
      const href = attr(tag, 'href');
      const url = href && localUrl(href);
      const name = url?.pathname.split('/').at(-1);
      if (!destinations.has(name) || items.has(name)) continue;
      if (collection === name && !attr(tag, 'aria-current')) tag = tag.replace('>', ' aria-current="page">');
      const destination = name === 'lab.html' ? `/lab.html?release=${LAB_DOCUMENT_RELEASE}` : name;
      slots.push(i);
      items.set(name, `${setAttr(tag, 'href', destination)}${destinations.get(name)}</a>`);
    }
    for (const name of destinations.keys()) {
      if (items.has(name)) parts[slots.shift()] = items.get(name);
    }
    return `${open}${parts.join('')}${close}`;
  });
  html = html.replace(/<(?:script|link)\b[^>]*>/gi, tag => {
    for (const name of ['src', 'data-idle-src', 'href']) {
      const raw = attr(tag, name);
      const url = raw && localUrl(raw);
      if (url?.pathname === '/ux-refinements.js') {
        tag = setAttr(tag, name, '/ux-refinements.js?v=nav20261230');
      } else if (url && entryAssets.test(url.pathname)) {
        tag = setAttr(tag, name, `${url.pathname}?v=entry20261227`);
      } else if (relative === 'atlas.html' && url && atlasAssets.test(url.pathname)) tag = setAttr(tag, name, `${url.pathname}?v=atlas20261227`);
      else if (url && themeAssets.test(url.pathname)) tag = setAttr(tag, name, `${url.pathname}?v=${themeRelease}`);
      else if (url?.pathname === '/core/modules.js') tag = setAttr(tag, name, `${url.pathname}?v=${SITE_ASSET_RELEASE}`);
    }
    return tag;
  });
  if (!/<link\b[^>]*\shref\s*=\s*(['"])\/design-tokens\.css(?:[?#][^'"]*)?\1/i.test(html)) {
    html = html.replace(/<head\b[^>]*>/i, head=>`${head}\n<link rel="stylesheet" href="/design-tokens.css?v=${themeRelease}">`);
  }
  return html;
}
