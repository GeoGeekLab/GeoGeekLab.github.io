// Render the Lab collection into the first HTML response. Use the same authored
// archive and Lab preinit data transforms that the browser uses; do not maintain
// a separate hand-edited set of card descriptions.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import sharp from 'sharp';

const OBSERVATORY = ['l04', 'l05', 'l06', 'l10', 'l11', 'l12', 'l13'];
const PLAY = ['l07', 'l08', 'l09', 'l14', 'l15', 'l16'];
const GROUPS = [
  ['observatory', 'OBSERVATORY',
    'Observe changing systems and representations through declared sources, models, projections, time windows, and spatial extents.', OBSERVATORY],
  ['play', 'PLAY / SPATIAL REASONING',
    'Practice location, boundary, adjacency, and path reasoning through direct geographic feedback.', PLAY]
];
const esc = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export async function readSiteModel(dist, enhancements = []) {
  const context = {
    window: {},
    document: { getElementById: () => null, addEventListener: () => {} }
  };
  vm.createContext(context);
  for (const file of ['content.js', ...enhancements]) {
    vm.runInContext(await fs.readFile(path.join(dist, file), 'utf8'), context, {
      filename: file, timeout: 1500
    });
  }
  const model = context.window.GEOGEEK_DATA?.en;
  if (!Array.isArray(model?.lab) || !model?.ui?.lab) {
    throw new Error('Lab first-paint: authored content or Lab preinit is missing.');
  }
  return model;
}

async function labModel(dist) {
  const model = await readSiteModel(dist, ['lab-copy-preinit.js']);
  // lab-page.js applies these existing Flow-specific copy refinements in the
  // browser. Reflect them here to avoid swapping visible first-paint text.
  const flow = model.lab.find(item => item.id === 'l06');
  if (flow) Object.assign(flow, {
    status: 'Instrument',
    title: 'Geographic Flow Laboratory',
    tags: ['Movement', 'Flow', 'Trajectory'],
    description: 'Compare field, OD network, timestamped trajectory, and particle release as distinct geographic movement grammars.',
    coord: 'field / OD / x(t)'
  });
  if (model.ui.lab.conditions) {
    model.ui.lab.conditions.flow = [
      ['INPUT', 'Vector field · OD · timestamped paths'],
      ['GEOMETRY', 'Field · network · trajectory · particles'],
      ['TIME', 'Snapshot · aggregate · sequence'],
      ['LIMIT', 'Representation ≠ phenomenon']
    ];
  }
  return model;
}

function missingPreviewMarkup(title) {
  return '<div class="lab-preview-unavailable" role="img" aria-label="' +
    esc(title) + ' preview unavailable">' +
    '<span class="lab-preview-unavailable-grid" aria-hidden="true"></span>' +
    '<span class="lab-preview-unavailable-label">PREVIEW UNAVAILABLE</span>' +
    '</div>';
}

