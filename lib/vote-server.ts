import 'server-only';
import {createSupabaseServerClient} from '@/lib/supabase/server';
import {hasVoting,hasFeedVoting,isCalendarVoteId,decodeVote,type VoteSnapshot} from './votes';
import type {FeedListing} from './listing-feed';
import type {PublicListing} from './community';
export async function loadVoteStates(listings:PublicListing[]):Promise<Record<string,VoteSnapshot>>{
  const states:Record<string,VoteSnapshot>={};
  const ids=listings.filter(hasVoting).map(l=>l.id);
  if(!ids.length)return states;
  try{
    const db=await createSupabaseServerClient();
    const {data:{user},error}=await db.auth.getUser();
    const signedIn=!!user&&!error;
    for(let offset=0;offset<ids.length;offset+=200){
      const {data,error:readError}=await db.rpc('community_vote_summary',{p_ids:ids.slice(offset,offset+200)});
      if(readError)continue;
      for(const row of data??[])states[row.listing_id]=decodeVote(row,signedIn);
    }
  }catch{/* An unapplied migration never makes the listing itself unavailable. */}
  return states;
}

export async function loadFeedVoteStates(listings:FeedListing[],signedIn:boolean):Promise<Record<string,VoteSnapshot>>{
  const states:Record<string,VoteSnapshot>={};
  const now=Date.now(),eligible=listings.filter(listing=>hasFeedVoting(listing,now));
  if(!eligible.length)return states;
  try{
    const db=await createSupabaseServerClient();
    await Promise.all(['community','calendar'].map(async kind=>{
      const ids=eligible.filter(listing=>isCalendarVoteId(listing.id)===(kind==='calendar')).map(listing=>listing.id);
      for(let offset=0;offset<ids.length;offset+=200){
        const {data,error}=await db.rpc(kind==='calendar'?'calendar_vote_summary':'community_vote_summary',{p_ids:ids.slice(offset,offset+200)});
        if(error)continue;
        for(const row of data??[])states[row.listing_id]=decodeVote(row,signedIn);
      }
    }));
  }catch{/* Keep listings available if a voting migration is not applied yet. */}
  return states;
}
