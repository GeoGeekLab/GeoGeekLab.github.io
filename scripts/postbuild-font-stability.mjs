#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import { publishFonts } from './local-fonts.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizePageDesign } from './site-design-contract.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = process.env.GEOGEEK_DIST
  ? path.resolve(process.env.GEOGEEK_DIST)
  : path.join(root, 'dist');

const exists = file => fs.access(file).then(() => true).catch(() => false);

async function walk(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(file));
    else out.push(file);
  }
  return out;
}

function addStableFontStylesheet(html, relative) {
  // The embedded workbench must paint without a third-party font round trip.
  // Optional display keeps the first chosen face for this navigation, avoiding
  // a late font swap that reflows the full-height mobile scientific workspace.
  if (relative.replaceAll('\\', '/') === 'water/workbench-v10-2/app/index.html') {
    const earlyAssets = [];
    for (const tag of html.match(/<(?:link|script)\b[^>]*>/gi) || []) {
      const css = /\brel="stylesheet"/.test(tag) && tag.match(/\bhref="(\.{1,2}\/[^"?#]+\.css(?:[^" ]*)?)"/)?.[1];
      const script = /\bdata-geogeek-sync-dependency=/.test(tag) && tag.match(/\ssrc="([^"]+)"/)?.[1];
      if (css || script) earlyAssets.push(`<link rel="preload" as="${css ? 'style' : 'script'}" href="${css || script}" data-water-early-asset>`);
    }
    // Discover dependencies before parser-ordered scientific bootstrap scripts.
    // Preloading changes fetch timing, never their execution order.
    if (!html.includes('data-water-early-asset')) html = html.replace(/<meta charset="utf-8">/i, tag => `${tag}\n${earlyAssets.join('\n')}`);
    const escaped = '/assets/fonts/workbench.css';
    return html.replace(/<\/head>/i, `<link rel="stylesheet" href="${escaped}" media="print" onload="this.media='all'" data-geogeek-fonts="optional-workbench">\n<noscript><link rel="stylesheet" href="${escaped}"></noscript>\n</head>`);
  }
  const escaped = '/assets/fonts/site.css';
  const stylesheet = `<link rel="stylesheet" href="${escaped}" data-geogeek-fonts="stable">`;
  return html.replace(/<\/head>/i, `${stylesheet}\n</head>`);
}

export function normalizeFontHtml(html, relative = 'index.html') {
  html = normalizePageDesign(html, relative);
  // Idempotent even on previously generated pages with noscript fallbacks.
  html = html.replace(/<link\b[^>]*\bhref=["'](?:https:\/\/fonts\.(?:googleapis|gstatic)\.com(?:\/[^"']*)?|\/assets\/fonts\/(?:site|workbench)\.css)["'][^>]*>/gi, '')
    .replace(/<noscript>\s*<\/noscript>/gi, '');
  html = addStableFontStylesheet(html, relative);
  return html;
}

export function normalizeFontCss(css) {
  css = css.replace(
    /@import\s+url\((['"])https:\/\/fonts\.googleapis\.com\/[^'"]+\1\);?\s*/gi,
    ''
  );
  return css;
}

async function main() {
  if (!(await exists(dist))) throw new Error(`Missing build output: ${dist}`);
  await publishFonts(dist);
  const files = await walk(dist);
  const htmlFiles = files.filter(file => file.endsWith('.html'));
  const cssFiles = files.filter(file => file.endsWith('.css'));

  for (const file of htmlFiles) {
    const html = await fs.readFile(file, 'utf8');
    await fs.writeFile(file, normalizeFontHtml(html, path.relative(dist, file)));
  }

  for (const file of cssFiles) {
    const css = await fs.readFile(file, 'utf8');
    await fs.writeFile(file, normalizeFontCss(css));
  }

  console.log(`Normalized font delivery in ${htmlFiles.length} HTML files and ${cssFiles.length} CSS files.`);
}

await main();
