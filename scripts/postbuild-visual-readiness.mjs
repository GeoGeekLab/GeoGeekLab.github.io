#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bootPreinit } from './boot-contract.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const runtime = '/visual-readiness.js?v=entry20261227';
const preinitVersion = 'entry20261227';

const exists = file => fs.access(file).then(() => true).catch(() => false);

async function htmlFiles(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await htmlFiles(file));
    else if (/\.html$/i.test(entry.name)) out.push(file);
  }
  return out;
}

function tracksReadiness(relative) {
  // Standalone instrument runtimes own their own activation screens. The site
  // document system (home, collections, records, Origin and stories) shares
  // this readiness contract.
  return !/^(?:play|earth|orbital)\//i.test(relative);
}

function darkSurface(relative) {
  return /^origin\//i.test(relative);
}

function refreshCriticalBootstrap(html) {
  // The old preinit contained the / -> /index.html redirect. Updating its source
  // without changing the URL is insufficient because browsers and Pages may
  // retain the previous version. Preserve relative path prefixes but force a new
  // cache key anywhere ux-preinit participates in an entry document.
  return html.replace(
    /src=(['"])([^'"]*\/)?ux-preinit\.js(?:\?v=[^'"]*)?\1/gi,
    (_match, quote, prefix = '') => `src=${quote}${prefix}ux-preinit.js?v=${preinitVersion}${quote}`
  );
}

function injectBoot(html, relative) {
  if (/data-geogeek-visual-readiness=(['"])true\1/i.test(html)) return html;
  const surface = darkSurface(relative) ? 'dark' : 'paper';
  // Only the Water shell is assembled in two phases. Its inline renderer
  // creates the plots, then deferred code compacts the controls and moves
  // the methods panel. Reserve the real layout until both phases settle.
  // With scripts disabled or a failed runtime the selector never stays active.
  const workbench = relative === 'water/workbench-v10-2/app/index.html'
    ? '<style>html[data-geogeek-boot="loading"] #shell{visibility:hidden}</style>'
    : '';
  const preinit = `<script data-geogeek-boot-preinit>${bootPreinit(surface)}</script>${workbench}`;
  const script = `<script src="${runtime}" defer data-geogeek-visual-readiness="true"></script>`;

  html = html.replace(/<head\b[^>]*>/i, match => `${match}\n${preinit}`);
  html = html.replace(/<\/body>/i, `${script}\n</body>`);
  return html;
}

if (!(await exists(dist))) throw new Error(`Missing build output: ${dist}`);
if (!(await exists(path.join(dist, 'visual-readiness.js')))) {
  throw new Error('Missing visual-readiness.js in build output.');
}

let count = 0;
for (const file of await htmlFiles(dist)) {
  const relative = path.relative(dist, file).replaceAll('\\', '/');
  if (!tracksReadiness(relative)) continue;
  let html = await fs.readFile(file, 'utf8');
  html = refreshCriticalBootstrap(html);
  const patched = injectBoot(html, relative);
  await fs.writeFile(file, patched);
  count += 1;
}

console.log(`Applied non-blocking readiness markers to ${count} HTML documents.`);
