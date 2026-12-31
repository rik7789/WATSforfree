import {loadCalendarListings} from '@/lib/calendars/server';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(){
  try{
    const {listings,sources,checkedAt}=await loadCalendarListings();
    return Response.json({checkedAt,listings:listings.length,sources,scheduledRefreshConfigured:!!process.env.CRON_SECRET},{headers:{'Cache-Control':'no-store'}});
  }catch{return Response.json({state:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
