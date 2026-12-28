// Apply the shared palette to the assembled Pages release, including generated records.
// Keep the legacy homepage and independent scientific visualisations untouched.
import { promises as fs } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const css = await fs.readFile(new URL('../next/colour-v2.css', import.meta.url), 'utf8');
if (/<\/style|@import|url\(/i.test(css)) throw new Error('Colour CSS must be self-contained');
const hash = createHash('sha256').update(css).digest('hex').slice(0, 12);
const asset = 'assets/geogeek-v1/colour-' + hash + '.css';
const link = '<link rel="stylesheet" href="/' + asset + '">';
const inline = '<style data-gg-palette>\n' + css + '</style>';

function palette(route) {
  if (/^(index|about-logo)\.html$/.test(route)) return 'observatory';
  if (/^origin\/(cn\/)?index\.html$/.test(route)) return 'origin';
  if (route === 'water/workbench-v10-2/app/index.html') return 'water';
  if (/^(lab|atlas|field-notes|elsewhere|record)\.html$/.test(route) ||
      /^(records|field-notes|elsewhere)\/.+\.html$/.test(route)) return 'paper';
}

await fs.writeFile(path.join(dist, asset), css, { flag: 'wx' });
const counts = {};
for (const file of await fs.readdir(dist, { recursive: true })) {
  const route = file.split(path.sep).join('/');
  const mode = palette(route);
  if (!mode) continue;
  const target = path.join(dist, file);
  let html = await fs.readFile(target, 'utf8');
  if (/<meta\b[^>]*http-equiv=["']?refresh\b/i.test(html)) continue;
  if (!/<html\b/i.test(html) || !/<\/head\s*>/i.test(html) || /data-gg-colour=/i.test(html)) {
    throw new Error('Unexpected document structure in ' + route);
  }
  const tint = mode === 'observatory' || mode === 'origin' ? '#081821' : '#F7F7F2';
  const meta = /<meta\b[^>]*\bname=["']theme-color["'][^>]*>/gi;
  const theme = '<meta name="theme-color" content="' + tint + '">';
  const style = mode === 'observatory' ? inline : link;
  const additions = meta.test(html) ? style : theme + '\n' + style;
  html = html.replace(/<html\b[^>]*>/i, tag => tag.slice(0, -1) + ' data-gg-colour="' + mode + '">')
    .replace(meta, tag => tag.replace(/content=["'][^"']*["']/i, 'content="' + tint + '"'))
    .replace(/<\/head\s*>/i, () => additions + '\n</head>');
  await fs.writeFile(target, html);
  counts[mode] = (counts[mode] || 0) + 1;
}
console.log('GeoGeek colour v2', hash, counts);
