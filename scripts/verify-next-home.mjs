// Verify the final artifact, not the pre-overlay legacy build.
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = path.resolve('dist');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const server = createServer(async (req,res) => {
  try {
    let file = path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if (file!==root && !file.startsWith(root+path.sep)) throw new Error('outside root');
    if ((await fs.stat(file)).isDirectory()) file=path.join(file,'index.html');
    const content=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
    res.end(content);
  } catch { res.writeHead(404); res.end('Not found'); }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser=await chromium.launch({headless:true});
  for (const width of [1440,390]) {
    for (const route of ['/','/about-logo.html']) {
      const page=await browser.newPage({viewport:{width,height:900}});
      const errors=[],requests=[],bad=[];
      page.on('pageerror',e=>errors.push(String(e)));
      page.on('request',r=>requests.push(r.url()));
      page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))bad.push(r.url());});
      await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
      await page.goto(base+route);
      assert.equal(await page.locator('html').getAttribute('data-geogeek-edition'),'next-v1');
      assert.equal(await page.locator('.desktop-gate').isVisible(),width<768);
      assert.equal(await page.locator('main').isVisible(),width>=768);
      if(width<768) {
        assert(await page.locator('.desktop-gate a[href="/legacy/"]').isVisible());
        assert(!requests.some(u=>/\/(?:site|commons|about-chrome)\.js$/.test(u)));
      } else if(route==='/') {
        await page.waitForFunction(()=>document.querySelectorAll('#v12-city-select option').length>=30);
      } else {
        await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/about-chrome.js')));
      }
      assert.equal(errors.length,0,errors.join('\n'));
      assert.equal(bad.length,0,bad.join('\n'));
      await page.close();
    }
  }
  const response=await fetch(base+'/legacy/');
  assert(response.ok);
  const html=await response.text();
  assert(html.includes('<base href="/">'));
  assert(!html.includes('data-geogeek-edition="next-v1"'));
  for(const route of ['/lab.html','/field-notes.html','/atlas.html','/elsewhere.html','/origin/']) assert((await fetch(base+route)).ok,route);
  console.log('New homepage desktop/mobile and legacy route checks passed.');
} finally { await browser?.close(); server.close(); }
