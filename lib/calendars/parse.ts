import {eventTime,wallTime} from '../community.ts';
import {pricingConditions} from '../pricing.ts';
import type {FeedListing} from '../listing-feed.ts';
import type {ListingCoordinates} from '../listings.ts';
import type {CalendarSource} from './sources.ts';
import {statedDietaryTags} from '../listing-preferences.ts';
import {calendarListingId} from './identity.ts';

type Row = Record<string,unknown>;
const object=(v:unknown):Row=>v&&typeof v==='object'&&!Array.isArray(v)?v as Row:{};
const array=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
export function calendarText(value:unknown):string {
  if(typeof value!=='string')return '';
  const entities:Record<string,string>={amp:'&',quot:'"',apos:"'",nbsp:' ',lt:'<',gt:'>'};
  return value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]+>/g,' ').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|nbsp|lt|gt);/gi,(_match,key:string)=>{
      if(key[0]!=='#')return entities[key.toLowerCase()]??' ';
      const point=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
      return point>0&&point<=0x10ffff?String.fromCodePoint(point):' ';
    }).replace(/\s+/g,' ').trim().slice(0,12_000);
}
function instant(value:unknown) {
  if(typeof value!=='string'||!/(Z|[+-]\d{2}:?\d{2})$/.test(value))return null;
  const stamp=Date.parse(value);
  return Number.isFinite(stamp)?new Date(stamp).toISOString():null;
}
function coordinates(latitude:unknown,longitude:unknown):ListingCoordinates|null {
  if(latitude===undefined||longitude===undefined||latitude===null||longitude===null||latitude===''||longitude==='')return null;
  const lat=Number(latitude),lng=Number(longitude);
  return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=43.35&&lat<=43.55&&lng>=-80.65&&lng<=-80.4
    ? {latitude:lat,longitude:lng}:null;
}
type Event = {title:unknown;description:unknown;url:unknown;start:unknown;end:unknown;location:unknown;address:unknown;
  local:boolean;cost:unknown;organizer:string;eligibility?:string;coordinates?:ListingCoordinates|null;cancelled?:boolean;image?:unknown};

function eventImage(value:unknown,source:CalendarSource):FeedListing['image'] {
  const row=object(value),raw=typeof value==='string'?value:row.url;
  if(typeof raw!=='string'||!raw.trim()||raw.length>2048)return undefined;
  try{
    const url=new URL(raw.replace(/&amp;/g,'&'),source.url);
    const domain=source.id==='laurier'?'wlu.ca':source.host;
    if(url.protocol!=='https:'||url.username||url.password||url.port
      ||!(url.hostname===domain||url.hostname.endsWith('.'+domain)))return undefined;
    return {url:url.href,alt:calendarText(row.alt)};
  }catch{return undefined;}
}

function listing(event:Event,source:CalendarSource,at:Date):FeedListing|null {
  const title=calendarText(event.title),text=calendarText(event.description),venue=calendarText(event.location);
  const start=instant(event.start),end=instant(event.end),cost=calendarText(event.cost);
  if(!event.local||event.cancelled||!title||!venue||!start||!end||end<=start||Date.parse(end)<=at.getTime())return null;
  let url:URL;
  try{url=new URL(String(event.url));}catch{return null;}
  if(url.protocol!=='https:'||url.hostname!==source.host||url.username||url.password)return null;
  const full=`${title}. ${text}`;
  const conditions=pricingConditions(full);
  const explicitlyFree=/^(?:free|no charge|no cost|\$?0(?:\.00)?(?:\s*CAD)?)$/i.test(cost)
    || /\b(?:free (?:admission|entry|event)|admission (?:is )?free)\b/i.test(full);
  const food=/\bfree\s+(?:(?:hot|fresh|vegan|vegetarian|halal|light)\s+)?(?:food|pizza|coffee|tea|lunch|breakfast|snacks?|meals?|donuts?|timbits|refreshments)\b/i.test(full);
  const merch=/\bfree\s+(?:merch(?:andise)?|swag|t-?shirts?|hoodies|stickers)\b/i.test(full);
  const supplies=/\bfree\s+(?:supplies|stationery|notebooks?|pens|textbooks?|books)\b/i.test(full);
  // A blank cost is not free admission. Paid tickets and ambiguous pricing never
  // become a free listing just because the description also mentions free food.
  if(!explicitlyFree&&!food&&!merch&&!supplies)return null;
  if((cost&&!/^(?:free|no charge|no cost|\$?0(?:\.00)?(?:\s*CAD)?)$/i.test(cost))
    ||conditions.requiresPurchase||conditions.requiresPaidTicket||conditions.promotion||conditions.uncertain
    ||/\b(?:not free|no free)\b|\$\s*\d|\b\d+(?:\.\d{2})?\s*(?:dollars?|CAD)\b/i.test(full))return null;
  url.hash='';
  const category=food?'Food & drink':merch?'Merch':supplies?'Supplies':'Free events';
  const id=calendarListingId(source.id,url.href,start,end);
  const available=food?'Free food advertised.':merch?'Free merchandise advertised.':supplies?'Free supplies advertised.':'Free admission advertised.';
  return {id,event:title,title:food?'Free food':merch?'Free merch':supplies?'Free supplies':'Free event',category,
    description:available+' Check event details for registration, eligibility and availability.',
    location:[venue,calendarText(event.address)].filter(Boolean).join(', '),
    date:`${eventTime(start)} – ${eventTime(end)} (Toronto)`,startsAt:start,expiresAt:end,
    source:event.organizer,sourceUrl:url.href,coordinates:event.coordinates??null,image:eventImage(event.image,source),
    eligibility:event.eligibility??'',conditions:/while (?:supplies|quantities) last/i.test(full)?'While supplies last.':'',
    dietaryTags:statedDietaryTags(text),campus:source.id==='laurier'?'laurier':'waterloo',pricing:'free'};
}

