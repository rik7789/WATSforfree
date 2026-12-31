import type {FeedListing} from './listing-feed.ts';

type Benefits=Pick<FeedListing,'category'|'pricing'|'freeFood'|'freeEvent'>;

export function advertisesFreeFood(text:string,freeAdmission=false){
  const foods='food|pizza|sandwich(?:es)?|burgers?|tacos?|soup|coffee|tea|hot chocolate|drinks?|beverages?|lunch|breakfast|brunch|dinner|snacks?|meals?|doughnuts?|donuts?|timbits|refreshments?|desserts?|pastr(?:y|ies)|ice cream|popcorn|cookies?|chips|fruit|treats';
  const pattern=new RegExp('\\b(?:free|complimentary)\\s+(?:(?:hot|fresh|warm|cold|vegan|vegetarian|halal|kosher|gluten-free|dairy-free|nut-free|light)\\s+){0,3}(?:'+foods+')\\b','gi');
  const explicit=[...text.matchAll(pattern)].some(match=>{
    const before=text.slice(0,match.index).split(/[.!?;\n]/).at(-1)??'';
    const after=text.slice(match.index+match[0].length).split(/[.!?;\n]/)[0];
    return !/\b(?:no|not|without|cannot|can't|won't)\s+(?:[\w-]+\s+){0,3}$/i.test(before)
      && !/^\s+(?:(?:is|are|will be)\s+)?(?:not (?:available|provided|offered|included)|unavailable)\b/i.test(after);
  });
  if(explicit)return true;
  if(new RegExp('\\b(?:'+foods+')\\b.{0,35}\\b(?:on us|free of charge)\\b','i').test(text))return true;
  if(!freeAdmission)return false;
  return new RegExp('\\b(?:provide|provided|providing|served|serving|grab|enjoy|sample)\\b[^.!?;]{0,100}\\b(?:'+foods+')\\b|\\b(?:'+foods+')\\b[^.!?;]{0,45}\\b(?:provided|served|included)\\b','i').test(text)
    && !/\b(?:no food|food (?:is |will be )?not|no refreshments|not provided|not included|not served)\b/i.test(text);
}

export function hasFreeFood(listing:Benefits){
  return listing.pricing==='free'&&(listing.freeFood??/food|drink/i.test(listing.category));
}

export function listingBenefitTags(listing:Benefits){
  return [hasFreeFood(listing)?'Free food':null,
    listing.pricing==='free'&&(listing.freeEvent??listing.category==='Free events')?'Free event':null,
  ].filter((tag):tag is string=>tag!==null);
}

export function compareByStart(a:FeedListing,b:FeedListing){
  return Date.parse(a.startsAt)-Date.parse(b.startsAt)||Number(hasFreeFood(b))-Number(hasFreeFood(a))||a.id.localeCompare(b.id);
}
