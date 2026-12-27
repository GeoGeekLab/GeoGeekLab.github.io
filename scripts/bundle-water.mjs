// Collapse Water's blocking style requests without moving any scientific scripts.
// Keep the two host readiness markers on real, separately observable stylesheets.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../dist/water/workbench-v10-2/', import.meta.url);
const app = new URL('app/index.html', root);
let html = await readFile(app, 'utf8');

async function sheet(file) {
  const css = await readFile(new URL(file, root), 'utf8');
  if (/@import\b|url\s*\(/i.test(css)) throw Error('Resolve relative URLs before bundling ' + file);
  return css;
}

async function bundle(name, files) {
  const css = (await Promise.all(files.map(sheet))).join('\n');
  const key = createHash('sha256').update(css).digest('hex').slice(0,12);
  await writeFile(new URL(name, root), css);
  return '../' + name + '?v=' + key;
}

const base = [...html.matchAll(/<link rel="stylesheet" href="\.\.\/((?:v102-[\w-]+|water-quiet)\.css)\?[^"]+">/g)];
if (base.length) {
  const href = await bundle('water-base.css', base.map(match => match[1]));
  for (const match of base) html = html.replace(match[0], match === base[0] ? '<link rel="stylesheet" href="' + href + '">' : '');
  const manifest = await readFile(new URL('award-concept.css', root), 'utf8');
  const imports = [...manifest.matchAll(/@import url\("([^"?]+)\?[^"]+"\);/g)];
  if (!imports.length || manifest.replace(/\/\*[\s\S]*?\*\//g,'').replace(/@import[^;]*;/g,'').trim()) {
    throw Error('Expected a Water presentation stylesheet manifest');
  }
  const concept = await bundle('water-concept.css', imports.map(match => match[1]));
  html = html.replace(/\.\.\/award-concept\.css\?v=[^"]+/, concept);
  await writeFile(app, html);
}
