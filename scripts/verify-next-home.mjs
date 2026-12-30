// Verify the final artifact, not the pre-overlay legacy build.
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = path.resolve('dist');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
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
async function assertTransparent(action) {
  const paint = await action.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.backgroundColor, style.backgroundImage, style.boxShadow];
  });
  assert.deepEqual(paint, ['rgba(0, 0, 0, 0)', 'none', 'none'], String(action));
}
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
      assert.equal(await page.locator('html').getAttribute('data-gg-colour'), 'observatory');
      if (route === '/' && width >= 768) {
        const labColors = await page.locator('.hero-actions .action-primary').evaluate(link =>
          [link, link.querySelector('.arrow')].map(el => getComputedStyle(el).color));
        assert.deepEqual(labColors, ['rgb(255, 255, 255)', 'rgb(255, 255, 255)'], 'Explore the Lab text and arrow');
        for (const selector of ['.action-primary', '.action-secondary']) {
          const action = page.locator('.hero-actions ' + selector);
          await assertTransparent(action);
          await action.focus();
          await assertTransparent(action);
          await action.hover();
          await assertTransparent(action);
          await page.mouse.down();
          await assertTransparent(action);
          await page.mouse.move(0, 0);
          await page.mouse.up();
        }
      }
      assert.equal(await page.locator('.desktop-gate').isVisible(),width<768);
      assert.equal(await page.locator('main').isVisible(),width>=768);
      assert(!requests.some(u=>!u.startsWith(base)), 'Unexpected third-party request on ' + route);
      if (route === '/') {
        assert(!requests.some(url => /\.css(?:\?|$)/.test(url)), 'Unexpected blocking homepage stylesheet');
        if (width >= 768) {
          await page.evaluate(() => document.fonts.ready);
          assert(requests.some(url => url.includes('/assets/fonts/instrument-sans-latin-wght-normal.woff2')));
        } else assert(!requests.some(url => url.includes('.woff2')), 'Fonts must stay off the mobile gate');
      }
      const mapRequest = url => /\/(commons-map\.svg|commons\.js|geographiclib-geodesic\.min\.js)(?:\?|$)/.test(url);
      assert(!requests.some(mapRequest), 'Commons must stay off the first screen');
      if(width<768) {
        assert(!requests.some(u=>/earth-hero|transparent\.png/.test(u)));
        assert(await page.locator('.desktop-gate a[href="/legacy/"]').isVisible());
        assert(!requests.some(u=>/\/(?:site|commons|about-chrome)\.js(?:\?|$)/.test(u)));
      } else if(route==='/') {
        await page.waitForFunction(()=>document.documentElement.dataset.geogeekMotion);
        assert(!requests.some(mapRequest), 'Desktop bootstrap eagerly fetched the map');
        await page.locator('#fieldDepthControl').press('End');
        await page.waitForFunction(()=>document.querySelectorAll('#v12-city-select option').length>=30);
        assert.equal(await page.locator('.v18-country-hit').count(),177);
        assert.equal(await page.locator('#v18-country-select option').count(),178);
        assert(await page.evaluate(()=>Boolean(window.geodesic?.Geodesic?.WGS84)));
        await page.selectOption('#v18-country-select', 'China');
        assert.equal(await page.locator('.v18-country-hit.is-selected').getAttribute('data-country'), 'China');
        await page.click('#v18-country-clear');
        await page.click('#v12-manual-toggle');
        for (const selector of ['#v12-locate', '#v12-manual-toggle', '#v12-manual-panel button']) {
          await assertTransparent(page.locator(selector));
        }
        await page.fill('#v12-lat','30.5928');
        await page.fill('#v12-lon','114.3055');
        await page.click('#v12-manual-panel button');
        assert.match(await page.textContent('#v12-result'), /same point/);
        assert.equal(requests.filter(u=>u.endsWith('/commons-map.svg')).length,1);
      } else {
        await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/about-chrome.js')));
      }
      assert.equal(errors.length,0,errors.join('\n'));
      assert.equal(bad.length,0,bad.join('\n'));
      await page.close();
    }
  }
  // A failed lazy request must be recoverable without reloading the page.
  const retryPage = await browser.newPage({viewport:{width:1440, height:900}});
  await retryPage.route('**/commons-map.svg', route => route.abort(), {times:1});
  await retryPage.goto(base+'/#commons');
  await retryPage.click('#map-retry');
  await retryPage.waitForFunction(()=>document.querySelectorAll('.v18-country-hit').length===177);
  assert(await retryPage.locator('#v12-locate').isEnabled());
  await retryPage.close();
  const response=await fetch(base+'/legacy/');
  assert(response.ok);
  const html=await response.text();
  assert(html.includes('<base href="/">'));
  assert(!html.includes('data-geogeek-edition="next-v1"'));
  // Exercise the actual published links after the overlay has rewritten the archive.
  const nav = await browser.newPage({viewport:{width:1440,height:900}});
  await nav.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
  for (const route of ['/lab.html','/field-notes.html','/atlas.html','/elsewhere.html',
    '/records/lab-l13.html','/about-logo.html','/legacy/','/origin/']) {
    assert((await nav.goto(base+route, {waitUntil:'domcontentloaded'})).ok(),route);
    const palette = { '/legacy/': null, '/origin/': 'origin', '/about-logo.html': 'observatory' };
    const expected = route in palette ? palette[route] : 'paper';
    assert.equal(await nav.locator('html').getAttribute('data-gg-colour'), expected, route);
    if (expected === 'paper') {
      await nav.waitForFunction(() => getComputedStyle(document.documentElement).backgroundColor === 'rgb(247, 247, 242)', null, {timeout:5000});
    }
    for (const action of await nav.locator('.lab-list .project-cta, .record-actions .record-action, .atlas-open-record').all()) {
      await assertTransparent(action);
    }
    const link = nav.locator('a.brand');
    assert.equal(await link.getAttribute('href'), '/', route);
    assert.equal(await nav.locator('#geogeek-boot-cover').count(), 0, route);
    await link.click({timeout:5000});
    assert.equal(nav.url(), base+'/', route);
    assert.equal(await nav.locator('html').getAttribute('data-geogeek-edition'), 'next-v1', route);
  }
  await nav.close();
  // Exercise the released dialog for each direct Lab route. The close control
  // must be visible and operable even while scientific resources are loading.
  const instruments = ['orbit','earth','flow','pulse','figure','world','water',
    'locate','zone','path','project','light','swath'];
  for (const kind of instruments) {
    const lab = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    await lab.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
    await lab.goto(base + '/lab.html?instrument=' + kind, {waitUntil:'domcontentloaded'});
    const exit = lab.locator('#instrumentDialog[open][data-instrument-kind="' + kind + '"] #instrumentClose');
    await exit.waitFor({state:'visible',timeout:15000});
    await exit.focus();
    const chrome = await exit.evaluate(el => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const head = el.closest('.instrument-head');
      const header = getComputedStyle(head);
      const crumb = head.querySelector('.instrument-breadcrumb span');
      const row = parseFloat(getComputedStyle(head.parentElement).gridTemplateRows);
      const offset = box.top + box.height / 2 - head.getBoundingClientRect().top;
      return {
        header: header.backgroundColor,
        crumb: getComputedStyle(crumb).color,
        aligned: !head.closest('[data-play-workspace="true"]') || Math.abs(offset - row / 2) < 3,
        target: box.width >= 44 && box.height >= 44 && box.top >= 0 && box.right <= innerWidth,
        rings: style.borderRadius === '50%' && style.borderTopStyle === 'solid' &&
          style.outlineStyle === 'solid' && parseFloat(style.outlineOffset) >= 2,
        clear: style.backgroundColor === 'rgba(0, 0, 0, 0)'
      };
    });
    console.log('Instrument frame', kind, JSON.stringify(chrome));
    assert.deepEqual(chrome, {header:'rgb(17, 39, 54)',crumb:'rgb(169, 189, 199)',
      aligned:true,target:true,rings:true,clear:true}, kind);
    await lab.close();
  }
  console.log('New homepage desktop/mobile and legacy route checks passed.');
} finally { await browser?.close(); server.close(); }
