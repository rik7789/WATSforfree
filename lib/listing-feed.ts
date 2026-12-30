import { eventTime, type PublicListing } from './community.ts';
import type { Listing, ListingCoordinates } from './listings.ts';
import {statedDietaryTags,type DietaryTag} from './listing-preferences.ts';

// Public card data shared by moderated database listings and official calendars.
export interface FeedListing extends Listing {
  image?: {url:string;alt:string};
  recurring?: boolean;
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
  };
}

export function currentFeedListings(listings: FeedListing[], now: number) {
  return listings.filter(listing => Number.isFinite(Date.parse(listing.expiresAt))
    && Date.parse(listing.expiresAt)>now);
}

export function nextFeedRefresh(listings: FeedListing[], now: number) {
  return Math.max(1, Math.min(60_000, ...listings
    .map(listing=>Date.parse(listing.expiresAt)-now).filter(delay=>delay>0)));
}

export function mergeFeedListings(groups: FeedListing[][], now:number) {
  const seen=new Map<string,FeedListing>();
  for(const listing of currentFeedListings(groups.flat(),now)){
    const key=`${listing.sourceUrl?.replace(/\/$/,'')??listing.id}|${listing.startsAt}`;
    const existing=seen.get(key);
    if(!existing)seen.set(key,{...listing});
    else if(!existing.image&&listing.image)existing.image=listing.image;
  }
  return [...seen.values()].sort((a,b)=>Number(!!b.recurring)-Number(!!a.recurring)||a.startsAt.localeCompare(b.startsAt)||a.id.localeCompare(b.id));
}
