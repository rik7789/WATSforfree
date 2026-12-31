import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectCalendarListings,type CalendarReader} from '../lib/calendars/collect.ts';
import {parseCalendar} from '../lib/calendars/parse.ts';
import {CALENDAR_SOURCES} from '../lib/calendars/sources.ts';
import {mergeFeedListings} from '../lib/listing-feed.ts';

const at=new Date('2026-12-30T17:00:00Z');
const source=CALENDAR_SOURCES[0],laurier=CALENDAR_SOURCES[1],discovery=CALENDAR_SOURCES.find(source=>source.provider==='discovery')!;
const reply=(body:unknown,status=200)=>({status,body:typeof body==='string'?body:JSON.stringify(body),contentType:'application/json'});
const event=(id:number)=>({title:'Fixture '+id,description:'Free pizza.',url:`https://wusa.ca/event/fixture-${id}/`,
  utc_start_date:'2027-01-03 17:00:00',utc_end_date:'2027-01-03 19:00:00',cost:'Free',venue:{venue:'SLC Great Hall',city:'Waterloo'},organizer:[]});
const discovered=(patch:Record<string,unknown>={})=>({title:'Fixture food social',description:'Free pizza. No purchase required.',school:'uwaterloo',club:'Fixture Student Club',
  location:'SLC Great Hall',map_location:'University of Waterloo',price:0,source_url:'https://www.instagram.com/p/fixture-only/',
  occurrences:[{dtstart_utc:'2027-01-03T17:00:00Z',dtend_utc:null}],...patch});

test('all pagination pages are collected without a seven-listing cap and robots are reused',async()=>{
  let robotReads=0;
  const read:CalendarReader=async(url,kind)=>{
    if(kind==='robots'){robotReads++;return reply('User-agent: *\nAllow: /');}
    const second=new URL(url).searchParams.get('page')==='2';
    return reply({events:Array.from({length:second?13:12},(_,i)=>event(i+(second?12:0))),total_pages:2});
  };
  const result=await collectCalendarListings(read,at,[source]);
  assert.equal(result.listings.length,25);assert.equal(result.sources[0].pages,2);assert.equal(robotReads,1);
});

test('partial pagination retains confirmed first-page events and reports the incomplete refresh',async()=>{
  const result=await collectCalendarListings(async(url,kind)=>kind==='robots'?reply('User-agent: *\nAllow: /'):
    new URL(url).searchParams.has('page')?reply('unavailable',503):reply({events:[event(1)],total_pages:2}),at,[source]);
  assert.equal(result.listings.length,1);assert.equal(result.sources[0].state,'partial');
});

test('Laurier summaries are enriched from the permitted organizer page and missing robots is supported',async()=>{
  const row={title:'Fixture breakfast',url:'https://events.wlu.ca/2027/jan/fixture-breakfast.html',startDate:'2027-01-03T09:30-0500',endDate:'2027-01-03T11:30-0500',
    filter1:['Waterloo'],additionDetails:[{icon:'building',text:'Fixture hall'},{icon:'dollar',text:'Free'}]};
  const result=await collectCalendarListings(async(_url,kind)=>kind==='robots'?reply('',404):kind==='detail'
    ?reply('<h1>Breakfast</h1><p>Free breakfast. Vegan options.</p><h2>Details</h2><p>Parking costs $10</p>')
    :reply({events:[row]}),at,[laurier]);
  assert.equal(result.listings[0].freeFood,true);assert.deepEqual(result.listings[0].dietaryTags,['vegan']);
});

test('discovery uses organizer links, omits directory branding, and expires unknown end times at Toronto midnight',()=>{
  const body=JSON.stringify({items:[discovered()],provider:'Wat2Do'});
  const [row]=parseCalendar(body,discovery,at);
  assert.equal(row.expiresAt,'2027-01-04T05:00:00.000Z');assert.match(row.date,/End time not published/);
  assert.equal(row.sourceUrl,'https://www.instagram.com/p/fixture-only/');assert.doesNotMatch(JSON.stringify(row),/wat2do/i);
  assert.equal(parseCalendar(body,discovery,new Date('2027-01-04T05:00:00Z')).length,0);
  for(const patch of [{map_location:'Toronto, ON',location:'Toronto venue'},{location:'Online Zoom',map_location:''},{cancelled:true},{price:15}]){
    assert.deepEqual(parseCalendar(JSON.stringify({items:[discovered(patch)]}),discovery,at),[]);
  }
});

test('day-only expiry follows Toronto DST and explicit all-day flags rather than retaining yesterday’s events',()=>{
  const body=JSON.stringify({items:[discovered({occurrences:[{dtstart_utc:'2027-03-14T15:00:00Z',dtend_utc:null}]})]});
  assert.equal(parseCalendar(body,discovery,new Date('2027-03-14T16:00:00Z'))[0].expiresAt,'2027-03-15T04:00:00.000Z');
  assert.deepEqual(parseCalendar(body,discovery,new Date('2027-03-15T04:00:00Z')),[]);
  const allDay={...event(1),all_day:true,utc_start_date:'2027-01-03 05:00:00',utc_end_date:'2027-01-03 05:00:00'};
  const [row]=parseCalendar(JSON.stringify({events:[allDay]}),source,at);
  assert.equal(row.expiresAt,'2027-01-04T05:00:00.000Z');assert.match(row.date,/All day/);
});

test('regional paid-access uncertainty is excluded and primary source times win over discovery duplicates',()=>{
  const region=CALENDAR_SOURCES.find(source=>source.provider==='region')!;
  const raw={...event(1),url:'https://explorewaterloo.ca/event/fixture-workshop/',cost:'',title:'Workshop with complimentary coffee'};
  assert.deepEqual(parseCalendar(JSON.stringify({events:[raw]}),region,at),[]);
  const [primary]=parseCalendar(JSON.stringify({events:[event(1)]}),source,at);
  const [lead]=parseCalendar(JSON.stringify({items:[discovered({source_url:primary.sourceUrl,occurrences:[{dtstart_utc:'2027-01-03T18:00:00Z',dtend_utc:null}]})]}),discovery,at);
  const merged=mergeFeedListings([[lead],[primary]],at.getTime());
  assert.equal(merged.length,1);assert.equal(merged[0].startsAt,primary.startsAt);
});

test('denied crawling never fetches event data and a failed source does not hide a working source',async()=>{
  let forbiddenReads=0;
  const result=await collectCalendarListings(async(url,kind)=>{
    if(new URL(url).hostname==='wusa.ca'){
      if(kind!=='robots')forbiddenReads++;
      return reply('User-agent: *\nDisallow: /');
    }
    return kind==='robots'?reply('',404):reply({events:[]});
  },at,[source,laurier]);
  assert.equal(forbiddenReads,0);assert.equal(result.sources[0].state,'unavailable');assert.equal(result.sources[1].state,'updated');
});
