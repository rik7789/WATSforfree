import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_FEED_PREFERENCES,selectFeedListings,statedDietaryTags,listingDistance} from '../lib/listing-preferences.ts';
import {toFeedListing,type FeedListing} from '../lib/listing-feed.ts';
import {publicListing} from '../lib/community.ts';
import {fixture,recurring} from './fixtures/community.ts';
import {advertisesFreeFood,hasFreeFood,listingBenefitTags} from '../lib/listing-tags.ts';

const now=Date.parse('2026-12-21T16:00:00Z');
const base=toFeedListing(publicListing(fixture(),new Date(now))!);
const rows:FeedListing[]=[
  {...base,id:'halal',event:'A lunch',dietaryTags:['halal','vegan'],campus:'waterloo',coordinates:{latitude:43.47,longitude:-80.54}},
  {...base,id:'kosher',event:'B lunch',dietaryTags:['kosher','vegetarian'],campus:'laurier',startsAt:'2026-12-22T16:00:00Z',expiresAt:'2026-12-22T18:00:00Z',coordinates:{latitude:43.473,longitude:-80.529}},
  {...base,id:'pwyc',event:'C lunch',dietaryTags:[],pricing:'pwyc',campus:'community',coordinates:null},
];

test('dietary metadata preserves explicit options and rejects negations and religious-group guesses',()=>{
  assert.deepEqual(statedDietaryTags('Halal meat, vegan options and gluten-free bread.'),['halal','vegan','gluten-free']);
  assert.deepEqual(statedDietaryTags('No vegan or vegetarian options. Halal food is not available. Nut-free meals are not guaranteed.'),[]);
  assert.deepEqual(statedDietaryTags('Kosher Society social. Vegetarian Club pizza. Muslim and Jewish student groups.'),[]);
  assert.deepEqual(statedDietaryTags('Peanut-free snacks.'),[]); // Peanut-free does not establish tree-nut safety.
  assert.deepEqual(statedDietaryTags('No purchase required. Vegan options available.'),['vegan']);
});

test('diet, campus, price, category and search intersect without dropping current-expiry checks',()=>{
  const select=(patch:Partial<typeof DEFAULT_FEED_PREFERENCES>)=>selectFeedListings(rows,{...DEFAULT_FEED_PREFERENCES,...patch},now);
  assert.deepEqual(select({dietary:'halal'}).map(row=>row.id),['halal']);
  assert.deepEqual(select({dietary:'halal',campus:'laurier'}),[]);
  assert.deepEqual(select({pricing:'pwyc'}).map(row=>row.id),['pwyc']);
  assert.deepEqual(select({dietary:'unspecified'}).map(row=>row.id),['pwyc']);
  assert.deepEqual(select({search:'kosher'}).map(row=>row.id),['kosher']);
  assert.deepEqual(selectFeedListings(rows,DEFAULT_FEED_PREFERENCES,Date.parse('2026-12-23T00:00:00Z')),[]);
});

test('today and seven-day filters use Toronto midnight, including DST, and unknown locations sort last',()=>{
  assert.deepEqual(selectFeedListings(rows,{...DEFAULT_FEED_PREFERENCES,when:'today'},now).map(row=>row.id),['halal','pwyc']);
  assert.equal(selectFeedListings(rows,{...DEFAULT_FEED_PREFERENCES,when:'week'},now).length,3);
  const nearest=selectFeedListings(rows,{...DEFAULT_FEED_PREFERENCES,sort:'nearest'},now,{latitude:43.473,longitude:-80.529});
  assert.deepEqual(nearest.map(row=>row.id),['kosher','halal','pwyc']);
  assert.equal(listingDistance({latitude:43.473,longitude:-80.529},rows[1].coordinates),0);
  assert.equal(listingDistance(null,rows[1].coordinates),null);
  const dstRow={...base,startsAt:'2027-03-15T03:30:00Z',expiresAt:'2027-03-15T04:30:00Z'};
  assert.equal(selectFeedListings([dstRow],{...DEFAULT_FEED_PREFERENCES,when:'today'},Date.parse('2027-03-14T05:01:00Z')).length,1);
});

test('database adapter retains dietary statements, campus and pricing for the restored controls',()=>{
  const row=toFeedListing(publicListing(fixture({summary:'Vegan options available.',pricing_type:'pwyc',campus:'laurier'}),new Date(now))!);
  assert.deepEqual(row.dietaryTags,['vegan']);assert.equal(row.campus,'laurier');assert.equal(row.pricing,'pwyc');
});

test('verified recurring listings stay first across sorts while filters and expiry still apply',()=>{
  const repeating=toFeedListing(publicListing(recurring({title:'Z repeating meal',campus:'waterloo'}),new Date(now))!);
  assert.equal(repeating.recurring,true);
  const pinned={...repeating,id:'repeating',startsAt:'2026-12-23T16:00:00Z',expiresAt:'2026-12-23T18:00:00Z',coordinates:null};
  for(const sort of ['soonest','ending','name','nearest'] as const){
    const result=selectFeedListings([...rows,pinned],{...DEFAULT_FEED_PREFERENCES,sort},now,{latitude:43.473,longitude:-80.529});
    assert.equal(result[0].id,'repeating',sort);
  }
  assert.ok(!selectFeedListings([...rows,pinned],{...DEFAULT_FEED_PREFERENCES,campus:'laurier'},now).some(row=>row.id==='repeating'));
  assert.ok(!selectFeedListings([...rows,{...pinned,expiresAt:new Date(now).toISOString()}],DEFAULT_FEED_PREFERENCES,now).some(row=>row.id==='repeating'));
});

test('free food stays ahead of other events across sorts and belongs in both applicable filters',()=>{
  const food={...base,id:'food-event',event:'Z lunch',freeFood:true,freeEvent:true,startsAt:'2026-12-22T16:00:00Z',expiresAt:'2026-12-22T18:00:00Z',coordinates:null};
  const event={...base,id:'event-only',category:'Free events',event:'A event',freeFood:false,freeEvent:true};
  for(const sort of ['soonest','ending','name','nearest'] as const){
    assert.equal(selectFeedListings([event,food],{...DEFAULT_FEED_PREFERENCES,sort},now,{latitude:43.47,longitude:-80.54})[0].id,'food-event',sort);
  }
  for(const category of ['food','events'] as const){
    assert.ok(selectFeedListings([event,food],{...DEFAULT_FEED_PREFERENCES,category},now).some(row=>row.id==='food-event'));
  }
  assert.equal(hasFreeFood({...food,pricing:'pwyc'}),false);
  assert.deepEqual(listingBenefitTags({...food,pricing:'pwyc'}),[]);
  assert.equal(advertisesFreeFood('Complimentary vegan lunch provided.'),true);
  assert.equal(advertisesFreeFood('Free admission. Complimentary lunch is not available.'),false);
  assert.equal(advertisesFreeFood('An event about campus life.'),false);
});
