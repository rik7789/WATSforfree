import {createHash} from 'node:crypto';
import type {CalendarProvider} from './sources.ts';

export function calendarListingId(provider:CalendarProvider,url:string,start:string,end:string){
  return 'calendar-'+provider+'-'+createHash('sha256').update(url+'|'+start+'|'+end).digest('hex').slice(0,24);
}
