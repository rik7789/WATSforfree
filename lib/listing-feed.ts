import { eventTime, type PublicListing } from './community.ts';
import type { Listing, ListingCoordinates } from './listings.ts';
import {statedDietaryTags,type DietaryTag} from './listing-preferences.ts';
import {compareByStart} from './listing-tags.ts';

// Public card data shared by moderated database listings and official calendars.
export interface FeedListing extends Listing {
  image?: {url:string;alt:string};
  recurring?: boolean;
  freeFood?: boolean;
  freeEvent?: boolean;
  discovered?: boolean;
  startsAt: string;
  expiresAt: string;
  coordinates: ListingCoordinates | null;
  dietaryTags?: DietaryTag[];
  campus?: 'waterloo'|'laurier'|'community';
  pricing?: 'free'|'pwyc';
}

export function toFeedListing(listing: PublicListing): FeedListing {
  const categories = {food:'Food & drink',merch:'Merch',supplies:'Supplies'};
  return {
    id:listing.id,
    event:listing.title,
    title:listing.pricing,
    category:categories[listing.category],
    location:[listing.location,listing.address].filter(Boolean).join(', '),
    date:listing.recurring
      ? `${eventTime(listing.nextStart)} · ${listing.schedule}`
      : `${eventTime(listing.nextStart)} – ${eventTime(listing.nextEnd)} (Toronto)`,
    description:listing.summary,
    source:listing.organizer,
    sourceUrl:listing.sourceUrl,
    eligibility:listing.eligibility,
    conditions:listing.priceConditions,
    expiresAt:listing.nextEnd,
    startsAt:listing.nextStart,
    recurring:listing.recurring,
    coordinates:listing.coordinates,
    dietaryTags:statedDietaryTags(`${listing.summary}. ${listing.priceConditions}`),
    campus:listing.campus,
    pricing:listing.pricing==='Free'?'free':'pwyc',
    freeFood:listing.pricing==='Free'&&listing.category==='food',
    freeEvent:listing.pricing==='Free'&&/\bfree (?:admission|entry|event)\b|\badmission (?:is )?free\b/i.test(`${listing.title}. ${listing.summary}`),
  };
}

export function currentFeedListings(listings: FeedListing[], now: number) {
  return listings.filter(listing => Number.isFinite(Date.parse(listing.startsAt))&&Number.isFinite(Date.parse(listing.expiresAt))
    && Date.parse(listing.expiresAt)>now);
}

export function nextFeedRefresh(listings: FeedListing[], now: number) {
  return Math.max(1, Math.min(60_000, ...listings
    .map(listing=>Date.parse(listing.expiresAt)-now).filter(delay=>delay>0)));
}

export function mergeFeedListings(groups: FeedListing[][], now:number) {
  const seen=new Map<string,FeedListing>();
  const current=currentFeedListings(groups.flat(),now);
  const day=(row:FeedListing)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(row.startsAt));
  const primary=new Set(current.filter(row=>!row.discovered).map(row=>`${row.sourceUrl?.replace(/\/$/,'')}|${day(row)}`));
  for(const listing of current){
    if(listing.discovered&&primary.has(`${listing.sourceUrl?.replace(/\/$/,'')}|${day(listing)}`))continue;
    const key=`${listing.sourceUrl?.replace(/\/$/,'')??listing.id}|${listing.startsAt}`;
    const existing=seen.get(key);
    if(!existing)seen.set(key,{...listing});
    else{
      if(!existing.image&&listing.image)existing.image=listing.image;
      if(listing.freeFood)existing.freeFood=true;
      if(listing.freeEvent)existing.freeEvent=true;
    }
  }
  return [...seen.values()].sort(compareByStart);
}
