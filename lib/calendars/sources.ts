export const CALENDAR_CACHE_TAG = 'campus-event-calendars';
export type CalendarProvider='wusa'|'laurier'|'waterloo'|'region'|'discovery';
export interface CalendarSource {
  id:string;provider:CalendarProvider;name:string;url:string;host:string;
  format:'tribe'|'laurier'|'ical'|'discovery';
}
export const CALENDAR_SOURCES = [
  {id:'wusa',provider:'wusa',name:'WUSA events',format:'tribe',url:'https://wusa.ca/wp-json/tribe/events/v1/events?per_page=100',host:'wusa.ca'},
  {id:'laurier',provider:'laurier',name:'Laurier calendar',format:'laurier',url:'https://events.wlu.ca/_data/current-live.json',host:'events.wlu.ca'},
  {id:'waterloo',provider:'waterloo',name:'Waterloo calendar',format:'ical',url:'https://uwaterloo.ca/events/events/ical',host:'uwaterloo.ca'},
  {id:'waterloo-renison',provider:'waterloo',name:'Renison student events',format:'ical',url:'https://uwaterloo.ca/renison-student-experience/events/ical',host:'uwaterloo.ca'},
  {id:'waterloo-students',provider:'waterloo',name:'Waterloo student events',format:'ical',url:'https://uwaterloo.ca/students/events/ical',host:'uwaterloo.ca'},
  {id:'waterloo-wellness',provider:'waterloo',name:'Engineering wellness events',format:'ical',url:'https://uwaterloo.ca/engineering-wellness-program/events/ical',host:'uwaterloo.ca'},
  {id:'region',provider:'region',name:'Waterloo Region calendar',format:'tribe',url:'https://explorewaterloo.ca/wp-json/tribe/events/v1/events?per_page=100',host:'explorewaterloo.ca'},
  {id:'discovery',provider:'discovery',name:'Campus club events',format:'discovery',url:'https://uwaterloo.wat2do.io/api/discovery?school=uwaterloo&resource=events',host:'uwaterloo.wat2do.io'},
] as const satisfies readonly CalendarSource[];
