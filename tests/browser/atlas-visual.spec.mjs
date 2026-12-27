import { test, expect } from '@playwright/test';

test('Field Notes declares the landing page marks for both browser themes', async ({page}) => {
  await page.goto('/field-notes.html', {waitUntil:'domcontentloaded'});
  for (const theme of ['light','dark']) {
    await page.emulateMedia({colorScheme:theme});
    const icon = await page.evaluate(async () => {
      const link = [...document.querySelectorAll('link[rel="icon"]')].filter(l => !l.media || matchMedia(l.media).matches).at(-1);
      const image = new Image();
      image.src = link.href;
      await image.decode();
      return [new URL(link.href).pathname, image.naturalWidth];
    });
    expect(icon).toEqual(['/assets/brand/favicon-' + (theme === 'dark' ? 'light' : 'dark') + '.png', 64]);
  }
});

test('Atlas links meet the visible symbols after target spacing, resize and view changes', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/atlas.html', {waitUntil:'domcontentloaded'});
  const stage = page.locator('#atlasStage');
  await expect(stage.locator('.atlas-edge').first()).toBeAttached();
  const measure = () => stage.evaluate(root => {
    const links = [...root.querySelectorAll('.atlas-edge')];
    const svg = root.querySelector('svg.atlas-links').getBoundingClientRect();
    const centers = new Map([...root.querySelectorAll('.atlas-node')].map(button => {
      const rect = button.querySelector('.round3-node-glyph').getBoundingClientRect();
      return [button.dataset.recordRef, [rect.left + rect.width / 2 - svg.left, rect.top + rect.height / 2 - svg.top]];
    }));
    const errors = links.flatMap(link => [link.dataset.a,link.dataset.b].map((ref,end) => {
      const [x,y] = centers.get(ref);
      const point = link.getPointAtLength(end ? link.getTotalLength() : 0);
      return Math.hypot(x - point.x, y - point.y);
    }));
    return errors.length ? Math.max(...errors) : Infinity;
  });
  await expect.poll(measure).toBeLessThan(1);
  await page.setViewportSize({width:360,height:810});
  await expect.poll(measure).toBeLessThan(1);
  await stage.locator('.atlas-node').first().click();
  await expect(page.locator('#atlasTip')).toHaveAttribute('data-pinned','true');
  await expect(stage.locator('.atlas-edge.is-related').first()).toBeAttached();
  await page.locator('#atlasInspectorClose').click();
  await expect(stage.locator('.atlas-edge.is-related')).toHaveCount(0);
  for (const view of ['time','type','topic','trace','geographic','field']) {
    await page.locator('[data-projection="'+view+'"]').click();
    await expect(stage).toHaveAttribute('data-mode',view);
    if (view === 'geographic') await expect(stage.locator('.atlas-edge')).toHaveCount(0);
    else await expect.poll(measure).toBeLessThan(1);
  }
});
