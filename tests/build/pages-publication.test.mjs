import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
const read=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
test('Every production Pages workflow uses the shared release assembly and public verifier',()=>{
  const workflows=readdirSync(new URL('../../.github/workflows/',import.meta.url)).filter(f=>/\.ya?ml$/.test(f));
  const publishers=workflows.filter(f=>read('.github/workflows/'+f).includes('actions/deploy-pages@')).sort();
  assert.deepEqual(publishers,['data-supply.yml','pages.yml']);
  const core=read('.github/workflows/quality-core.yml');
  const pages=read('.github/workflows/pages.yml');
  const data=read('.github/workflows/data-supply.yml');
  assert.match(pages,/uses: \.\/\.github\/workflows\/quality-core\.yml/);
  assert.match(pages,/needs: build/);
  assert.match(pages,/name: ci-release/);
  for(const workflow of [core,data]){
    const finalize=workflow.indexOf('run: bash scripts/finalize-pages.sh');
    const upload=workflow.indexOf(workflow===core?'name: ci-release':'actions/upload-pages-artifact@');
    assert.ok(finalize>=0&&upload>finalize);
  }
  for(const workflow of [pages,data]){
    assert.match(workflow,/run: bash scripts\/verify-public-edition\.sh/);
  }
  assert.match(data,/\[ "\$BEFORE" = "\$after" \] && BASE_URL=.*verify-public-edition\.sh --once/);
  assert.match(data,/if: github\.ref == 'refs\/heads\/main'/);
  const script=read('scripts/finalize-pages.sh');
  const commands=['node scripts/overlay-next-home.mjs','node scripts/check-links.mjs','node scripts/verify-next-home.mjs','> dist/release-sha.txt'];
  assert.match(script,/set -euo pipefail/);
  for(let i=0;i<commands.length;i++){
    assert.ok(script.includes(commands[i]));
    if(i)assert.ok(script.indexOf(commands[i])>script.indexOf(commands[i-1]));
  }
});
test('Public smoke rejects a replaced homepage or missing SHA, even on the same source commit',async t=>{
  const sha='a'.repeat(40);
  const newHtml='<html data-geogeek-edition="next-v1"></html>';
  let files={'/':newHtml,'/about-logo.html':newHtml,'/legacy/':'<html><base href="/"></html>','/release-sha.txt':sha+'\n'};
  const server=createServer((req,res)=>{
    const body=files[new URL(req.url,'http://localhost').pathname];
    res.writeHead(body===undefined?404:200);res.end(body??'Not found');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const run=()=>new Promise((resolve,reject)=>{
    const child=spawn('bash',[new URL('../../scripts/verify-public-edition.sh',import.meta.url).pathname,'--once'],{env:{...process.env,GITHUB_SHA:sha,BASE_URL:'http://127.0.0.1:'+server.address().port},stdio:'ignore'});
    child.on('error',reject);child.on('exit',resolve);
  });
  assert.equal(await run(),0);
  files['/']='<html>Old version</html>';
  assert.notEqual(await run(),0);
  files['/']=newHtml;
  delete files['/release-sha.txt'];
  assert.notEqual(await run(),0);
});
