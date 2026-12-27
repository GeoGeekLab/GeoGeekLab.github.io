#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

async function exists(file) {
  try { await fs.access(file); return true; }
  catch { return false; }
}

async function htmlFiles(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await htmlFiles(file));
    else if (/\.html$/i.test(entry.name)) out.push(file);
  }
  return out;
}

function injectAssets(html) {
  if (!/runtime-stability\.css/i.test(html)) {
    html = html.replace(/<\/head>/i, '<link rel="stylesheet" href="/runtime-stability.css">\n</head>');
  }
  if (!/runtime-stability\.js/i.test(html)) {
    html = html.replace(/<\/body>/i, '<script src="/runtime-stability.js" defer></script>\n</body>');
  }
  return html;
}

function patchAtlas(html) {
  const fallback = `<section class="runtime-fallback atlas-static-fallback" aria-label="Atlas fallback">
    <strong>Atlas fallback</strong>
    <p>The relational projection requires JavaScript. The underlying collections remain available directly.</p>
    <a href="field-notes.html">Field Notes ↗</a> · <a href="lab.html">Lab ↗</a> · <a href="elsewhere.html">Elsewhere ↗</a>
  </section>
  <script>
    // A normal load must never paint the no-script message. Deferred Atlas
    // scripts finish before DOMContentLoaded, including when a request fails.
    document.addEventListener('DOMContentLoaded', () => {
      const fallback = document.querySelector('.atlas-static-fallback');
      if (document.querySelector('#atlasStage .atlas-node')) fallback.remove();
      else fallback.setAttribute('data-unavailable', '');
    }, { once: true });
  </script>`;
  if (!/atlas-static-fallback/i.test(html)) html = html.replace('<div class="atlas-controls">', `${fallback}\n<div class="atlas-controls">`);
  return html;
}

for (const file of await htmlFiles(dist)) {
  let html = await fs.readFile(file, 'utf8');
  const base = path.basename(file).toLowerCase();
  const rel = path.relative(dist, file).replace(/\\/g, '/');
  if (base === 'atlas.html' || rel === 'atlas.html') html = patchAtlas(html);
  html = injectAssets(html);
  await fs.writeFile(file, html);
}

for (const required of ['runtime-stability.js', 'runtime-stability.css']) {
  if (!(await exists(path.join(dist, required)))) throw new Error(`Missing runtime stability asset: ${required}`);
}

console.log('Applied GeoGeek runtime stability guards and static fallbacks.');
