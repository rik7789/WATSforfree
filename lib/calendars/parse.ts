import {eventTime,wallTime} from '../community.ts';
import {pricingConditions} from '../pricing.ts';
import type {FeedListing} from '../listing-feed.ts';
import type {ListingCoordinates} from '../listings.ts';
import type {CalendarSource} from './sources.ts';
import {statedDietaryTags} from '../listing-preferences.ts';
import {calendarListingId} from './identity.ts';
import {advertisesFreeFood} from '../listing-tags.ts';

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
  local:boolean;cost:unknown;organizer:string;eligibility?:string;coordinates?:ListingCoordinates|null;cancelled?:boolean;image?:unknown;endKnown?:boolean;allDay?:boolean};

function endOfDay(start:string){
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(start));
  return wallTime(new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10),'00:00')?.toISOString()??null;
}

function campusLocation(place:string){
  return !/\b(?:online|zoom|toronto|guelph|brantford|milton|london|stratford|ottawa)\b/i.test(place)
    &&/\b(?:waterloo|kitchener|cambridge|renison|SLC|CIF|PAC|MC|DC|CPH|STC|SCH|E[2-7]|Hagey Hall|Conrad Grebel)\b/i.test(place);
}

function eventImage(value:unknown,source:CalendarSource):FeedListing['image'] {
  const row=object(value),raw=typeof value==='string'?value:row.url;
  if(typeof raw!=='string'||!raw.trim()||raw.length>2048)return undefined;
  try{
    const url=new URL(raw.replace(/&amp;/g,'&'),source.url);
    const domain=source.provider==='laurier'?'wlu.ca':source.provider==='region'?'explorewaterloo.ca':source.host;
    if(url.protocol!=='https:'||url.username||url.password||url.port
      ||!(url.hostname===domain||url.hostname.endsWith('.'+domain)))return undefined;
    return {url:url.href,alt:calendarText(row.alt)};
  }catch{return undefined;}
}

