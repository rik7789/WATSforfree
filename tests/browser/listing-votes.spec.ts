import {test,expect} from '@playwright/test';

test.beforeEach(async({page})=>{
  await page.route('https://*.tile.openstreetmap.org/**',route=>route.abort());
  await page.route('**/_next/image?**',route=>route.fulfill({path:'public/logo.png'}));
});

test('calendar and community cards save, switch, remove and reload account votes',async({page})=>{
  const url=`http://127.0.0.1:3001/legacy-listings?voting=true&room=votes-${Date.now()}&account=`;
  await page.goto(url+'alice');
  const calendar=page.getByRole('region',{name:'Community votes for Fixture calendar lunch',exact:true});
  await calendar.getByRole('button',{name:'Upvote Fixture calendar lunch',exact:true}).click();
  await expect(calendar).toContainText('Community score: 1');
  await page.reload();
  await expect(calendar.getByRole('button',{name:'Remove upvote for Fixture calendar lunch',exact:true})).toHaveAttribute('aria-pressed','true');
  await calendar.getByRole('button',{name:'Downvote Fixture calendar lunch',exact:true}).click();
  await expect(calendar).toContainText('Community score: -1');
  await page.goto(url+'bob');
  await expect(calendar).toContainText('Your vote: none');
  await calendar.getByRole('button',{name:'Upvote Fixture calendar lunch',exact:true}).click();
  await expect(calendar).toContainText('Community score: 0');
  await page.goto(url+'alice');
  await expect(calendar.getByRole('button',{name:'Remove downvote for Fixture calendar lunch',exact:true})).toHaveAttribute('aria-pressed','true');
  await calendar.getByRole('button',{name:'Remove your vote for Fixture calendar lunch',exact:true}).click();
  await expect(calendar).toContainText('Community score: 1');
  const community=page.getByRole('region',{name:'Community votes for Fixture community lunch',exact:true});
  await community.getByRole('button',{name:'Upvote Fixture community lunch',exact:true}).click();
  await page.reload();
  await expect(community).toContainText('Community score: 1');
  await expect(community.getByRole('button',{name:'Remove upvote for Fixture community lunch',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('region',{name:'Community votes for Fixture PWYC lunch',exact:true})).toHaveCount(0);
});

test('failed saves retain the confirmed score and anonymous fixtures show sign-in',async({page})=>{
  await page.goto('http://127.0.0.1:3001/legacy-listings?voting=true&account=failed');
  const votes=page.getByRole('region',{name:'Community votes for Fixture calendar lunch',exact:true});
  const before=await votes.getByRole('status').textContent();
  await votes.getByRole('button',{name:'Upvote Fixture calendar lunch',exact:true}).click();
  await expect(votes.getByRole('alert')).toContainText('Your vote was not saved.');
  await expect(votes.getByRole('status')).toHaveText(before!);
  await expect(votes.getByRole('button',{name:'Upvote Fixture calendar lunch',exact:true})).toHaveAttribute('aria-pressed','false');
  await page.goto('http://127.0.0.1:3001/legacy-listings?voting=true&account=anonymous');
  await expect(votes.getByRole('button')).toHaveCount(0);
  await expect(votes.getByRole('link')).toHaveAttribute('href','/login?next=%2Flistings');
});
