import {test,expect} from '@playwright/test';

test('restored listings show a map and update its pins with the card filters',async({page},info)=>{
  await page.route('https://*.tile.openstreetmap.org/**',route=>route.fulfill({
    contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#ddd"/></svg>',
  }));
  await page.goto('http://127.0.0.1:3001/legacy-listings');
  const map=page.getByRole('region',{name:'Map of event locations',exact:true});
  const cards=page.getByRole('region',{name:'Free item listings',exact:true}).locator('article');
  await expect(map).toBeVisible();
  await expect(map.locator('.leaflet-tile-loaded').first()).toBeVisible();
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(2);
  await expect(map.getByTitle('Food & drink: 1 listing')).toBeVisible();
  await expect(map.getByTitle('Supplies: 1 listing')).toBeVisible();
  await expect(map.locator('.listing-map-pin svg')).toHaveCount(2);
  await expect(cards).toHaveCount(2);
  await map.evaluate(node=>node.setAttribute('data-instance','original'));
  await page.getByRole('button',{name:'Food & drink',exact:true}).click();
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(1);
  await expect(cards).toHaveCount(1);
  await map.locator('.leaflet-marker-icon').click();
  await expect(map.locator('.leaflet-popup')).toContainText('Fixture coffee break');
  await expect(map.locator('.event-map-popup')).toBeVisible();
  await expect(map.locator('.leaflet-popup-content-wrapper')).toHaveCSS('background-color','rgb(24, 9, 62)');
  await expect(map.locator('.leaflet-popup').getByRole('link',{name:'Event details',exact:true})).toHaveCSS('background-color','rgb(251, 191, 36)');
  await expect(map.locator('.leaflet-popup').getByRole('link',{name:'Event details',exact:true})).toHaveAttribute('href','https://example.com/coffee');
  await page.screenshot({path:info.outputPath('styled-map-popup.png'),fullPage:true});
  await page.getByRole('button',{name:'All listings',exact:true}).click();
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(2);
  await page.getByRole('searchbox',{name:'Search listings',exact:true}).fill('notebooks');
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(1);
  await expect(cards).toContainText('Fixture notebooks');
  await page.getByRole('searchbox',{name:'Search listings',exact:true}).fill('no matching fixture');
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(0);
  await expect(map).toBeVisible();
  await expect(map).toHaveAttribute('data-instance','original');
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
});

