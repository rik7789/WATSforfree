import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCalendar} from '../lib/calendars/parse.ts';
import {CALENDAR_SOURCES} from '../lib/calendars/sources.ts';
import {refreshDailyListings} from '../lib/calendars/daily.ts';
import {toFeedListing,currentFeedListings,nextFeedRefresh,mergeFeedListings} from '../lib/listing-feed.ts';
import {publicListing} from '../lib/community.ts';
import {fixture,recurring} from './fixtures/community.ts';
import {listingBenefitTags} from '../lib/listing-tags.ts';

const now=new Date('2026-12-21T16:00:00Z');
const wusa=CALENDAR_SOURCES[0],laurier=CALENDAR_SOURCES[1],waterloo=CALENDAR_SOURCES[2];
const rawWusa=(patch:Record<string,unknown>={})=>({id:1,title:'Fixture lunch',description:'Free pizza. Bring your student ID; while supplies last.',
  url:'https://wusa.ca/event/fixture-lunch/',utc_start_date:'2026-12-21 16:00:00',utc_end_date:'2026-12-21 18:00:00',cost:'',
  cost_details:{values:[]},venue:{venue:'Fixture venue',address:'Fixture address',city:'Waterloo',geo_lat:43.47,geo_lng:-80.54},organizer:[],...patch});
const parseWusa=(patch:Record<string,unknown>={})=>parseCalendar(JSON.stringify({events:[rawWusa(patch)]}),wusa,now);

test('free food and free admission retain separate benefits on the same calendar event',()=>{
  const [both]=parseWusa({cost:'Free',description:'Free admission with complimentary pizza.'});
  assert.deepEqual(listingBenefitTags(both),['Free food','Free event']);
  const [admission]=parseWusa({cost:'Free',description:'Free admission. No complimentary refreshments.'});
  assert.equal(admission.freeFood,false);
  assert.deepEqual(listingBenefitTags(admission),['Free event']);
  const [food]=parseWusa({description:'Free pizza.'});
  assert.equal(food.freeFood,true);assert.equal(food.freeEvent,false);
  assert.deepEqual(listingBenefitTags(food),['Free food']);
  assert.equal(parseWusa({description:'Free sandwiches, soup and drinks.'})[0].freeFood,true);
  assert.equal(parseWusa({description:'Free gluten-free snacks.'})[0].freeFood,true);
  assert.equal(parseWusa({title:'Free Essentials for Everyone',description:'Pick up donated winter gear.'})[0].category,'Supplies');
  assert.equal(parseWusa({description:'Free branded hoodies while supplies last.'})[0].category,'Merch');
});

test('calendar images retain organizer metadata and reject unsafe or unrelated URLs',()=>{
  assert.deepEqual(parseWusa({image:{url:'/wp-content/uploads/lunch.jpg',alt:'Lunch &amp; friends'}})[0].image,
    {url:'https://wusa.ca/wp-content/uploads/lunch.jpg',alt:'Lunch & friends'});
  for(const image of [undefined,{},'',{url:'javascript:alert(1)'},{url:'http://wusa.ca/a.jpg'},
    {url:'https://wusa.ca.evil.example/a.jpg'},{url:'https://user:pass@wusa.ca/a.jpg'},
    {url:'https://127.0.0.1/a.jpg'}])assert.equal(parseWusa({image})[0].image,undefined);
});

test('official calendar adapters require positive free evidence and skip paid, expired and nonlocal events',()=>{
  const [row]=parseWusa();
  assert.equal(row.category,'Food & drink');assert.equal(row.expiresAt,'2026-12-21T18:00:00.000Z');
  assert.deepEqual(row.coordinates,{latitude:43.47,longitude:-80.54});
  assert.ok(!row.description.includes('<'));assert.ok(!row.description.includes('Fixture lunch'));
  for(const patch of [
    {cost:'$10'}, {cost:'Free',cost_details:{values:['0','5']}},
    {description:'Join our event.'}, {description:'Free pizza with a ticket purchase.'},
    {description:'Free pizza. A paid ticket is required.'},
    {description:'Free pizza after a mandatory donation.'},
    {utc_end_date:'2026-12-21 16:00:00'}, {utc_start_date:'bad'},
    {venue:{venue:'Elsewhere',city:'Brantford'}}, {url:'https://unregistered.example/events/1'},
    {event_status:'cancelled'},
  ])assert.deepEqual(parseWusa(patch),[],JSON.stringify(patch));
  assert.equal(parseWusa({cost:'Free',description:'An evening of student activities.'})[0].category,'Free events');
});

test('Laurier published JSON uses exact offsets, Waterloo location and cost fields, never a guessed venue',()=>{
  const event={id:'fixture',title:'Fixture breakfast',url:'https://events.wlu.ca/fixture.html',description:'Free breakfast.',
    startDate:'2026-12-21T11:00-0500',endDate:'2026-12-21T13:00-0500',filter1:['Waterloo'],filter2:['Undergraduate Students'],
    additionDetails:[{icon:'fas fa-building',text:'Fixture hall'},{icon:'fas fa-dollar-sign',text:'Free'}]};
  const parse=(patch:Record<string,unknown>)=>parseCalendar(JSON.stringify({events:[{...event,...patch}]}),laurier,now);
  assert.equal(parse({})[0].startsAt,'2026-12-21T16:00:00.000Z');
  assert.equal(parse({})[0].eligibility,'Undergraduate Students');
  assert.equal(parse({})[0].coordinates,null);
  assert.deepEqual(parse({image:{url:'https://students.wlu.ca/orientation.jpg',alt:'Students'}})[0].image,
    {url:'https://students.wlu.ca/orientation.jpg',alt:'Students'});
  assert.deepEqual(parse({filter1:['Brantford']}),[]);
  assert.deepEqual(parse({endDate:'2026-12-21T13:00'}),[]);
  assert.deepEqual(parse({additionDetails:[{icon:'fas fa-dollar-sign',text:'Free'}]}),[]);
});

