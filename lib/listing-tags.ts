import type {FeedListing} from './listing-feed.ts';

type Benefits=Pick<FeedListing,'category'|'pricing'|'freeFood'|'freeEvent'>;

export function advertisesFreeFood(text:string){
  const pattern=/\b(?:free|complimentary)\s+(?:(?:hot|fresh|warm|cold|vegan|vegetarian|halal|kosher|gluten-free|dairy-free|nut-free|light)\s+){0,3}(?:food|pizza|sandwich(?:es)?|burgers?|tacos?|soup|coffee|tea|drinks?|beverages?|lunch|breakfast|dinner|snacks?|meals?|doughnuts?|donuts?|timbits|refreshments?|desserts?|pastr(?:y|ies)|ice cream)\b/gi;
  return [...text.matchAll(pattern)].some(match=>{
    const before=text.slice(0,match.index).split(/[.!?;\n]/).at(-1)??'';
    const after=text.slice(match.index+match[0].length).split(/[.!?;\n]/)[0];
    return !/\b(?:no|not|without|cannot|can't|won't)\s+(?:[\w-]+\s+){0,3}$/i.test(before)
      && !/^\s+(?:(?:is|are|will be)\s+)?(?:not (?:available|provided|offered|included)|unavailable)\b/i.test(after);
  });
}

export function hasFreeFood(listing:Benefits){
  return listing.pricing==='free'&&(listing.freeFood??/food|drink/i.test(listing.category));
}

export function listingBenefitTags(listing:Benefits){
  return [hasFreeFood(listing)?'Free food':null,
    listing.pricing==='free'&&(listing.freeEvent??listing.category==='Free events')?'Free event':null,
  ].filter((tag):tag is string=>tag!==null);
}

export function compareFeedPriority(a:FeedListing,b:FeedListing){
  return Number(!!b.recurring)-Number(!!a.recurring)||Number(hasFreeFood(b))-Number(hasFreeFood(a));
}
