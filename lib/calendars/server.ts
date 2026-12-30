import 'server-only';
import {robotsAllowed} from '@/lib/imports/fetch';
import {mergeFeedListings} from '@/lib/listing-feed';
import {parseCalendar} from './parse';
import {CALENDAR_CACHE_TAG,CALENDAR_SOURCES,type CalendarSource} from './sources';

const MAX_BYTES=1_500_000;
async function limitedText(response:Response) {
  if(Number(response.headers.get('content-length'))>MAX_BYTES)throw Error('calendar_too_large');
  const reader=response.body?.getReader();
  if(!reader)throw Error('calendar_empty_response');
  const chunks:Uint8Array[]=[];let size=0;
  try{
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      size+=value.length;if(size>MAX_BYTES)throw Error('calendar_too_large');
      chunks.push(value);
    }
  }finally{await reader.cancel();}
  return Buffer.concat(chunks).toString('utf8');
}

async function sourceListings(source:CalendarSource,at:Date) {
  const robots=await fetch(`https://${source.host}/robots.txt`,{
    next:{revalidate:86400},redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{'User-Agent':'WATSFORFREEBot/1.0','Accept':'text/plain'},
  });
  // A missing robots.txt permits crawling under the robots standard. Other
  // failures and explicit disallow rules never become an empty success.
  if(robots.status!==404){
    if(!robots.ok||!robots.headers.get('content-type')?.includes('text/plain'))throw Error('calendar_robots_unavailable');
    if(!robotsAllowed(await limitedText(robots),new URL(source.url).pathname+new URL(source.url).search))throw Error('calendar_robots_denied');
  }
  const response=await fetch(source.url,{
    next:{revalidate:3600,tags:[CALENDAR_CACHE_TAG]},redirect:'error',signal:AbortSignal.timeout(10_000),
    headers:{'User-Agent':'WATSFORFREEBot/1.0','Accept':'application/json, text/calendar'},
  });
  if(!response.ok)throw Error('calendar_source_unavailable');
  return parseCalendar(await limitedText(response),source,at);
}

export async function loadCalendarListings(at=new Date()) {
  const results=await Promise.allSettled(CALENDAR_SOURCES.map(source=>sourceListings(source,at)));
  const sources=results.map((result,index)=>({id:CALENDAR_SOURCES[index].id,
    state:result.status==='fulfilled'?'updated' as const:'unavailable' as const,
    count:result.status==='fulfilled'?result.value.length:0}));
  if(results.every(result=>result.status==='rejected'))throw Error('calendar_sources_unavailable');
  return {listings:mergeFeedListings(results.flatMap(result=>result.status==='fulfilled'?[result.value]:[]),at.getTime()),sources};
}
