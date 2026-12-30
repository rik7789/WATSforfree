import type {DailyResult} from '../imports/daily.ts';

type CalendarResult={listings:unknown[];sources:{state:string}[]};
export async function refreshDailyListings(deps:{refresh:()=>Promise<CalendarResult>;imports?:()=>Promise<DailyResult>}):Promise<DailyResult>{
  // The public calendars do not depend on database import credentials or gates.
  const [calendars,imported]=await Promise.all([deps.refresh(),deps.imports?.()]);
  const failed=calendars.sources.filter(source=>source.state!=='updated').length;
  const metrics={calendarListings:calendars.listings.length,calendarSources:calendars.sources.length,failed};
  if(!imported)return {state:'complete',metrics};
  return {...imported,metrics:{...imported.metrics,...metrics,failed:failed+(imported.metrics?.failed??0)}};
}
