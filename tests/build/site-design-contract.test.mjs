import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePageDesign } from '../../scripts/site-design-contract.mjs';
import { LAB_DOCUMENT_RELEASE, SITE_ASSET_RELEASE } from '../../scripts/site-release-contract.mjs';

test('navigation normalizes real local destinations and preserves external and data attributes', () => {
  const html = `<head></head><nav id = 'primaryNav'><a data-href="atlas.html" href = '/lab.html?release=old' aria-current="page">Old Lab</a><a href="https://other.example/lab.html">External</a></nav>`;
  const result = normalizePageDesign(html);
  assert.ok(result.includes(`data-href="atlas.html" href = '/lab.html?release=${LAB_DOCUMENT_RELEASE}' aria-current="page">Lab`));
  assert.match(result, /href="https:\/\/other\.example\/lab\.html">External/);
});

test('versioning respects base and refreshes existing design tokens without activating lazy scripts', () => {
  const html = `<head><base href="../../"><link rel="stylesheet" href="/design-tokens.css"><script data-idle-src="core/modules.js?v=old"></script></head>`;
  const result = normalizePageDesign(html, 'field-notes/example/index.html');
  assert.equal((result.match(/design-tokens\.css/g) || []).length, 1);
  assert.ok(result.includes(`data-idle-src="/core/modules.js?v=${SITE_ASSET_RELEASE}"`));
  assert.doesNotMatch(result, /<script\s+src=/);
  assert.ok(result.includes(`design-tokens.css?v=${SITE_ASSET_RELEASE}`));
});

test('home links resolve against the public base without changing product routes or fragments', () => {
  const record = '<head><base href="../"></head><a class="brand" href="index.html">Home</a>';
  assert.match(normalizePageDesign(record, 'records/lab-l13.html'), /class="brand" href="\/"/);
  for (const href of ['index.html','/index.html#home','https://other.example/index.html','/origin/index.html']) {
    const link = `<a href="${href}">Keep</a>`;
    assert.ok(normalizePageDesign(link, 'product/index.html').includes(link));
  }
});

test('primary navigation follows the homepage order on generated records', () => {
  const html = `<head><base href="../"></head><body data-page-key="record" data-record-ref="notes:example">
    <nav id="primaryNav">
      <a href="field-notes.html">Notes</a><a href="lab.html">Lab</a>
      <a href="atlas.html">Atlas</a><a href="elsewhere.html">Elsewhere</a>
    </nav><nav><a href="field-notes.html">Notes</a><a href="lab.html">Lab</a></nav></body>`;
  const result = normalizePageDesign(html, 'records/notes-example.html');
  const primary = result.match(/<nav id="primaryNav">([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...primary.matchAll(/>([^<]+)<\/a>/g)].map(match => match[1]),
    ['Lab', 'Field Notes', 'Atlas', 'Elsewhere']);
  assert.match(primary, /aria-current="page">Field Notes/);
  assert.ok(result.includes('<nav><a href="field-notes.html">Notes</a><a href="lab.html">Lab</a></nav>'));
});
