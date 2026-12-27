import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

async function openWater(page) {
  await page.goto('/lab.html?instrument=water#l13',{waitUntil:'domcontentloaded'});
  const app=page.frameLocator('iframe.water-v102-frame');
  await expect(app.locator('#studyAction')).toHaveAttribute('data-study','trial',{timeout:30000});
  return app;
}

async function download(page, button) {
  const ready=page.waitForEvent('download');
  await button.click();
  return readFile(await (await ready).path(),'utf8');
}

test('Water links a controlled change to peak, signed difference, frozen B and exported spectra',async({page})=>{
  const app=await openWater(page);
  const action=app.locator('#studyAction');
  await action.click();
  await expect(app.locator('#num-chl')).toHaveValue('2');
  await expect(app.locator('.study-explanation')).toContainText('backscattering is unchanged');
  await expect(app.locator('.study-relative')).toHaveCount(3);
  const peak=app.locator('#studyPeak');
  const wavelength=Number(await peak.getAttribute('data-nm'));
  await peak.click();
  await expect(app.locator('#probeRange')).toHaveValue(String(wavelength));
  const readout=await app.locator('#probeReadout').innerText();
  await action.click();
  await expect(app.locator('#tab-compare')).toHaveAttribute('aria-selected','true');
  await app.locator('[data-save="b"]').click();
  const chl=app.locator('#num-chl');
  await chl.fill('5');
  await chl.dispatchEvent('change');
  await expect(app.locator('#spaceTitle')).toContainText('saved B');
  await expect(app.locator('#probeReadout')).toHaveText(readout);
  const csv=await download(page,action);
  expect(csv).toContain('# comparisonSource=saved');
  const [header,...lines]=csv.trim().split(/\r?\n/).filter(line=>!line.startsWith('#'));
  const rows=lines.map(line=>Object.fromEntries(header.split(',').map((k,i)=>[k,Number(line.split(',')[i])])));
  expect(rows).toHaveLength(301);
  const delta=row=>row.deltaBminusA_Rrs_sr1;
  const maximum=rows.reduce((a,b)=>Math.abs(delta(b))>Math.abs(delta(a))?b:a);
  expect(maximum.wavelength_nm).toEqual(wavelength);
  expect(readout).toContain(String(Number(delta(maximum).toPrecision(4))));
  expect(rows.every(row=>row.Rrs_sr1===row.scenarioB_Rrs_sr1 && delta(row)===row.scenarioB_Rrs_sr1-row.scenarioA_Rrs_sr1)).toBe(true);
  await app.locator('#toolsMenu summary').click();
  const record=JSON.parse(await download(page,app.locator('#saveExperiment')));
  expect(record.state.params.chl).toBe(5);
  expect(record.comparison.scenarioB.params.chl).toBe(2);
  expect(record.comparison.scenarioA.params.chl).toBe(1);
  expect(record.comparison.deltaBminusA_Rrs_sr1).toEqual(rows.map(delta));
  await app.locator('[data-compare-source="live"]').click();
  await expect(app.locator('#probeReadout')).not.toHaveText(readout);
});

test('Water separates combined changes from one-factor trials and restores only optical inputs',async({page})=>{
  const app=await openWater(page);
  await app.locator('#tab-atm').click();
  await app.locator('#num-aot').fill('0.2');
  await app.locator('#num-aot').dispatchEvent('change');
  await app.locator('#tab-iop').click();
  await app.locator('[data-preset="particle"]').click();
  await expect(app.locator('#spaceSubtitle')).toContainText('Effects are combined');
  await app.locator('#restoreWater').click();
  await expect(app.locator('#studyAction')).toHaveAttribute('data-study','trial');
  await expect(app.locator('#studyPeak')).toBeHidden();
  await app.locator('#tab-atm').click();
  await expect(app.locator('#num-aot')).toHaveValue('0.2');
});
