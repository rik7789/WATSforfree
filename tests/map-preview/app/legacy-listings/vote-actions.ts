'use server';
import type {VoteResult} from '@/app/actions/votes';
import {processCalendarVote} from '@/lib/calendar-votes';
import {processVote,isCalendarVoteId,type VoteValue} from '@/lib/votes';
import {publicListing} from '@/lib/community';
import {fixture} from '../../../fixtures/community';
import {voteFixtureRows,writeFixtureVote,previewCardIds} from '../../lib/vote-fixture';

export async function fixtureVoteAction(actor:string,room:string,id:unknown,value:unknown):Promise<VoteResult>{
  try{
    const session=async()=>['alice','bob','failed'].includes(actor)?actor:null;
    const state=isCalendarVoteId(id)?await processCalendarVote(id,value,{
      session,listing:async key=>voteFixtureRows.find(row=>row.id===key)??null,
      write:async(row,vote)=>writeFixtureVote(row.id,actor,vote,room),
    }):await processVote(id,value,{
      session,listing:async key=>key===voteFixtureRows[1].id||previewCardIds.includes(key)?publicListing(fixture({id:key,starts_at:voteFixtureRows[1].startsAt,ends_at:voteFixtureRows[1].expiresAt,expires_at:voteFixtureRows[1].expiresAt})):null,
      write:async(key,vote:VoteValue)=>writeFixtureVote(key,actor,vote,room),
    });
    return {ok:true,state};
  }catch{return {ok:false,reason:actor==='anonymous'?'auth':'unavailable'};}
}
