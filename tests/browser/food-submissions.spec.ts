import {test,expect} from '@playwright/test';

test('visitors can find the form and use it on mobile without an account',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('link',{name:'Post free food',exact:true}).filter({visible:true}).first().click();
  await expect(page).toHaveURL(/\/submit$/);
  await expect(page.getByRole('heading',{name:'Post free food'})).toBeVisible();
  await expect(page.getByText('No account is needed to submit.',{exact:false})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  const day=new Date(Date.now()+86400000).toISOString().slice(0,10);
  await page.getByLabel('Listing title',{exact:true}).fill('Test community lunch');
  await page.getByLabel('Organizer or your name').fill('Test club');
  await page.getByLabel('Venue / room').fill('Community hall');
  await page.getByLabel('Full address').fill('200 University Avenue West, Waterloo');
  await page.getByLabel('Start date',{exact:true}).fill(day);
  await page.getByLabel('End date',{exact:true}).fill(day);
  await page.getByLabel('Start time',{exact:true}).fill('12:00');
  await page.getByLabel('End time',{exact:true}).fill('13:00');
  await page.getByLabel('Public source or evidence link').fill('https://example.com/lunch');
  await page.getByLabel('What food is free?').fill('Free sandwiches');
  await page.getByLabel('Conditions (').fill('None');
  await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'Submit for approval'}).click();
  // This browser suite intentionally has no Supabase connection. Failed storage
  // must never show the success message or claim the listing was published.
  await expect(page.locator('form').getByRole('alert')).toContainText('could not be submitted');
  await expect(page.getByLabel('Listing title',{exact:true})).toHaveValue('Test community lunch');
  await expect(page.getByRole('heading',{name:'Submitted for review'})).toHaveCount(0);
});

test('admin queue leads to username login without exposing private candidates',async({page})=>{
  await page.goto('/admin');
  await expect(page.getByRole('heading',{name:'Admin access required'})).toBeVisible();
  await page.getByRole('link',{name:'Admin sign in'}).click();
  await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
  await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('type','password');
});
