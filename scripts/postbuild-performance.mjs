#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const contentRoot = path.join(root, 'content', 'field-notes');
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

async function loadFieldNoteSeriesKeys() {
  const map = new Map();
  if (!(await exists(contentRoot))) return map;
  for (const entry of await fs.readdir(contentRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(contentRoot, entry.name, 'record.json');
    if (!(await exists(file))) continue;
    const record = JSON.parse(await fs.readFile(file, 'utf8'));
    const ref = String(record.ref || record.id || entry.name).trim();
    const key = String(record?.data?.seriesKey || '').trim().toLowerCase();
    if (ref && key) map.set(ref, key);
  }
  return map;
}

function isIntentionalSyncBootstrap(src) {
  return /(?:^|\/)ux-preinit\.js(?:[?#].*)?$/i.test(src);
}

function addDeferToClassicLocalScripts(html) {
  return html.replace(/<script\b([^>]*)><\/script>/gi, (match, attrs) => {
    const source = attrs.match(/(?:^|\s)src\s*=\s*(['"])([^'"]+)\1/i);
    if (!source) return match;
    const src = source[2];
    // Critical non-module scripts that export globals consumed by a subsequent
    // inline boot entrypoint must execute in parser order, not after parsing.
    // This escape hatch is explicit; all other classic local scripts stay deferred.
    if (/\bdata-geogeek-sync-dependency(?:\s|=|$)/i.test(attrs)) return match;
    if (/\bdata-idle-src\s*=/i.test(attrs)) return match;
    if (/\b(?:defer|async)\b/i.test(attrs) || /\btype\s*=\s*(['"])module\1/i.test(attrs)) return match;
    if (/^(?:https?:)?\/\//i.test(src)) return match;
    if (isIntentionalSyncBootstrap(src)) return match;
    return match.replace(/><\/script>$/i, ' defer></script>');
  });
}

function primeMobilePageState(html, pageKind) {
  return html.replace(/<body\b([^>]*)>/i, (match, attrs) => {
    const classMatch = attrs.match(/\bclass=(['"])([^'"]*)\1/i);
    const required = ['ux-inner-page', 'ux-mobile-v5', `ux-page-${pageKind}`];
    if (classMatch) {
      const classes = new Set(classMatch[2].split(/\s+/).filter(Boolean));
      required.forEach(value => classes.add(value));
      const replacement = `class=${classMatch[1]}${[...classes].join(' ')}${classMatch[1]}`;
      attrs = attrs.replace(classMatch[0], replacement);
    } else {
      attrs += ` class="${required.join(' ')}"`;
    }
    if (!/\bdata-page-kind=/.test(attrs)) attrs += ` data-page-kind="${pageKind}"`;
    return `<body${attrs}>`;
  });
}

function stabilizeFieldNotes(html, seriesKeys) {
  if (!/data-static-note-list/i.test(html)) return html;
  const links = [
    '<link rel="stylesheet" href="/editorial-layout.css?v=20260930a">',
    '<link rel="stylesheet" href="/geo-interactions.css?v=20260930g">'
  ].filter(link => !html.includes(link.split('href="')[1].split('"')[0]));
  if (links.length) html = html.replace(/<\/head>/i, `${links.join('\n')}\n</head>`);

  html = primeMobilePageState(html, 'field-notes');
  html = html.replace(/(<article\b[^>]*class=(['"])[^'"]*static-note-row[^'"]*\2[^>]*\bdata-series=(['"]))[^'"]*(\3[^>]*\bdata-record-ref=(['"])([^'"]+)\5)/gi,
    (match, start, _classQuote, _seriesQuote, rest, _refQuote, ref) => {
      const key = seriesKeys.get(ref);
      return key ? `${start}${key}${rest}` : match;
    });
  return html;
}

function stabilizeAtlas(html) {
  if (!/class=(['"])[^'"]*atlas-page[^'"]*\1/i.test(html)) return html;
  return primeMobilePageState(html, 'atlas');
}

function lazyHomeCommons(html) {
  if (!/id=(['"])commons\1/i.test(html) || !/commons\/commons\.js/i.test(html)) return html;
  const commonsFiles = new Set([
    'commons/config.js',
    'commons/geo.js',
    'commons/demo-data.js',
    'commons/commons-data.js',
    'commons/commons.js'
  ]);

  html = html.replace(/\s*<script\b([^>]*)><\/script>/gi, (match, attrs) => {
    const source = attrs.match(/(?:^|\s)src\s*=\s*(['"])([^'"]+)\1/i);
    if (!source) return match;
    const clean = source[2].replace(/^\.?\//, '').replace(/[?#].*$/, '');
    return commonsFiles.has(clean) ? '' : match;
  });

  if (!/commons\/loader\.js/.test(html)) {
    html = html.replace(/<\/body>/i, '<script src="/commons/loader.js?v=20261001a" defer></script>\n</body>');
  }
  return html;
}

async function patchHtml(file, seriesKeys) {
  let html = await fs.readFile(file, 'utf8');
  html = addDeferToClassicLocalScripts(html);
  const relative = path.relative(dist, file).replaceAll('\\', '/');
  if (relative === 'field-notes.html') html = stabilizeFieldNotes(html, seriesKeys);
  if (relative === 'atlas.html') html = stabilizeAtlas(html);
  if (relative === 'index.html') html = lazyHomeCommons(html);
  await fs.writeFile(file, html);
}

async function main() {
  if (!(await exists(dist))) throw new Error(`Missing build output: ${dist}`);
  const files = await walk(dist);
  const seriesKeys = await loadFieldNoteSeriesKeys();
  for (const file of files.filter(file => file.endsWith('.html'))) await patchHtml(file, seriesKeys);
  console.log(`Applied browser performance pass to ${files.filter(file => file.endsWith('.html')).length} HTML files · ${seriesKeys.size} Field Note series keys.`);
}

await main();
