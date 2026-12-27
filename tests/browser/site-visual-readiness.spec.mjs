import { test, expect } from '@playwright/test';

const principalRoutes = [
  '/index.html',
  '/field-notes.html',
  '/lab.html',
  '/atlas.html',
  '/elsewhere.html',
  '/origin/',
  '/stories/geospatial-ai-limits/'
];

async function expectReady(page) {
  await expect(page.locator('html')).toHaveAttribute('data-geogeek-boot', 'ready');
  await expect(page.locator('#geogeek-boot-cover')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__GEOGEEK_VISUAL_READY__)).toBe(true);
  const hasPreinit = await page.locator('script[src*="ux-preinit.js"]').count();
  if (hasPreinit) {
    await expect.poll(() => page.evaluate(() => window.__GEOGEEK_PREINIT_READY__)).toBe(true);
  }
}

test.describe('site-wide visual readiness', () => {
  test('all principal document entries signal readiness without a cover', async ({ page }) => {
    for (const route of principalRoutes) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expectReady(page);
      await expect(page.locator('script[data-geogeek-visual-readiness="true"]')).toHaveCount(1);
    }
  });

  test('first paint exposes native navigation and stable layout before scripts arrive', async ({ page }) => {
    let waiting;
    await page.route(/\/(app|ux-refinements|atlas-v2)\.js/, async request => {
      await waiting;
      await request.continue();
    });
    for (const route of ['/lab.html','/atlas.html','/elsewhere.html','/field-notes.html','/records/lab-l13.html']) {
      let release;
      waiting = new Promise(resolve => { release = resolve; });
      const geometry = () => page.evaluate(async () => {
        // fonts.ready can wait for document load, which the test itself holds.
        await Promise.all(['h1','.brand','.page-intro','.record-back'].map(selector => {
          const node = document.querySelector(selector);
          if (!node) return;
          const style = getComputedStyle(node);
          return document.fonts.load(`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`);
        }));
        return ['.site-nav','.brand','main h1','.atlas-controls'].map(selector => {
          const rect = document.querySelector(selector)?.getBoundingClientRect();
          return rect && Math.round(rect.top);
        });
      });
      let initial;
      try {
        await page.goto(route, { waitUntil: 'commit' });
        await expect(page.locator('main h1')).toBeVisible();
        await expect(page.locator('.site-nav .brand')).toHaveAttribute('href', '/');
        await expect(page.locator('.atlas-static-fallback')).toBeHidden();
        await expect(page.locator('#geogeek-boot-cover')).toHaveCount(0);
        if (route.includes('/records/')) {
          await expect(page.locator('#recordTitle')).toHaveText('Water as Spectrum');
          await expect(page.locator('#recordExcerpt')).not.toBeEmpty();
          await expect(page.locator('#recordBack')).toHaveAttribute('href','lab.html');
        }
        initial = await geometry();
      } finally {
        release();
      }
      await page.waitForLoadState('domcontentloaded');
      await expectReady(page);
      expect(await geometry(), route).toEqual(initial);
      expect(await page.locator('link[href*="geo-interactions.css"]').count()).toBe(1);
    }
  });

  test('Atlas still offers collection links when the graph script fails', async ({ page }) => {
    await page.route('**/atlas/atlas-v2.js*', route => route.abort());
    await page.goto('/atlas.html');
    await expect(page.locator('.atlas-static-fallback')).toBeVisible();
    await expect(page.locator('.atlas-static-fallback a')).toHaveCount(3);
  });

  test('root path uses the index artifact without a client-side redirect navigation', async ({ page }) => {
    const navigations = [];
    page.on('framenavigated', frame => {
      if (frame === page.mainFrame()) navigations.push(new URL(frame.url()).pathname);
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expectReady(page);
    expect(new URL(page.url()).pathname).toBe('/');
    expect(navigations.filter(path => path === '/' || path === '/index.html')).toEqual(['/']);
  });

  test('history snapshots keep the current page readable', async ({ page }) => {
    await page.goto('/field-notes.html');
    await expectReady(page);
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
    await expect(page.locator('main h1')).toBeVisible();
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await expect(page.locator('html')).toHaveAttribute('data-geogeek-boot-restored','true');
    await expectReady(page);
  });

  test('same-origin entry navigation completes with native browser links', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await expectReady(page);
    await page.locator('a[href="field-notes.html"]').first().click();
    await page.waitForURL('**/field-notes.html');
    await expectReady(page);
  });

  test('main entry routes remain readable on Back and Forward', async ({ page }) => {
    const entries = [
      ['Field Notes', '/field-notes.html'],
      ['Lab', '/lab.html'],
      ['Atlas', '/atlas.html'],
      ['Elsewhere', '/elsewhere.html']
    ];

    for (const [label, route] of entries) {
      await page.goto('/index.html');
      await expectReady(page);
      await page.getByRole('link', { name: label, exact: true }).first().click();
      await page.waitForURL(url => new URL(url).pathname === route);
      await expectReady(page);

      await page.goBack({ waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/\/index\.html(?:[?#].*)?$/);
      await expectReady(page);
      await page.goForward({ waitUntil: 'domcontentloaded' });
      expect(new URL(page.url()).pathname).toEqual(route);
      await expectReady(page);
    }
  });

  test('explicit return-to-home links complete at the public root', async ({ page }) => {
    for (const route of ['/field-notes.html', '/lab.html', '/atlas.html', '/elsewhere.html']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expectReady(page);
      await page.getByRole('link', { name: 'GeoGeek home', exact: true }).click();
      await page.waitForURL(url => url.pathname === '/');
      await expectReady(page);
    }
  });

  test('record pages inherit the same markers automatically', async ({ page }) => {
    await page.goto('/records/lab-l01.html', { waitUntil: 'domcontentloaded' });
    await expectReady(page);
  });
});

test('Water composes its compact shell before showing controls', async ({ page }) => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/water-quiet.js*', async route => {
    await held;
    await route.continue();
  });
  try {
    await page.goto('/water/workbench-v10-2/app/index.html?embed=1', { waitUntil: 'commit' });
    await expect(page.locator('#shell')).toBeAttached();
    await expect(page.locator('#shell')).toBeHidden();
    await expect(page.locator('#geogeek-boot-cover')).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.locator('.water-scope-strip')).toBeVisible();
  await expect(page.locator('#spaceTitle')).toBeVisible();
});

test('direct Lab links recover the collection when the workspace loader fails', async ({ page }) => {
  await page.route('**/core/modules.js*', route => route.abort());
  await page.goto('/lab.html?instrument=flow', {waitUntil:'domcontentloaded'});
  await expect(page.locator('#labList')).toBeVisible({timeout:6000});
  await expect(page.locator('header.site-nav .brand')).toHaveAttribute('href','/');
});
