import {test,expect} from '@playwright/test';

const url = '/lab.html?instrument=locate&orientSeed=nav7#l07';
const trace = page => page.evaluate(() => window.GeoPlay.trace.forPlay('orient'));
const start = async page => {
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const shell = page.locator('.play-shell[data-play-kind="orient"]');
  await expect(shell.locator('.orient-primer-map')).toBeVisible({timeout:20000});
  return shell;
};

test('ORIENT beacon capture is optional, replayable and does not write observations',async({page})=>{
  const shell = await start(page);
  await expect(shell).toHaveCSS('background-color','rgb(0, 0, 0)');
  for (let i=0; i<3; i++) {
    const target = await shell.locator('.or-beacon').boundingBox();
    await page.mouse.click(target.x+target.width/2,target.y+target.height/2);
  }
  await expect(shell.locator('.or-goal')).toHaveText('3 / 3 captured');
  await shell.getByRole('button',{name:'START FIELD →'}).click();
  const pair = await shell.locator('.play-pair strong').allTextContents();
  await shell.getByRole('button',{name:'BEACON PRACTICE'}).click();
  await expect(shell.locator('.or-beacon')).toBeVisible();
  await shell.getByRole('button',{name:'SKIP PRIMER'}).click();
  await expect(shell.locator('.play-pair strong')).toHaveText(pair);
  expect(await trace(page)).toEqual([]);
});

test('ORIENT memory retry hides the answer and preserves one committed record',async({page})=>{
  const shell=await start(page);
  const button=name=>shell.getByRole('button',{name,exact:true});
  await button('SKIP PRIMER').click();
  const map=shell.locator('.orient-map');
  await map.focus();
  await page.keyboard.press('ArrowRight');
  await expect(shell.locator('.or-values strong')).toHaveText(['092°','5,000']);
  await page.keyboard.press('r');
  await expect(shell.locator('.or-values strong')).toHaveText(['—','—']);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('2');
  await page.keyboard.press('Enter');
  const first=await trace(page);
  expect(first).toHaveLength(1);
  const target=await shell.locator('.orient-target').boundingBox();
  const result=await shell.locator('.or-result>strong').textContent();
  await button('RETRY FROM MEMORY').click();
  await expect(shell.locator('.orient-target,.orient-truth,.orient-feedback-layer')).toHaveCount(0);
  await expect(shell.locator('.play-readout')).toBeHidden();
  await expect(button('CHECK RETRY')).toBeDisabled();
  await page.mouse.click(target.x+target.width/2,target.y+target.height/2);
  await button('CHECK RETRY').click();
  await expect(shell.locator('.or-retry p')).toContainText('closer');
  await button('RETRY AGAIN').click();
  await map.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(shell.locator('.or-retry>strong')).toHaveText(result);
  await button('BACK TO RESULT').click();
  await expect(shell.locator('.or-result>strong')).toHaveText(result);
  expect(await trace(page)).toEqual(first);
  await button('NEXT RELATION →').click();
  await expect(shell.locator('.play-field-note')).toContainText('RELATION 2 / 5');
  await expect(shell.locator('.or-live')).toHaveCount(1);
});

test('ORIENT blind trials only restore coasts after commit and hide them during practice',async({page})=>{
  const shell=await start(page);
  await shell.getByText('SKIP PRIMER').click();
  const map=shell.locator('.orient-map');
  for(let i=1;i<=3;i++){
    await map.focus();
    if(i===3) await expect(map.locator('.orient-land')).toHaveCount(0);
    for(const key of ['ArrowRight','1','Enter']) await page.keyboard.press(key);
    await expect(map.locator('.orient-land')).toBeVisible();
    if(i<3) await page.keyboard.press('Enter');
  }
  await shell.getByText('RETRY FROM MEMORY').click();
  await expect(map.locator('.orient-land')).toHaveCount(0);
  await shell.getByText('BACK TO RESULT').click();
  await expect(map.locator('.orient-land')).toBeVisible();
  expect(await trace(page)).toHaveLength(3);
});