test('Waterloo iCal handles folded lines and DST, and does not invent RRULE occurrences',()=>{
  const ics=(extra='')=>`BEGIN:VCALENDAR\r\nX-WR-TIMEZONE:America/Toronto\r\nBEGIN:VEVENT\r\nSUMMARY:Fixture social\r\nDESCRIPTION:Free admis\r\n sion.\r\nDTSTART;TZID=America/Toronto:20270314T110000\r\nDTEND;TZID=America/Toronto:20270314T120000\r\nLOCATION:Fixture hall\\, Waterloo\r\nURL:https://uwaterloo.ca/events/fixture\r\n${extra}END:VEVENT\r\nEND:VCALENDAR`;
  const [row]=parseCalendar(ics(),waterloo,now);
  assert.equal(row.startsAt,'2027-03-14T15:00:00.000Z');
  assert.equal(row.expiresAt,'2027-03-14T16:00:00.000Z');
  assert.equal(row.category,'Free events');
  assert.equal(parseCalendar(ics('IMAGE;VALUE=URI:https://uwaterloo.ca/events/poster.jpg\r\n'),waterloo,now)[0].image?.url,
    'https://uwaterloo.ca/events/poster.jpg');
  assert.equal(parseCalendar(ics('ATTACH;VALUE=URI;FMTTYPE=image/jpeg:https://uwaterloo.ca/events/poster.jpg\r\n'),waterloo,now)[0].image?.url,
    'https://uwaterloo.ca/events/poster.jpg');
  assert.deepEqual(parseCalendar(ics('RRULE:FREQ=WEEKLY\r\n'),waterloo,now),[]);
  assert.deepEqual(parseCalendar(ics('STATUS:CANCELLED\r\n'),waterloo,now),[]);
});

test('database and calendar cards expire at the boundary, including Toronto midnight; bad dates fail closed',()=>{
  const row=toFeedListing(publicListing(fixture({ends_at:'2026-12-22T05:00:00Z',expires_at:'2026-12-22T05:00:00Z'}),now)!);
  assert.equal(currentFeedListings([row],Date.parse('2026-12-22T04:59:59.999Z')).length,1);
  assert.equal(currentFeedListings([row],Date.parse('2026-12-22T05:00:00Z')).length,0);
  assert.deepEqual(currentFeedListings([{...row,expiresAt:'invalid'}],now.getTime()),[]);
  assert.equal(nextFeedRefresh([row],Date.parse('2026-12-22T04:59:55Z')),5000);
  assert.equal(nextFeedRefresh([],now.getTime()),60000);
});

test('a recurring event advances to its next dated occurrence rather than staying expired on screen',()=>{
  const source=recurring();
  const first=toFeedListing(publicListing(source,now)!);
  assert.equal(first.recurring,true);
  const after=new Date(first.expiresAt);
  assert.equal(currentFeedListings([first],after.getTime()).length,0);
  const next=toFeedListing(publicListing(source,after)!);
  assert.ok(next.startsAt>first.startsAt);
  const [oneOff]=parseWusa();
  assert.equal(mergeFeedListings([[oneOff],[{...next,id:'recurring'}]],now.getTime())[0].id,oneOff.id);
});

test('source URL and occurrence deduplicate curated and automatic entries without collapsing separate dates',()=>{
  const [row]=parseWusa();
  const next={...row,id:'next',startsAt:'2026-12-22T16:00:00Z',expiresAt:'2026-12-22T18:00:00Z'};
  assert.equal(mergeFeedListings([[row],[{...row,id:'duplicate'},next]],now.getTime()).length,2);
  const image={url:'https://wusa.ca/poster.jpg',alt:'Event poster'};
  const merged=mergeFeedListings([[row],[{...row,id:'duplicate',image}]],now.getTime());
  assert.equal(merged[0].id,row.id);assert.deepEqual(merged[0].image,image);
  assert.equal(row.image,undefined);
  const curated={...row,id:'curated',freeFood:false,freeEvent:false};
  const [enriched]=mergeFeedListings([[curated],[{...row,freeFood:true,freeEvent:true}]],now.getTime());
  assert.deepEqual(listingBenefitTags(enriched),['Free food','Free event']);
  assert.equal(curated.freeFood,false);
});

test('daily public-calendar refresh works without enabling the optional database importer',async()=>{
  let refreshes=0;
  const refresh=async()=>{refreshes++;return {listings:[{}],sources:[{state:'updated'},{state:'unavailable'}]};};
  const result=await refreshDailyListings({refresh});
  assert.equal(result.state,'complete');assert.equal(result.metrics?.calendarListings,1);
  assert.equal(result.metrics?.failed,1);assert.equal(refreshes,1);
  const combined=await refreshDailyListings({refresh,imports:async()=>({state:'finished',expired:3,metrics:{publish:1,failed:2}})});
  assert.equal(combined.expired,3);assert.equal(combined.metrics?.publish,1);assert.equal(combined.metrics?.failed,3);
});