function wusa(body:string,source:CalendarSource,at:Date) {
  const data=object(JSON.parse(body));
  if(!Array.isArray(data.events))throw Error('calendar_format_changed');
  return data.events.slice(0,100).map(value=>{
    const row=object(value),venue=object(row.venue);
    const organizers=array(row.organizer).map(v=>calendarText(object(v).organizer)).filter(Boolean);
    const utc=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(value)?value.replace(' ','T')+'Z':null;
    const prices=array(object(row.cost_details).values).map(String);
    return listing({title:row.title,description:row.description,url:row.url,start:utc(row.utc_start_date),end:utc(row.utc_end_date),
      location:venue.venue,address:[venue.address,venue.city,venue.province,venue.zip].map(calendarText).filter(Boolean).join(', '),
      local:/^(waterloo|kitchener)$/i.test(calendarText(venue.city)),
      cost:prices.some(price=>Number(price)>0)?'Paid':row.cost,
      organizer:organizers.join(' / ')||'Waterloo Undergraduate Student Association',image:row.image,
      coordinates:coordinates(venue.geo_lat,venue.geo_lng),cancelled:row.event_status==='cancelled'},source,at);
  });
}

function laurier(body:string,source:CalendarSource,at:Date) {
  const data=object(JSON.parse(body));
  if(!Array.isArray(data.events))throw Error('calendar_format_changed');
  return data.events.slice(0,1000).map(value=>{
    const row=object(value),details=array(row.additionDetails).map(object);
    const place=details.find(v=>/building|map-marker|location/i.test(String(v.icon)));
    const costs=details.filter(v=>/dollar|money/i.test(String(v.icon))).map(v=>calendarText(v.text));
    const locations=array(row.filter1).map(calendarText);
    return listing({title:row.title,description:row.description,url:row.url,start:row.startDate,end:row.endDate,
      location:place?.text,address:locations.join(', '),local:locations.some(v=>/^(waterloo|kitchener)$/i.test(v)),
      cost:costs.join(' / '),organizer:'Wilfrid Laurier University',image:row.image,eligibility:array(row.filter2).map(calendarText).join(', '),
      cancelled:row.cancelled===true},source,at);
  });
}

function icalTime(value:string,params:string,calendarZone:string) {
  const date=value.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?$/);
  if(!date)return null;
  const day=`${date[1]}-${date[2]}-${date[3]}`,time=`${date[4]??'00'}:${date[5]??'00'}`;
  if(date[7])return `${day}T${time}:${date[6]}Z`;
  if(!/TZID=America\/Toronto/.test(params)&&calendarZone!=='America/Toronto')return null;
  return wallTime(day,time)?.toISOString()??null;
}
function waterloo(body:string,source:CalendarSource,at:Date) {
  if(!body.includes('BEGIN:VCALENDAR')||!body.includes('END:VCALENDAR'))throw Error('calendar_format_changed');
  const unfolded=body.replace(/\r?\n[ \t]/g,'');
  const zone=unfolded.match(/^X-WR-TIMEZONE:(.+)$/m)?.[1].trim()??'';
  return [...unfolded.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)END:VEVENT/g)].slice(0,500).map(match=>{
    const fields=new Map<string,{params:string;value:string}>();
    for(const line of match[1].split(/\r?\n/)){
      const colon=line.indexOf(':');if(colon<0)continue;
      const [key,...params]=line.slice(0,colon).split(';');
      fields.set(key,{params:params.join(';'),value:line.slice(colon+1).replace(/\\[nN]/g,' ').replace(/\\([,;\\])/g,'$1')});
    }
    const value=(key:string)=>fields.get(key)?.value??'';
    const time=(key:string)=>icalTime(value(key),fields.get(key)?.params??'',zone);
    if(fields.has('RRULE'))return null; // Only dated occurrences; never invent recurring exceptions.
    const geo=value('GEO').split(';');
    return listing({title:value('SUMMARY'),description:value('DESCRIPTION'),url:value('URL'),start:time('DTSTART'),end:time('DTEND'),
      location:value('LOCATION'),address:'',local:/\b(?:waterloo|kitchener)\b/i.test(value('LOCATION')),
      cost:'',organizer:'University of Waterloo',image:value('IMAGE')||(/(?:^|;)FMTTYPE=image\//i.test(fields.get('ATTACH')?.params??'')?value('ATTACH'):undefined),coordinates:coordinates(geo[0],geo[1]),cancelled:value('STATUS')==='CANCELLED'},source,at);
  });
}

export function parseCalendar(body:string,source:CalendarSource,at=new Date()):FeedListing[] {
  const result=source.id==='wusa'?wusa(body,source,at):source.id==='laurier'?laurier(body,source,at):waterloo(body,source,at);
  return result.filter((row):row is FeedListing=>row!==null);
}