test('listings retain the logo, sponsor, dietary controls and location sorting',async({page,context})=>{
  await context.grantPermissions(['geolocation'],{origin:'http://127.0.0.1:3001'});
  await context.setGeolocation({latitude:43.473,longitude:-80.529});
  await page.setViewportSize({width:390,height:900});
  // The isolated preview has no root public directory; serve the real logo asset.
  await page.route('**/_next/image?**',route=>route.fulfill({path:'public/logo.png'}));
  await page.route('https://*.tile.openstreetmap.org/**',route=>route.abort());
  await page.goto('http://127.0.0.1:3001/legacy-listings?features=true');
  const logo=page.getByRole('img',{name:'WATsForFree logo',exact:true});
  await expect(logo).toBeVisible();
  await expect.poll(()=>logo.evaluate(node=>(node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const sponsor=page.getByRole('region',{name:'Sponsored by Chef On Call',exact:true});
  await expect(sponsor.getByText('Fixture Chef On Call offer',{exact:true})).toBeVisible();
  await expect(page.getByText('Voting is temporarily unavailable.',{exact:true})).toHaveCount(0);
  const feed=page.getByRole('region',{name:'Free item listings',exact:true});
  const pins=feed.locator('.leaflet-marker-icon');
  await expect(feed.locator('article')).toHaveCount(4);
  await feed.getByRole('combobox',{name:'Dietary / religious options',exact:true}).selectOption('halal');
  await expect(feed.locator('article')).toHaveCount(1);await expect(pins).toHaveCount(1);
  await expect(feed.locator('article')).toContainText('Halal options');
  await expect(sponsor.locator('article')).toHaveCount(1);
  await feed.getByRole('combobox',{name:'Dietary / religious options',exact:true}).selectOption('kosher');
  await expect(feed.locator('article')).toContainText('Fixture kosher lunch');
  await feed.getByRole('combobox',{name:'Campus',exact:true}).selectOption('waterloo');
  await expect(feed.locator('article')).toHaveCount(0);await expect(pins).toHaveCount(0);
  await feed.getByRole('button',{name:'Reset filters',exact:true}).click();
  await feed.getByRole('combobox',{name:'Price',exact:true}).selectOption('pwyc');
  await expect(feed.locator('article')).toHaveCount(1);await expect(pins).toHaveCount(0);
  await expect(feed.locator('article')).toContainText('Fixture PWYC meal');
  await feed.getByRole('button',{name:'Reset filters',exact:true}).click();
  await feed.getByRole('button',{name:'Use my location',exact:true}).click();
  await expect(feed.getByRole('combobox',{name:'Sort listings',exact:true})).toHaveValue('nearest');
  await expect(feed.locator('article').first()).toContainText('Fixture kosher lunch');
  await expect(feed.locator('article').last()).toContainText('Fixture PWYC meal');
  await expect(feed.locator('article').first()).toContainText('0 m away');
  await expect(sponsor.locator('article')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('expired cards and pins disappear from an open page without a reload',async({page})=>{
  await page.clock.install();
  await page.route('https://*.tile.openstreetmap.org/**',route=>route.abort());
  const expireAt=new Date(Date.now()+120_000).toISOString();
  await page.goto('http://127.0.0.1:3001/legacy-listings?expireAt='+encodeURIComponent(expireAt));
  const map=page.getByRole('region',{name:'Map of event locations',exact:true});
  const cards=page.getByRole('region',{name:'Free item listings',exact:true}).locator('article');
  await expect(cards).toHaveCount(2);
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(2);
  await page.clock.fastForward(180_000);
  await expect(cards).toHaveCount(0);
  await expect(map.locator('.leaflet-marker-icon')).toHaveCount(0);
  await expect(page.getByText('No current listings. New events will appear here automatically.',{exact:true})).toBeVisible();
});

test('Bomber and Weekly Distro remain pinned above sponsor offers with truthful break and price labels',async({page},info)=>{
  await page.clock.install({time:new Date('2026-12-30T17:00:00Z')});
  await page.route('https://*.tile.openstreetmap.org/**',route=>route.abort());
  await page.goto('http://127.0.0.1:3001/legacy-listings?features=true');
  const programs=page.getByRole('region',{name:'Regular campus programs',exact:true});
  const sponsor=page.getByRole('region',{name:'Sponsored by Chef On Call',exact:true});
  const bomber=programs.locator('article').filter({hasText:'The Bomber'});
  const distro=programs.locator('article').filter({hasText:'Free Weekly Distro'});
  await expect(bomber).toContainText('Pay what you can');
  await expect(bomber).toContainText('On winter break');
  await expect(bomber).toContainText('WatCard');
  await expect(distro).toContainText('12:30–4:30');
  await expect(distro).toContainText('Laurier OneCard');
  await expect(programs.locator('article')).toHaveCount(2);
  await expect(bomber.getByRole('link',{name:/Official program details/})).toHaveAttribute('href','https://wusa.ca/services/student-supports/pwyc/');
  const programBox=await programs.boundingBox(),sponsorBox=await sponsor.boundingBox();
  expect(programBox!.y+programBox!.height).toBeLessThanOrEqual(sponsorBox!.y);
  await page.screenshot({path:info.outputPath('regular-programs-desktop.png'),fullPage:true});
  await page.getByRole('searchbox',{name:'Search listings',exact:true}).fill('no matching fixture');
  await expect(programs.locator('article')).toHaveCount(2);
  await page.setViewportSize({width:390,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('regular-programs-mobile.png'),fullPage:true});
});