function renderCard(item, cacheVersion, dist) {
  const kind = String(item.instrument || '');
  if (!kind || !/^[a-z]+$/.test(kind)) {
    throw new Error('Lab first-paint: invalid instrument in ' + item.id);
  }
  const ref = 'lab:' + item.id;
  const detail = 'lab.html?instrument=' + encodeURIComponent(kind) + '#' + item.id;
  const title = item.title || kind;
  const preview = '/assets/lab/previews/' + kind + '.jpg?v=' + cacheVersion;
  const previewDir = path.join(dist, 'assets', 'lab', 'previews');
  const hasJpg = existsSync(path.join(previewDir, kind + '.jpg'));
  // CI/production releases must fail closed; local source-only development may
  // retain the existing explicit fallback while screenshots are not generated.
  if (!hasJpg && process.env.CI === 'true') {
    throw new Error(`Lab first-paint: missing captured ${kind}.jpg; abort release`);
  }
  const candidate = kind === 'orbit' ? 'orbit.webp' : kind + '.card.webp';
  const hasWebp = existsSync(path.join(previewDir, candidate));
  const tags = (item.tags || []).slice(0, 3).join(' · ');
  return [
    '<article class="project-card contour-target is-actionable" data-record-ref="' + esc(ref) +
      '" data-detail-href="' + esc(detail) +
      '" data-local-scale="1 : 2,500" data-local-level="RECORD" id="' + esc(item.id) + '">',
    '<div class="project-visual project-visual-' + esc(kind) +
      (hasJpg ? ' is-real-output" data-real-preview="' : ' is-preview-fallback" data-preview-fallback="') + esc(kind) + '">',
    ...(hasJpg ? [
      ...(hasWebp ? [
        kind === 'orbit' ? '<picture class="lab-orbit-picture">' : '<picture>',
        '<source type="image/webp" srcset="/assets/lab/previews/' + candidate + '?v=' + esc(cacheVersion) + '">'
      ] : []),
      '<img src="' + esc(preview) + '" alt="' + esc(title) + ' — real instrument output" loading="lazy" decoding="async">',
      ...(hasWebp ? ['</picture>'] : [])
    ] : [missingPreviewMarkup(title)]),
    '</div>',
    '<div class="project-copy">',
    '<div class="project-meta"><span>' + esc(item.status) + '</span><span>' + esc(tags) + '</span></div>',
    '<h2>' + esc(title) + '</h2>',
    '<p>' + esc(item.description) + '</p>',
    // Conditions are instrument-specific runtime metadata. The existing Lab
    // enhancement inserts them after all instrument modules align their model.
    '<div class="project-foot"><span class="lab-coord">' + esc(item.coord) + '</span>',
    '<div class="project-actions">',
    '<a class="project-cta project-link" data-record-ref="' + esc(ref) +
      '" data-transition-source href="records/lab-' + esc(item.id) +
      '.html" aria-label="Read ' + esc(title) + ' record"><span>READ RECORD</span><b>↗</b></a>',
    '<button class="lab-enter project-cta" type="button" data-instrument="' + esc(kind) +
      '" aria-label="Open ' + esc(title) + ' workspace"><span>OPEN INSTRUMENT</span><b>↗</b></button>',
    '</div></div></div></article>'
  ].join('');
}

export async function staticLabCollection(html, dist, cacheVersion) {
  const model = await labModel(dist);
  const byId = new Map(model.lab.map(item => [item.id, item]));
  const expected = [...OBSERVATORY, ...PLAY];
  for (const id of expected) {
    if (!byId.has(id)) throw new Error('Lab first-paint: missing instrument ' + id);
  }
  // Keep the original screenshots for fallback and explicit retries. Only
  // publish a card rendition when it saves bytes. Orbit has a native WebP.
  const dir = path.join(dist, 'assets', 'lab', 'previews');
  for (const id of expected) {
    const kind = byId.get(id).instrument;
    if (kind === 'orbit' || !/^[a-z]+$/.test(kind)) continue;
    const jpg = path.join(dir, kind + '.jpg');
    if (!existsSync(jpg)) continue;
    const image = await sharp(jpg).resize({width: 720, withoutEnlargement: true})
      .webp({quality: 82, effort: 5}).toBuffer();
    if (image.length < (await fs.stat(jpg)).size) {
      await fs.writeFile(path.join(dir, kind + '.card.webp'), image);
    }
  }
  const collection = GROUPS.map(([key, label, purpose, ids]) => {
    const cards = ids.map(id => renderCard(byId.get(id), cacheVersion, dist)).join('\n');
    return '<section class="lab-group-block lab-group-' + key +
      '" data-group-key="' + key + '"><div class="lab-group-label"><span>' + label +
      '</span><i></i></div><p class="lab-group-purpose">' + esc(purpose) +
      '</p><div class="project-grid">' + cards + '</div></section>';
  }).join('\n');

  // The complete static grid also serves users without JavaScript.
  const section = /(<section\b(?=[^>]*\bclass=["'][^"']*\blab-list\b[^"']*["'])(?=[^>]*\bid=["']labList["'])[^>]*>)\s*<\/section>/i;
  const existing = section.exec(html);
  if (!existing || html.includes('data-static-lab-collection')) {
    throw new Error('Lab first-paint: expected one empty collection shell.');
  }
  const opening = existing[1].replace(/>$/, ' data-static-lab-collection="v1">');
  const result = html.replace(section, opening + '\n' + collection + '\n</section>');
  if ((result.match(/class="project-card contour-target is-actionable"/g) || []).length !== 13) {
    throw new Error('Lab first-paint: expected exactly 13 instrument cards.');
  }
  return result;
}