function listing(event:Event,source:CalendarSource,at:Date):FeedListing|null {
  const title=calendarText(event.title),text=calendarText(event.description),venue=calendarText(event.location);
  const start=instant(event.start),publishedEnd=instant(event.end),cost=calendarText(event.cost);
  if(event.end&&!publishedEnd)return null;
  const end=event.allDay&&start===publishedEnd&&start?endOfDay(start):publishedEnd??(start?endOfDay(start):null),endKnown=!!publishedEnd&&event.endKnown!==false;
  if(!event.local||event.cancelled||!title||!venue||!start||!end||end<=start||Date.parse(end)<=at.getTime())return null;
  let url:URL;
  try{url=new URL(String(event.url));}catch{return null;}
  if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
  if(source.provider==='discovery'){
    if(!/^(?:wusa\.ca|uwaterloo\.ca|events\.wlu\.ca|(?:www\.)?instagram\.com)$/.test(url.hostname))return null;
  }else if(url.hostname!==source.host)return null;
  const full=`${title}. ${text}`;
  const conditions=pricingConditions(full);
  const explicitlyFree=/^(?:free|no charge|no cost|\$?0(?:\.00)?(?:\s*CAD)?)$/i.test(cost)
    || /\b(?:free (?:admission|entry|event)|admission (?:is )?free)\b/i.test(full);
  const food=advertisesFreeFood(full,explicitlyFree);
  if(source.provider==='region'&&!explicitlyFree)return null;
  const merch=/\bfree\s+(?:(?:branded|promotional|winter)\s+)?(?:merch(?:andise)?|swag|t-?shirts?|hoodies|stickers|clothing|coats?|hats?|winter gear)\b/i.test(full);
  const supplies=/\bfree\s+(?:(?:school|craft)\s+)?(?:supplies|stationery|notebooks?|pens|textbooks?|books|essentials|toiletries|backpacks?)\b/i.test(full);
  // A blank cost is not free admission. Paid tickets and ambiguous pricing never
  // become a free listing just because the description also mentions free food.
  if(!explicitlyFree&&!food&&!merch&&!supplies)return null;
  if((cost&&!/^(?:free|no charge|no cost|\$?0(?:\.00)?(?:\s*CAD)?)$/i.test(cost))
    ||conditions.requiresPurchase||conditions.requiresPaidTicket||conditions.promotion||conditions.uncertain
    ||/\b(?:not free|no free)\b|\$\s*\d|\b\d+(?:\.\d{2})?\s*(?:dollars?|CAD)\b/i.test(full))return null;
  url.hash='';
  const category=food?'Food & drink':merch?'Merch':supplies?'Supplies':'Free events';
  const provider=url.hostname==='wusa.ca'?'wusa':url.hostname==='uwaterloo.ca'?'waterloo':url.hostname==='events.wlu.ca'?'laurier':source.provider;
  const id=calendarListingId(provider,url.href,start,end);
  const available=food?'Free food advertised.':merch?'Free merchandise advertised.':supplies?'Free supplies advertised.':'Free admission advertised.';
  return {id,event:title,title:food?'Free food':merch?'Free merch':supplies?'Free supplies':'Free event',category,
    description:available+' Check event details for registration, eligibility and availability.',
    location:[venue,calendarText(event.address)].filter(Boolean).join(', '),
    date:event.allDay?`${new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',dateStyle:'medium'}).format(new Date(start))} · All day (Toronto)`:!endKnown?`${eventTime(start)} (Toronto) · End time not published`:`${eventTime(start)} – ${eventTime(end)} (Toronto)`,startsAt:start,expiresAt:end,
    source:event.organizer,sourceUrl:url.href,coordinates:event.coordinates??null,image:eventImage(event.image,source),
    eligibility:event.eligibility??'',conditions:/while (?:supplies|quantities) last/i.test(full)?'While supplies last.':'',
    dietaryTags:statedDietaryTags(text),campus:source.provider==='laurier'?'laurier':source.provider==='region'?'community':'waterloo',pricing:'free',freeFood:food,freeEvent:explicitlyFree,discovered:source.provider==='discovery'};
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
      local:(source.provider==='region'?/^(waterloo|kitchener|cambridge|elmira|woolwich|wilmot|wellesley|new hamburg|st[.]? jacobs|north dumfries|baden)$/i:/^(waterloo|kitchener)$/i).test(calendarText(venue.city)),
      cost:prices.some(price=>Number(price)>0)?'Paid':row.cost,
      organizer:organizers.join(' / ')||(source.provider==='region'?'Local organizer':'Waterloo Undergraduate Student Association'),image:row.image,
      coordinates:coordinates(venue.geo_lat,venue.geo_lng),cancelled:['cancelled','canceled'].includes(String(row.event_status)),allDay:row.all_day===true},source,at);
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
      location:value('LOCATION'),address:'',local:campusLocation(value('LOCATION')),
      cost:'',organizer:'University of Waterloo',image:value('IMAGE')||(/(?:^|;)FMTTYPE=image\//i.test(fields.get('ATTACH')?.params??'')?value('ATTACH'):undefined),coordinates:coordinates(geo[0],geo[1]),cancelled:value('STATUS')==='CANCELLED'},source,at);
  });
}

function discovery(body:string,source:CalendarSource,at:Date){
  const data=object(JSON.parse(body));
  if(!Array.isArray(data.items))throw Error('calendar_format_changed');
  return data.items.slice(0,500).flatMap(value=>{
    const row=object(value),location=calendarText(row.location),map=calendarText(row.map_location);
    const place=location+' '+map;
    const local=campusLocation(place);
    if(row.school!=='uwaterloo'||/wat2do/i.test(String(row.title)+' '+String(row.club))||/\b(?:two different|conflicting|inconsistent) times\b/i.test(String(row.description)))return [];
    return array(row.occurrences).slice(0,100).map(value=>{
      const occurrence=object(value),start=instant(occurrence.dtstart_utc);
      if(!start)return null;
      const publishedEnd=instant(occurrence.dtend_utc);
      const end=publishedEnd??endOfDay(start);
      return listing({title:row.title,description:row.description,url:row.source_url,start,end,location,address:map===location?'':map,
        local,cost:row.price===0?'Free':typeof row.price==='number'&&row.price>0?'Paid':'',organizer:calendarText(row.club)||'Campus organizer',
        cancelled:row.cancelled===true,endKnown:!!publishedEnd},source,at);
    });
  });
}

export function parseCalendar(body:string,source:CalendarSource,at=new Date()):FeedListing[] {
  const result=source.format==='tribe'?wusa(body,source,at):source.format==='laurier'?laurier(body,source,at):source.format==='discovery'?discovery(body,source,at):waterloo(body,source,at);
  return result.filter((row):row is FeedListing=>row!==null);
}
