import {test,expect} from '@playwright/test';

test('product demo changes campus and category without presenting current offers',async({page})=>{
  await page.goto('/');
  const demo=page.getByLabel('Interactive product demo',{exact:true});
  await expect(demo.getByText('Example listings only. These are not current offers.')).toBeVisible();
  await demo.getByLabel('Demo campus').selectOption('laurier');
  await expect(demo.getByText('Lazaridis Hall',{exact:true})).toBeVisible();
  await demo.getByRole('button',{name:'Merch',exact:true}).click();
  await expect(demo.getByRole('heading',{name:'Your next favourite tote'})).toBeVisible();
  await demo.getByRole('button',{name:'Refresh demo feed'}).click();
  await expect(demo.getByRole('status')).toContainText('Demo feed refreshed');
  await page.getByRole('button',{name:'Vegetarian',exact:true}).click();
  await expect(page.locator('.diet-result')).toContainText('Vegetarian option selected');
});

test('walkthrough supports keyboard selection and FAQ exposes the correct answer',async({page})=>{
  await page.goto('/');
  const discover=page.getByRole('tab',{name:'01 Discover'});
  await discover.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('tab',{name:'02 Locate'})).toBeFocused();
  await expect(page.getByRole('tabpanel')).toContainText('Know where');
  await page.keyboard.press('End');
  await expect(page.getByRole('tab',{name:'03 Collect'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('tabpanel')).toContainText('Show up. Enjoy the upside.');
  const question=page.getByRole('button',{name:'Will I get push notifications?'});
  await question.click();
  await expect(question).toHaveAttribute('aria-expanded','true');
  await expect(page.getByRole('region',{name:'Will I get push notifications?'})).toContainText('not currently available');
  await expect(page.getByRole('button',{name:'Is WATsForFree actually free?'})).toHaveAttribute('aria-expanded','false');
});

test('mobile navigation opens, dismisses with Escape, and reaches signup',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  const menu=page.getByRole('button',{name:'Open navigation'});
  await menu.click();
  await expect(page.getByRole('navigation',{name:'Mobile navigation'})).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('link',{name:'Log in'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded','false');
  await page.getByRole('link',{name:'Sign up',exact:true}).click();
  await expect(page).toHaveURL(/\/signup$/);
});

test('campus photography loads and reduced motion disables entrance effects',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await page.locator('#about').scrollIntoViewIfNeeded();
  const photographs=page.locator('.campus-photo img');
  await expect(photographs).toHaveCount(2);
  for(const photo of await photographs.all()){
    await expect.poll(()=>photo.evaluate((image:HTMLImageElement)=>image.complete&&image.naturalWidth>0)).toBe(true);
  }
  await expect(page.locator('.hero-copy')).toHaveCSS('animation-name','none');
  await expect(page.locator('html')).toHaveCSS('scroll-behavior','auto');
  await expect(page.locator('body')).not.toContainText('what?s');
});

for(const width of [320,768]){
  test('landing stays within the viewport at '+width+'px',async({page})=>{
    await page.setViewportSize({width,height:950});
    await page.goto('/');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.locator('#action').scrollIntoViewIfNeeded();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}

test('standalone walkthrough route retains navigation and interactive steps',async({page})=>{
  await page.goto('/how-it-works');
  await page.getByRole('tab',{name:'02 Locate'}).click();
  await expect(page.getByRole('tabpanel')).toContainText('Know where');
  await expect(page.locator('footer').getByRole('link',{name:'Post free food'})).toHaveAttribute('href','/submit');
});
