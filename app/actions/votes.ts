'use server';
import {revalidatePath} from 'next/cache';
import {createSupabaseServerClient} from '@/lib/supabase/server';
import {loadPublicListing} from '@/lib/community-server';
import {decodeVote,processVote,isCalendarVoteId,VoteError,type VoteSnapshot} from '@/lib/votes';
import {processCalendarVote} from '@/lib/calendar-votes';
import {loadCalendarListings} from '@/lib/calendars/server';
export type VoteResult={ok:true;state:VoteSnapshot}|{ok:false;reason:'auth'|'ineligible'|'unavailable'};
export async function setListingVote(id:unknown,requested:unknown):Promise<VoteResult>{
  try{
    const db=await createSupabaseServerClient();
    const session=async()=>{const {data:{user},error}=await db.auth.getUser();return error?null:user?.id??null;};
    const state=isCalendarVoteId(id)?await processCalendarVote(id,requested,{
      session,
      listing:async listingId=>(await loadCalendarListings()).listings.find(row=>row.id===listingId)??null,
      write:async(listing,value)=>{
        const {data,error}=await db.rpc('set_calendar_vote',{
          p_listing:listing.id,p_url:listing.sourceUrl,p_starts:listing.startsAt,p_ends:listing.expiresAt,p_vote:value,
        });
        if(error)throw new VoteError('unavailable');
        return decodeVote(data?.[0],true);
      },
    }):await processVote(id,requested,{
      session,
      listing:loadPublicListing,
      write:async(listingId,value)=>{
        const {data,error}=await db.rpc('set_community_vote',{p_listing:listingId,p_vote:value});
        if(error)throw new VoteError('unavailable');
        return decodeVote(data?.[0],true);
      },
    });
    revalidatePath('/login');revalidatePath('/listings');
    if(!isCalendarVoteId(id))revalidatePath(`/listings/${id}`);
    return {ok:true,state};
  }catch(error){return {ok:false,reason:error instanceof VoteError&&error.reason==='auth'?'auth':error instanceof VoteError&&['invalid','ineligible'].includes(error.reason)?'ineligible':'unavailable'};}
}
