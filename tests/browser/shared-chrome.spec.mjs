import {test, expect} from '@playwright/test';

test('document navigation keeps its targets, readable palette and one current rule', async ({page}) => {
  for (const route of ['field-notes','lab','atlas','elsewhere']) {
    await page.goto('/' + route + '.html', {waitUntil:'domcontentloaded'});
    await expect(page.locator('html')).toHaveAttribute('data-geogeek-boot','ready');
    const bar = page.locator('header.site-nav');
    await expect(bar).toHaveCSS('background-color','rgb(7, 17, 14)');
    const links = bar.locator('.nav-links a');
    expect(await links.evaluateAll(nodes=>nodes.map(a=>a.pathname))).toEqual([
      '/field-notes.html','/lab.html','/atlas.html','/elsewhere.html'
    ]);
    const current = bar.locator('a[aria-current="page"]');
    expect(await current.evaluate(a=>a.pathname)).toBe('/' + route + '.html');
    await expect(current).toHaveCSS('color','rgb(242, 238, 229)');
    await expect(current).toHaveCSS('background-image','none');
    expect(await current.evaluate(a=>getComputedStyle(a,'::after').backgroundColor)).toBe('rgb(200, 123, 86)');
    await expect(bar.locator('.brand-mark')).toHaveCSS('background-image', /geogeek-symbol-white\.png/);
  }
});

test('narrow header fits the brand and all four labels', async ({page})=>{
  await page.setViewportSize({width:320,height:740});
  await page.goto('/field-notes.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('html')).toHaveAttribute('data-geogeek-boot','ready');
  await page.evaluate(()=>document.fonts.ready);
  const geometry=await page.locator('header.site-nav').evaluate(header=>{
    const brand=header.querySelector('.brand').getBoundingClientRect();
    const nav=header.querySelector('.nav-links');
    return {overlap:brand.right>nav.getBoundingClientRect().left,overflow:nav.scrollWidth-nav.clientWidth};
  });
  expect(geometry.overlap).toBe(false);
  expect(geometry.overflow).toBeLessThanOrEqual(1);
});
