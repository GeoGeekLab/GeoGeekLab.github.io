import {test, expect} from '@playwright/test';

async function openWater(page) {
  await page.goto('/lab.html?instrument=water#l13',{waitUntil:'domcontentloaded'});
  const app = page.frameLocator('iframe.water-v102-frame');
  await expect(app.locator('#probeRange')).toBeVisible({timeout:30000});
  return app;
}

test('A single live wavelength ruler precedes the first visible spectrum',async({page})=>{
  const app = await openWater(page);
  const range = app.locator('#probeRange');
  const graph = app.locator('.p6-optics-plots svg.graph').first();
  await expect(app.locator('.award-spectrum-ruler')).toHaveCount(1);
  await expect(graph).toBeVisible();
  const ruler = await range.boundingBox();
  const plot = await graph.boundingBox();
  expect(ruler.y).toBeLessThan(plot.y);
  expect(plot.y).toBeLessThan(page.viewportSize().height * 0.76);
  await range.press('End');
  await expect(app.locator('#probeValue')).toHaveText('700 nm');
  await range.press('ArrowLeft');
  await expect(range).toHaveAttribute('aria-valuetext','699 nanometers');
  await expect(app.locator('.chart-footer').first()).toContainText('699 nm');
  await app.locator('[data-attention-mode="detail"]').click();
  await expect(range).toHaveValue('699');
  await expect(app.locator('.p6-optics-intro h3')).toBeVisible();
});

test('Mobile parameter shortcut works even after hiding the panel',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const app = await openWater(page);
  await app.locator('#panelBtn').click();
  await expect(app.locator('#sideRail')).toBeHidden();
  await app.locator('#jumpToSetup').click();
  await expect(app.locator('#backToResults')).toBeInViewport();
  await expect(app.locator('#backToResults')).toBeFocused();
  await app.locator('#backToResults').click();
  await expect(app.locator('#jumpToSetup')).toBeInViewport();
  await expect(app.locator('#jumpToSetup')).toBeFocused();
});

test('RT labels settle between changes without writing to the DOM every frame',async({page})=>{
  const app = await openWater(page);
  await app.locator('#tab-rt').click();
  await app.locator('[data-attention-mode="detail"]').click();
  const label = app.locator('[data-award-rt-wavelength]');
  await expect(label).toBeVisible();
  await app.locator('[data-rt-wl="550"]').click();
  await expect(label).toContainText('550 nm');
  const writes = await label.evaluate(async el=>{
    let count = 0;
    const observer = new MutationObserver(records=>{count+=records.length});
    observer.observe(el,{childList:true,subtree:true,characterData:true});
    for(let i=0;i<5;i++) await new Promise(requestAnimationFrame);
    observer.disconnect();
    return count;
  });
  expect(writes).toBe(0);
});
