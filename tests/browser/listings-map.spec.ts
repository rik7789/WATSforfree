import {test,expect} from '@playwright/test';

test('restored listings show a map and update its pins with the card filters',async({page})=>{
  await page.route('https://*.tile.openstreetmap.org/**',route=>route.fulfill({
    contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#ddd"/></svg>',
  }));
  await page.goto('http://127.0.0.1:3001/legacy-listings');
  const map=page.getByRole('region',{name:'Map of event locations',exact:true});
  await expect(map).toBeVisible();
  await expect(map.locator('.leaflet-tile-loaded').first()).toBeVisible();
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(2);
  await expect(page.locator('article')).toHaveCount(2);
  await map.evaluate(node=>node.setAttribute('data-instance','original'));
  await page.getByRole('button',{name:'Food & drink',exact:true}).click();
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(1);
  await expect(page.locator('article')).toHaveCount(1);
  await map.locator('.leaflet-marker-icon').click();
  await expect(map.locator('.leaflet-popup')).toContainText('Fixture coffee break');
  await expect(map.locator('.leaflet-popup').getByRole('link',{name:'Event details',exact:true})).toHaveAttribute('href','https://example.com/coffee');
  await page.getByRole('button',{name:'All listings',exact:true}).click();
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(2);
  await page.getByRole('searchbox',{name:'Search listings',exact:true}).fill('notebooks');
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(1);
  await expect(page.locator('article')).toContainText('Fixture notebooks');
  await page.getByRole('searchbox',{name:'Search listings',exact:true}).fill('no matching fixture');
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(0);
  await expect(map).toBeVisible();
  await expect(map).toHaveAttribute('data-instance','original');
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
});

test('expired cards and pins disappear from an open page without a reload',async({page})=>{
  await page.clock.install();
  await page.route('https://*.tile.openstreetmap.org/**',route=>route.abort());
  const expireAt=new Date(Date.now()+120_000).toISOString();
  await page.goto('http://127.0.0.1:3001/legacy-listings?expireAt='+encodeURIComponent(expireAt));
  const map=page.getByRole('region',{name:'Map of event locations',exact:true});
  await expect(page.locator('article')).toHaveCount(2);
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(2);
  await page.clock.fastForward(180_000);
  await expect(page.locator('article')).toHaveCount(0);
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(0);
  await expect(page.getByText('No current listings. New events will appear here automatically.',{exact:true})).toBeVisible();
});
