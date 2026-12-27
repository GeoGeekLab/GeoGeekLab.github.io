// Assemble the final release artifact from a clean legacy build.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const next = path.join(root, 'next');
const namespace = '/assets/geogeek-v1/';
const required = ['index.html','about-logo.html'];
const oldPages = ['lab.html','field-notes.html','atlas.html','elsewhere.html'];
const read = file => fs.readFile(file, 'utf8');
const oldHome = await read(path.join(dist, 'index.html'));
if (oldHome.includes('data-geogeek-edition="next-v1"')) throw new Error('Run against a fresh legacy build.');
for (const page of oldPages) await fs.access(path.join(dist, page));
const newPages = new Map();
const homeStyle = path.join(next, 'assets/site.css');
let embeddedStyle = false;
for (const page of required) {
  let html = await read(path.join(next, page));
  if (!html.includes('desktop-gate') || !html.includes('href="/legacy/"')) throw new Error('Missing edition gate or link: '+page);
  // The two desktop documents share the document palette without a new blocking request.
  if (html.includes('<!-- shared-design-tokens -->')) {
    const tokens = await read(path.join(dist, 'design-tokens.css'));
    if (/<\/style/i.test(tokens)) throw new Error('Unsafe style content in design tokens');
    html = html.replace('<!-- shared-design-tokens -->', () => '<style data-gg-tokens>' + tokens + '</style>');
  }
  // Put the landing page's render-blocking CSS in the first response. Keep
  // the actual WOFF2 files at the shared, cacheable URLs used by other pages.
  if (page === 'index.html' && html.includes('assets/site.css')) {
    const css = await read(homeStyle);
    const fonts = await read(path.join(dist, 'assets/fonts/site.css'));
    if (/<\/style/i.test(css + fonts) || /url\((?!#)/i.test(css) || /url\((?![\w.-]+\.woff2\))/i.test(fonts)) {
      throw new Error('Check relative URLs or unsafe markup before embedding homepage CSS');
    }
    const fontCSS = fonts.replaceAll('url(', 'url(/assets/fonts/');
    html = html.replace(/<link rel="stylesheet" href="assets\/site\.css[^"]*">/, () => '<style>' + css + '</style>')
      .replace(/<link rel="stylesheet" href="\/assets\/fonts\/site\.css"[^>]*>/,
        () => '<style media="(min-width:768px)">' + fontCSS + '</style>');
    if (!html.includes(css) || !html.includes(fontCSS)) throw new Error('Homepage stylesheet link changed');
    embeddedStyle = true;
  }
  html = html.replace(/\b(href|src)="assets\/([^"\s]+)"/g, (_, attr, asset) => attr+'="'+namespace+asset+'"');
  html = html.replace(/<html\b/i, '<html data-geogeek-edition="next-v1"');
  for (const match of html.matchAll(/\b(?:href|src)="\/assets\/geogeek-v1\/([^"?#]+)(?:[?#][^"]*)?"/g)) await fs.access(path.join(next, 'assets', match[1]));
  newPages.set(page, html);
}
const target = path.join(dist, 'assets', 'geogeek-v1');
const legacy = path.join(dist, 'legacy');
const oldHomeHref = html => html.replace(/(<a\b[^>]*?\bhref=)(["'])(?:\/)?index\.html(?=\2|#)/gi, '$1$2/legacy/');
let archive = oldHomeHref(oldHome);
if (/<base\b/i.test(archive)) throw new Error('Legacy homepage already has a base URL; inspect before migrating.');
archive = archive.replace(/<head\b[^>]*>/i, '$&\n<base href="/">');
archive = archive.replace(/(<a\b[^>]*?\bhref=)(["'])#/gi, '$1$2/legacy/#');
if (/<\/footer>/i.test(archive)) archive = archive.replace(/<\/footer>/i, '<a href="/">Explore the new GeoGeek ↗</a></footer>');
else throw new Error('Legacy homepage footer not found.');
// Validate both destinations before touching the build. fs.cp must create target.
for (const destination of [target, legacy]) {
  try {
    await fs.lstat(destination);
    throw new Error('Overlay destination already exists: '+destination);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
await fs.access(path.join(next,'THIRD-PARTY-NOTICES.md'));
await fs.cp(path.join(next,'assets'), target, {
  recursive: true, errorOnExist: true, force: false,
  filter: source => !embeddedStyle || source !== homeStyle
});
if (newPages.get('index.html').includes('commons-map.svg')) {
  // Keep the old image URL available to already cached landing pages.
  await fs.copyFile(path.join(dist,'assets/brand/geogeek-symbol-white.png'), path.join(target,'geogeek-symbol-white.png'));
  const library = path.join(root, 'node_modules', 'geographiclib-geodesic');
  await fs.copyFile(path.join(library, 'geographiclib-geodesic.min.js'), path.join(target, 'geographiclib-geodesic.min.js'));
  await fs.copyFile(path.join(library, 'LICENSE.txt'), path.join(target, 'geographiclib-LICENSE.txt'));
}
await fs.copyFile(path.join(next,'THIRD-PARTY-NOTICES.md'),path.join(target,'THIRD-PARTY-NOTICES.md'));
await fs.mkdir(legacy, { recursive: false });
await fs.writeFile(path.join(legacy,'index.html'),archive);
// Keep old content and science routes at their original URLs. Only change home links in four legacy landing pages.
for (const page of oldPages) {
  const file = path.join(dist,page);
  const html = await read(file);
  const updated = oldHomeHref(html);
  if (updated !== html) await fs.writeFile(file,updated);
}
for (const [page,html] of newPages) await fs.writeFile(path.join(dist,page),html);
console.log('GeoGeek next homepage overlay complete; old homepage at /legacy/, original science/content URLs retained.');
