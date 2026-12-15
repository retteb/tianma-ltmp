import {test,expect} from '@playwright/test';
test('fixed plot facts and TTZ-6 source', async({page})=>{
  await page.goto('./?plot=TTZ-6#plots');
  const facts=page.locator('#plot-detail');
  await expect(facts.locator('h3')).toHaveText('TTZ-6');
  await expect(facts).toContainText('约 15.0 m');
  await expect(facts).toContainText('周边估算');
  await expect(facts).toContainText('2019年');
  await expect(facts.locator('dt')).toHaveText(['样地面积','坡度','坡向','冠层高度 H95','优势种','调查时间']);
  await expect(page.locator('.home-toc')).not.toContainText('森林结构');
});
test('structure views load local data for all plots',async({page})=>{
  test.setTimeout(60000);
  await page.goto('./forest/');
  await expect(page.locator('.desktop-nav .is-active')).toHaveText('森林结构');
  for(const tab of ['三维森林','地形特征','垂直结构']){
    await page.getByRole('button',{name:tab,exact:true}).first().click();
    for(const item of await page.locator('.forest-plots button').all()){
      await item.click();
      if(tab==='垂直结构'){await expect(page.locator('.hist-row')).toHaveCount(32);continue}
      const canvas=page.locator('.forest-scene canvas');
      await expect(canvas).toBeVisible();
      await expect.poll(()=>canvas.evaluate((c:HTMLCanvasElement)=>c.getContext('2d')!.getImageData(0,0,c.width,c.height).data.some(x=>x>0))).toBe(true);
      await expect(page.getByRole('status')).toHaveCount(0);
    }
  }
});
test('profiles, four metrics and narrow layout',async({page})=>{
  await page.setViewportSize({width:360,height:844});
  await page.goto('./forest/');
  await page.locator('.forest-tabs button').last().click();
  await expect(page.locator('.forest-switch button')).toHaveText(['冠层高度','高度异质性','垂直结构','空间结构']);
  await expect(page.locator('.profile-figure button')).toHaveCount(10);
  for(const source of ['both','hand','air']){
    await page.getByLabel('剖面来源').selectOption(source);
    await expect.poll(()=>page.locator('.profile-picture img').evaluate((el:HTMLImageElement)=>el.naturalWidth)).toBe(2400);
  }
  for(const button of await page.locator('.forest-switch button').all()){
    await button.click();
    await expect(page.locator('.metric-bars>div')).toHaveCount(10);
  }
  await expect(page.locator('.gradient-panel')).not.toContainText(/坡度|年均气温|生物多样性|土壤/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.locator('.profile-figure button').first().click();
  await expect(page.locator('.forest-facts')).toContainText('TTZ-10');
});
