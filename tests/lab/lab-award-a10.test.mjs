import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');

test('A10 candidate gate remains pinned to the frozen scientific baseline',()=>{
  const gate=read('scripts/verify-award-release-candidate.mjs');
  assert.match(gate,/20261013a12/);
  assert.match(gate,/9718171862959c9232e1dd7b4f69d31c36b0bc75/);
  assert.match(gate,/10\.2\.0-quiet2/);
  assert.match(gate,/award-a3/);
  assert.match(gate,/award-a5/);
  assert.match(gate,/award-a4/);
});

test('A10 requires six real-control captures and Water Lighthouse evidence',()=>{
  const gate=read('scripts/verify-award-release-candidate.mjs');
  assert.match(gate,/realControlsOnly/);
  assert.match(gate,/injectedScientificValues/);
  assert.match(gate,/frames\.length/);
  assert.match(gate,/water-lighthouse\.json/);
  assert.match(gate,/submission-review-ready/);
  assert.match(gate,/does not predict or guarantee any award-jury outcome/i);
});

// Inspect job boundaries rather than requiring serial step ordering across independent jobs.
function job(workflow,id){
  const match=workflow.match(new RegExp('^  '+id+':\\n[\\s\\S]*?(?=^  [a-z][a-z0-9_-]*:\\n|$(?![\\s\\S]))','m'));
  assert.ok(match,'missing job '+id);
  return match[0];
}

test('A10 workflow verdict happens after full browser and Lighthouse gates',()=>{
  const workflow=read('.github/workflows/quality-core.yml');
  const regression=job(workflow,'regression');
  const award=job(workflow,'award');
  const gate=job(workflow,'gate');
  assert.match(regression,/shard: \[1, 2, 3, 4\]/);
  assert.match(regression,/npx playwright test --shard=/);
  assert.match(award,/npm run qa:lighthouse/);
  assert.ok(award.indexOf('Lighthouse baseline')<award.indexOf('Upload award evidence for final verdict'));
  assert.doesNotMatch(award,/verify-award-release-candidate/);
  assert.match(gate,/needs: \[plan, build, regression, targeted, a12, orient, award\]/);
  assert.match(gate,/REGRESSION: \$\{\{ needs\.regression\.result \}\}/);
  assert.match(gate,/AWARD: \$\{\{ needs\.award\.result \}\}/);
  assert.match(gate,/full\) test "\$REGRESSION" = success/);
  assert.match(gate,/test "\$AWARD" = success/);
  const required=gate.indexOf('Require all applicable checks');
  const download=gate.indexOf('Download validated award evidence');
  const verdict=gate.indexOf('Verify award release candidate');
  assert.ok(required>=0&&download>required&&verdict>download);
  assert.match(gate,/Verify award release candidate\n\s+if: needs\.plan\.outputs\.scope == 'full'\n\s+run: node scripts\/verify-award-release-candidate\.mjs/);
  assert.match(job(read('.github/workflows/quality.yml'),'checks'),/uses: \.\/\.github\/workflows\/quality-core\.yml/);
  const pages=read('.github/workflows/pages.yml');
  assert.match(job(pages,'build'),/release: true/);
  assert.match(job(pages,'publish'),/needs: build/);
  assert.match(job(pages,'deploy'),/needs: publish/);
});
