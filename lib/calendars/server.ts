import 'server-only';
import {collectCalendarListings,type CalendarResponse} from './collect';
import {CALENDAR_CACHE_TAG} from './sources';

const MAX_BYTES=2_000_000;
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

export async function loadCalendarListings(at=new Date()) {
  return collectCalendarListings(async(url,kind):Promise<CalendarResponse>=>{
    for(let attempt=0;;attempt++){
      try{
        const response=await fetch(url,{...(attempt?{cache:'no-store' as const}:{next:{revalidate:kind==='robots'?3600:900,tags:[CALENDAR_CACHE_TAG]}}),
          redirect:'error',signal:AbortSignal.timeout(10_000),headers:{'User-Agent':'WATSFORFREEBot/1.0','Accept':'application/json, text/calendar, text/html, text/plain'}});
        if(response.status>=500&&attempt===0)continue;
        return {status:response.status,body:await limitedText(response),contentType:response.headers.get('content-type')??''};
      }catch(error){if(attempt)throw error;}
    }
  },at);
}
