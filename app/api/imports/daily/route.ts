import {handleDailyImports} from '@/lib/imports/daily';
import {runImports} from '@/lib/imports/server';
import {revalidateTag} from 'next/cache';
import {CALENDAR_CACHE_TAG} from '@/lib/calendars/sources';
import {loadCalendarListings} from '@/lib/calendars/server';
import {refreshDailyListings} from '@/lib/calendars/daily';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(request:Request){
  return handleDailyImports(request,{enabled:process.env.IMPORTS_ENABLED==='true',secret:process.env.IMPORTS_CRON_SECRET,run:runImports});
}
export async function GET(request:Request){
  return handleDailyImports(request,{enabled:true,secret:process.env.CRON_SECRET,run:()=>refreshDailyListings({
    refresh:async()=>{
      revalidateTag(CALENDAR_CACHE_TAG,{expire:0});
      return loadCalendarListings();
    },
    imports:process.env.IMPORTS_ENABLED==='true'?runImports:undefined,
  })});
}
