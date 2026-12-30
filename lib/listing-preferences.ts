import {wallTime} from './community.ts';
import type {FeedListing} from './listing-feed.ts';
import type {ListingCoordinates} from './listings.ts';
import {compareFeedPriority,listingBenefitTags,hasFreeFood} from './listing-tags.ts';

export const DIETARY_OPTIONS = [
  {id:'halal',label:'Halal'}, {id:'kosher',label:'Kosher'},
  {id:'vegan',label:'Vegan'}, {id:'vegetarian',label:'Vegetarian'},
  {id:'gluten-free',label:'Gluten-free'}, {id:'dairy-free',label:'Dairy-free'},
  {id:'nut-free',label:'Nut-free'},
] as const;
export type DietaryTag=typeof DIETARY_OPTIONS[number]['id'];
export type FeedSort='soonest'|'ending'|'nearest'|'name';
export type FeedPreferences={
  category:'all'|'food'|'other'|'events';search:string;
  dietary:'all'|'unspecified'|DietaryTag;
  campus:'all'|'waterloo'|'laurier'|'community';
  pricing:'all'|'free'|'pwyc';when:'all'|'today'|'week';sort:FeedSort;
};
export const DEFAULT_FEED_PREFERENCES:FeedPreferences={category:'all',search:'',dietary:'all',campus:'all',pricing:'all',when:'all',sort:'soonest'};

const dietaryPatterns:Record<DietaryTag,RegExp>={
  halal:/\bhalal\b/i,kosher:/\bkosher\b/i,vegan:/\bvegan\b/i,vegetarian:/\bvegetarian\b/i,
  'gluten-free':/\bgluten[ -]free\b/i,'dairy-free':/\bdairy[ -]free\b/i,'nut-free':/\bnut[ -]free\b/i,
};
export function statedDietaryTags(evidence:string):DietaryTag[]{
  // Only explicit food statements, never organizer names or faith affiliations.
  const clauses=evidence.split(/[.;!\n]/);
  return DIETARY_OPTIONS.filter(option=>clauses.some(clause=>{
    const match=dietaryPatterns[option.id].exec(clause);if(!match)return false;
    const before=clause.slice(0,match.index),after=clause.slice(match.index+match[0].length);
    if(/^\s+(?:club|society|association|group|community)\b/i.test(after))return false;
    if(/\b(?:no|not|without|cannot|can't|unable)\s+(?:[\w-]+\s+){0,4}$/i.test(before))return false;
    if(/^[\w\s,-]{0,45}\b(?:not (?:available|offered|provided|guaranteed|certified)|unavailable)\b/i.test(after))return false;
    return true;
  })).map(option=>option.id);
}
export function dietaryLabel(tag:DietaryTag){return DIETARY_OPTIONS.find(option=>option.id===tag)!.label;}

export function listingDistance(origin:ListingCoordinates|null,destination:ListingCoordinates|null):number|null {
  if(!origin||!destination)return null;
  const radians=(degrees:number)=>degrees*Math.PI/180;
  const a=Math.sin(radians(destination.latitude-origin.latitude)/2)**2
    +Math.cos(radians(origin.latitude))*Math.cos(radians(destination.latitude))*Math.sin(radians(destination.longitude-origin.longitude)/2)**2;
  return 6_371_000*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,a))));
}
export function formatDistance(meters:number){return meters<1000?`${Math.round(meters)} m away`:`${(meters/1000).toFixed(1)} km away`;}
export function selectFeedListings(rows:FeedListing[],preferences:FeedPreferences,now:number,location:ListingCoordinates|null=null){
  const query=preferences.search.trim().toLowerCase();
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
  const days=preferences.when==='week'?7:1;
  const endDay=new Date(Date.parse(day+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
  const rangeEnd=wallTime(endDay,'00:00')!.getTime();
  const filtered=rows.filter(row=>{
    if(!Number.isFinite(Date.parse(row.expiresAt))||Date.parse(row.expiresAt)<=now)return false;
    const food=/food|drink/i.test(row.category)||hasFreeFood(row),event=row.freeEvent??row.category==='Free events';
    const other=!/food|drink/i.test(row.category)&&row.category!=='Free events';
    if(preferences.category==='food'&&!food||preferences.category==='events'&&!event||preferences.category==='other'&&!other)return false;
    const tags=row.dietaryTags??[];
    if(preferences.dietary==='unspecified'&&tags.length>0)return false;
    if(preferences.dietary!=='all'&&preferences.dietary!=='unspecified'&&!tags.includes(preferences.dietary))return false;
    if(preferences.campus!=='all'&&row.campus!==preferences.campus)return false;
    if(preferences.pricing!=='all'&&row.pricing!==preferences.pricing)return false;
    if(preferences.when!=='all'&&(!Number.isFinite(Date.parse(row.startsAt))||Date.parse(row.startsAt)>=rangeEnd))return false;
    return !query||[row.title,row.category,row.location,row.date,row.event,row.description,row.eligibility,row.conditions,...tags.map(dietaryLabel),...listingBenefitTags(row)].join(' ').toLowerCase().includes(query);
  });
  return filtered.sort((a,b)=>{
    const priority=compareFeedPriority(a,b);
    if(priority)return priority;
    const byTime=Date.parse(a.startsAt)-Date.parse(b.startsAt)||a.id.localeCompare(b.id);
    if(preferences.sort==='ending')return Date.parse(a.expiresAt)-Date.parse(b.expiresAt)||byTime;
    if(preferences.sort==='name')return a.event.localeCompare(b.event)||byTime;
    if(preferences.sort==='nearest'&&location){
      return (listingDistance(location,a.coordinates)??Infinity)-(listingDistance(location,b.coordinates)??Infinity)||byTime;
    }
    return byTime;
  });
}
