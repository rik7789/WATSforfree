export const CALENDAR_CACHE_TAG = 'campus-event-calendars';
export const CALENDAR_SOURCES = [
  {id:'wusa',url:'https://wusa.ca/wp-json/tribe/events/v1/events?per_page=100',host:'wusa.ca'},
  {id:'laurier',url:'https://events.wlu.ca/_data/current-live.json',host:'events.wlu.ca'},
  {id:'waterloo',url:'https://uwaterloo.ca/events/events/ical',host:'uwaterloo.ca'},
] as const;
export type CalendarSource = typeof CALENDAR_SOURCES[number];
