#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const site = path.join(root, 'site');
const preinitVersion = 'entry20261227';

async function htmlFiles(dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await htmlFiles(file));
    else if (/\.html$/i.test(entry.name)) out.push(file);
  }
  return out;
}

const tracksReadiness = relative => !/^(?:play|earth|orbital)\//i.test(relative);
const fail = message => { throw new Error(`Visual readiness QA: ${message}`); };

const runtimeFile = path.join(dist, 'visual-readiness.js');
const runtime = await fs.readFile(runtimeFile, 'utf8').catch(() => '');
if (!runtime) fail('missing dist/visual-readiness.js');
for (const contract of [
  'pageshow',
  'event.persisted',
  '__GEOGEEK_VISUAL_READY__',
  'waitForPreinitEnhancements',
  'document.fonts'
]) {
  if (!runtime.includes(contract)) fail(`runtime missing ${contract} contract`);
}

const sourcePreinit = await fs.readFile(path.join(site, 'ux-preinit.js'), 'utf8');
if (/location\.replace\(['"]\/index\.html/.test(sourcePreinit)) {
  fail('ux-preinit still redirects / to /index.html');
}
for (const contract of ['__GEOGEEK_PREINIT_READY__', 'geogeek:preinit-ready', 'appendTrackedScript']) {
  if (!sourcePreinit.includes(contract)) fail(`ux-preinit missing ${contract} readiness contract`);
}

let checked = 0;
for (const file of await htmlFiles(dist)) {
  const relative = path.relative(dist, file).replaceAll('\\', '/');
  if (!tracksReadiness(relative)) continue;
  const html = await fs.readFile(file, 'utf8');
  const required = [
    'data-geogeek-boot-preinit',
    'data-geogeek-visual-readiness="true"',
    '/visual-readiness.js?v=entry20261227'
  ];
  for (const marker of required) {
    if (!html.includes(marker)) fail(`${relative} missing ${marker}`);
  }
  if (/geogeek-boot-(cover|critical|brand|scale)|VIEW \/ READYING|CHANGING SCALE…/i.test(html)) {
    fail(`${relative} still paints a transitional cover`);
  }
  for (const tag of html.match(/<a\b[^>]*class="brand"[^>]*>/gi) || []) {
    if (!tag.includes('href="/"')) fail(`${relative} brand does not return to /`);
  }
  if (/<script\b[^>]*\ssrc=["'][^"']*ux-preinit\.js[^>]*>/i.test(html) && !/<script\b[^>]*ux-preinit\.js[^>]*\sdefer\b/i.test(html)) {
    fail(`${relative} blocks parsing on the enhancement runtime`);
  }
  if (/\bux-preinit\.js\?v=/.test(html)) {
    for (const style of ['geo-interactions.css', 'editorial-layout.css']) {
      if (html.split('/'+style).length !== 2) fail(`${relative} must declare ${style} exactly once`);
    }
  }

  if (/^records\/(?:lab-l|elsewhere-e)\d+\.html$/.test(relative)) {
    if (/id="recordTitle">Record<|id="recordExcerpt"><\/p>/.test(html)) fail(`${relative} still has a placeholder heading`);
    const collection = relative.startsWith('records/lab-') ? 'lab' : 'elsewhere';
    if (!html.includes(`href="${collection}.html" id="recordBack"`)) fail(`${relative} has the wrong initial collection link`);
  }
  const preinitRefs = [...html.matchAll(/src=(['"])([^'"]*\/)?ux-preinit\.js(?:\?v=([^'"]+))?\1/gi)];
  for (const match of preinitRefs) {
    if (match[3] !== preinitVersion) {
      fail(`${relative} references stale ux-preinit cache key ${match[3] || '(none)'}`);
    }
  }
  checked += 1;
}

await fs.access(path.join(dist, 'assets/brand/geogeek-symbol-white.png'));
if (!(await fs.readFile(path.join(dist, 'design-tokens.css'),'utf8')).includes('/assets/brand/geogeek-symbol-white.png')) {
  fail('Shared brand image is missing from the design tokens');
}
if (checked < 10) fail(`expected broad HTML coverage, checked only ${checked} documents`);

const home = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
if (/location\.replace\(['"]\/index\.html/.test(home)) {
  fail('built home still performs duplicate / -> /index.html navigation');
}
if (!/rel="canonical" href="https:\/\/geogeeklab\.github\.io\/index\.html"/.test(home)) {
  fail('home canonical link was lost while removing the client redirect');
}
if (!home.includes(`/ux-preinit.js?v=${preinitVersion}`)) {
  fail('home does not use the refreshed ux-preinit cache key');
}

const origin = await fs.readFile(path.join(dist, 'origin', 'index.html'), 'utf8');
if (!/dataset\.geogeekBootSurface\s*=\s*['"]dark['"]/.test(origin)) {
  fail('Origin does not initialize the dark readiness surface');
}
if (/beginLeave|preventDefault|location\.assign|pagehide/.test(runtime)) {
  fail('readiness runtime must not intercept native navigation or cover history snapshots');
}

console.log(`Visual readiness QA passed for ${checked} site documents.`);
