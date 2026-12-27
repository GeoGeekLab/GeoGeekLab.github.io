import {test,expect} from '@playwright/test';

test('Light aligns its source and interface across aspect ratios and separates reflected sky from underwater light',async({page},info)=>{
  test.skip(info.project.name!=='desktop-chromium','Desktop optical scene');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/lab.html?instrument=light',{waitUntil:'domcontentloaded'});
  const world=page.locator('.light-world');
  await expect(world).toBeVisible({timeout:20000});
  for(const [width,height] of [[1366,768],[1920,1080],[1120,900]]) {
    await page.setViewportSize({width,height});
    await expect.poll(()=>world.evaluate(root=>{
      const ray=root.querySelector('.light-ray-direct');
      const source=root.querySelector('.light-sun').getBoundingClientRect();
      const start=ray.getPointAtLength(0).matrixTransform(ray.getScreenCTM());
      const end=ray.getPointAtLength(ray.getTotalLength()).matrixTransform(ray.getScreenCTM());
      const surface=root.querySelector('.light-ocean').getBoundingClientRect();
      return Math.max(Math.abs(start.x-source.x-source.width/2),Math.abs(start.y-source.y-source.height/2),
        Math.abs(end.y-surface.top));
    })).toBeLessThan(1);
  }
  await expect(world.locator('.light-trace')).toBeHidden();
  await expect(world.locator('.light-cirrus')).toBeVisible();
  await expect(world.locator('.light-water-signal')).toBeVisible();
  const act=id=>page.locator('[data-light-action="'+id+'"]').click();
  for (const [i,choice] of ['black','collapse','remains'].entries()) {
    await act('choice-'+choice);
    await act('commit');
    await act('perturb');
    const reflection=world.locator('.light-surface-reflection');
    const volume=world.locator('.light-water-signal');
    if(i===0) {
      await expect(world.locator('.light-cirrus')).toBeHidden();
      await expect(world.locator('.light-sun')).toBeVisible();
    }
    if(i===1) {
      await expect(reflection).not.toHaveCSS('opacity','0');
      await expect(volume).toHaveCSS('opacity','0');
    } else {
      await expect(reflection).toHaveCSS('opacity','0');
      await expect(volume).not.toHaveCSS('opacity','0');
    }
    await act('next');
  }
});
