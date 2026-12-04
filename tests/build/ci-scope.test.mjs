import test from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../../scripts/ci-scope.mjs';
test('isolated modules select a relevant browser suite', () => {
  assert.equal(classify(['next/index.html','next/assets/site.css']).scope,'home');
  assert.equal(classify(['site/water/workbench-v10-2/app/index.html']).scope,'water');
  assert.equal(classify(['site/play/orient/orient.js']).scope,'play');
});
test('shared, unknown, mixed and release changes fail safe to full', () => {
  for (const paths of [[],['site/core/modules.js'],['.github/workflows/quality.yml'],['next/index.html','site/orbital/orbit-worker.js'],['package-lock.json'],['tests/browser/quality.spec.mjs']]) assert.equal(classify(paths).scope,'full');
  assert.equal(classify(['next/index.html'],true).scope,'full');
});
