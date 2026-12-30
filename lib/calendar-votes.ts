import {hasFeedVoting,isCalendarVoteId,VoteError,type VoteSnapshot,type VoteValue} from './votes.ts';
import type {FeedListing} from './listing-feed.ts';

export async function processCalendarVote(id:unknown,requested:unknown,deps:{
  session:()=>Promise<string|null>;
  listing:(id:string)=>Promise<FeedListing|null>;
  write:(listing:FeedListing,value:VoteValue)=>Promise<VoteSnapshot>;
},now=new Date()):Promise<VoteSnapshot>{
  if(!await deps.session())throw new VoteError('auth');
  if(!isCalendarVoteId(id)||![-1,0,1].includes(requested as number))throw new VoteError('invalid');
  // The client supplies only the ID and explicit vote. All event metadata comes
  // from the current eligible public feed, never from client-provided fields.
  const listing=await deps.listing(id);
  if(!listing||listing.id!==id||!listing.sourceUrl||!hasFeedVoting(listing,now.getTime()))throw new VoteError('ineligible');
  return deps.write(listing,requested as VoteValue);
}
