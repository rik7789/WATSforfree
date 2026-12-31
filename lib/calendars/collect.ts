import {robotsAllowed} from '../imports/fetch.ts';
import {parseCalendar,calendarText} from './parse.ts';
import {mergeFeedListings} from '../listing-feed.ts';
import {CALENDAR_SOURCES,type CalendarSource} from './sources.ts';

export type CalendarResponse={status:number;body:string;contentType:string};
export type CalendarReader=(url:string,kind:'robots'|'feed'|'detail')=>Promise<CalendarResponse>;
const MAX_PAGES=6;
const foodWords=/\b(?:food|pizza|breakfast|brunch|lunch|dinner|snack|snacks|cookie|cookies|chocolate|soda|cereal|refreshments|treats|popcorn|merch|swag|tote)\b/i;

function detailDescription(html:string){
  const heading=/<\/h1\s*>/i.exec(html);
  if(!heading)return '';
  const body=html.slice(heading.index+heading[0].length,heading.index+180_000);
  const stop=body.search(/<h[2-6]\b[^>]*>\s*(?:Details|Share|Save|Location Information|Related Events)\b/i);
  return calendarText(stop<0?body:body.slice(0,stop));
}

export async function collectCalendarListings(read:CalendarReader,at=new Date(),sources:readonly CalendarSource[]=CALENDAR_SOURCES){
  const robots=new Map<string,Promise<CalendarResponse>>();
  const deadline=Date.now()+45_000;
  async function allowedRead(address:string,kind:'feed'|'detail'){
    if(Date.now()>deadline)throw Error('calendar_refresh_deadline');
    const url=new URL(address);
    let pending=robots.get(url.origin);
    if(!pending){pending=read(url.origin+'/robots.txt','robots');robots.set(url.origin,pending);}
    const rules=await pending;
    if(rules.status!==404){
      if(rules.status!==200||!/^\s*User-agent\s*:/mi.test(rules.body))throw Error('calendar_robots_unavailable');
      if(!robotsAllowed(rules.body,url.pathname+url.search))throw Error('calendar_robots_denied');
    }
    const response=await read(address,kind);
    if(response.status!==200)throw Error('calendar_http_'+response.status);
    return response.body;
  }
  async function enrich(body:string,source:CalendarSource){
    if(!['laurier','discovery'].includes(source.format))return body;
    const data=JSON.parse(body),items:Record<string,unknown>[]=source.format==='laurier'?data.events:data.items;
    if(!Array.isArray(items))throw Error('calendar_format_changed');
    const candidates=items.filter(row=>{
      const url=String(source.format==='laurier'?row.url:row.source_url);
      if(!/^https:\/\/(?:events\.wlu\.ca|uwaterloo\.ca|wusa\.ca)\//.test(url))return false;
      if(source.format==='laurier'&&Date.parse(String(row.endDate))<=at.getTime())return false;
      if(source.format==='laurier'&&(!Array.isArray(row.filter1)||!row.filter1.some(value=>/^(waterloo|kitchener)$/i.test(String(value)))))return false;
      return foodWords.test(String(row.title)+' '+String(row.description))||source.format==='discovery'&&row.free_food_on_campus===true;
    }).sort((a,b)=>{
      const start=(row:Record<string,unknown>)=>Date.parse(String(row.startDate??(Array.isArray(row.occurrences)?row.occurrences.find((value:Record<string,unknown>)=>Date.parse(String(value.dtstart_utc))>=at.getTime())?.dtstart_utc:undefined)))||Infinity;
      return start(a)-start(b);
    }).slice(0,12);
    for(let offset=0;offset<candidates.length;offset+=4){
      await Promise.all(candidates.slice(offset,offset+4).map(async row=>{
        try{
          const url=String(source.format==='laurier'?row.url:row.source_url);
          const description=detailDescription(await allowedRead(url,'detail'));
          if(description)row.description=description;
        }catch{/* Preserve the feed's own independently usable facts. */}
      }));
    }
    return JSON.stringify(data);
  }
  const results=await Promise.allSettled(sources.map(async source=>{
    const listings:ReturnType<typeof parseCalendar>=[];let pages=0,complete=true;
    for(let page=1;page<=MAX_PAGES;page++){
      const url=new URL(source.url);if(page>1)url.searchParams.set('page',String(page));
      try{
        const body=await enrich(await allowedRead(url.href,'feed'),source);
        listings.push(...parseCalendar(body,source,at));pages++;
        if(source.format==='tribe'||source.format==='discovery'){
          const total=Number(JSON.parse(body).total_pages);
          if(!Number.isInteger(total)||total<1||page>=total)break;
          if(page===MAX_PAGES)complete=false;
        }else break;
      }catch(error){if(page===1)throw error;complete=false;break;}
    }
    return {listings,pages,complete};
  }));
  const status=results.map((result,index)=>({id:sources[index].id,name:sources[index].name,
    state:result.status==='rejected'?'unavailable' as const:result.value.complete?'updated' as const:'partial' as const,
    count:result.status==='fulfilled'?result.value.listings.length:0,pages:result.status==='fulfilled'?result.value.pages:0,
    error:result.status==='rejected'&&result.reason instanceof Error&&/^calendar_[a-z0-9_]+$/.test(result.reason.message)?result.reason.message:result.status==='rejected'?'calendar_source_unavailable':null,
  }));
  if(results.every(result=>result.status==='rejected'))throw Error('calendar_sources_unavailable');
  return {listings:mergeFeedListings(results.flatMap(result=>result.status==='fulfilled'?[result.value.listings]:[]),at.getTime()),sources:status,checkedAt:at.toISOString()};
}
