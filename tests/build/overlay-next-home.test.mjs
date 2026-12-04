import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

async function fixture(t) {
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'geogeek-overlay-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  for(const dir of ['scripts','dist/assets','next/assets']) await fs.mkdir(path.join(root,dir),{recursive:true});
  const script=path.join(root,'scripts/overlay-next-home.mjs');
  await fs.copyFile(fileURLToPath(new URL('../../scripts/overlay-next-home.mjs',import.meta.url)),script);
  const old='<html><head></head><body><a href="index.html">Home</a><footer></footer></body></html>';
  for(const name of ['index.html','lab.html','field-notes.html','atlas.html','elsewhere.html']) await fs.writeFile(path.join(root,'dist',name),old);
  const next='<html><head></head><body><div class="desktop-gate"><a href="/legacy/">Legacy</a></div><img src="assets/logo.png"></body></html>';
  for(const name of ['index.html','about-logo.html']) await fs.writeFile(path.join(root,'next',name),next);
  await fs.writeFile(path.join(root,'next/assets/logo.png'),'fixture');
  await fs.writeFile(path.join(root,'next/THIRD-PARTY-NOTICES.md'),'license');
  return {root,old,run:()=>spawnSync(process.execPath,[script],{encoding:'utf8'})};
}
test('fresh overlay creates the namespace and preserves legacy home',async t=>{
  const {root,run}=await fixture(t);
  const result=run();
  assert.equal(result.status,0,result.stderr);
  const read=name=>fs.readFile(path.join(root,'dist',name),'utf8');
  assert.match(await read('index.html'),/data-geogeek-edition="next-v1"/);
  assert.match(await read('index.html'),/\/assets\/geogeek-v1\/logo.png/);
  assert.match(await read('legacy/index.html'),/<base href="\/">/);
  assert.match(await read('lab.html'),/href="\/legacy\/"/);
  assert.equal(await read('assets/geogeek-v1/logo.png'),'fixture');
  assert.equal(await read('assets/geogeek-v1/THIRD-PARTY-NOTICES.md'),'license');
  assert.notEqual(run().status,0,'repeat assembly must fail');
});
test('existing namespace is never overwritten',async t=>{
  const {root,old,run}=await fixture(t);
  const target=path.join(root,'dist/assets/geogeek-v1');
  await fs.mkdir(target);
  await fs.writeFile(path.join(target,'logo.png'),'existing');
  assert.notEqual(run().status,0);
  assert.equal(await fs.readFile(path.join(target,'logo.png'),'utf8'),'existing');
  assert.equal(await fs.readFile(path.join(root,'dist/index.html'),'utf8'),old);
  await assert.rejects(fs.access(path.join(root,'dist/legacy')));
});
