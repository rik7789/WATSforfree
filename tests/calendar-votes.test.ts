import {test} from 'node:test';
import assert from 'node:assert/strict';
import {processCalendarVote} from '../lib/calendar-votes.ts';
import {calendarListingId} from '../lib/calendars/identity.ts';
import {hasFeedVoting,isCalendarVoteId,VoteError,type VoteValue} from '../lib/votes.ts';
import type {FeedListing} from '../lib/listing-feed.ts';

const at=new Date('2026-12-30T16:00:00Z');
const url='https://events.wlu.ca/2027/jan/fixture.html',starts='2027-01-04T16:00:00.000Z',ends='2027-01-04T18:00:00.000Z';
const id=calendarListingId('laurier',url,starts,ends);
const row:FeedListing={id,event:'Fixture free event',title:'Free event',category:'Free events',location:'Fixture hall',date:'Fixture',description:'Fixture only',source:'Fixture',sourceUrl:url,
  startsAt:starts,expiresAt:ends,coordinates:null,pricing:'free'};

test('calendar actions authenticate first and accept only stable IDs and explicit vote values',async()=>{
  let reads=0,writes=0;
  const deps={session:async()=>null as string|null,listing:async()=>{reads++;return row;},write:async()=>{writes++;return {score:1,ownVote:1 as const,signedIn:true};}};
  await assert.rejects(processCalendarVote(id,1,deps,at),{message:'auth'});
  assert.equal(reads,0);assert.equal(writes,0);
  for(const [key,value] of [['calendar-invalid',1],[id,2],[id,{value:1,user_id:'someone-else'}],[id,'1']] as const){
    await assert.rejects(processCalendarVote(key,value,{...deps,session:async()=>'alice'},at),{message:'invalid'});
  }
  assert.equal(reads,0);assert.equal(writes,0);
});

test('calendar actions reload authoritative event data and reject removed, expired and PWYC entries',async()=>{
  let writes=0;
  for(const invalid of [null,{...row,pricing:'pwyc' as const},{...row,expiresAt:at.toISOString()},{...row,id:'wrong'},{...row,sourceUrl:null}]){
    await assert.rejects(processCalendarVote(id,1,{session:async()=>'alice',listing:async()=>invalid,write:async()=>{writes++;throw Error('must not write');}},at),{message:'ineligible'});
  }
  assert.equal(writes,0);
});

test('account selections survive repeated commands and refreshes without changing other accounts',async()=>{
  const votes=new Map<string,VoteValue>();
  const deps=(actor:string)=>({session:async()=>actor,listing:async()=>row,write:async(verified:FeedListing,value:VoteValue)=>{
    assert.equal(verified,row);
    if(value===0)votes.delete(actor);else votes.set(actor,value);
    return {score:[...votes.values()].reduce<number>((sum,v)=>sum+v,0),ownVote:votes.get(actor)??0,signedIn:true};
  }});
  assert.equal((await processCalendarVote(id,1,deps('alice'),at)).score,1);
  assert.equal((await processCalendarVote(id,1,deps('alice'),at)).score,1);
  assert.equal((await processCalendarVote(id,-1,deps('bob'),at)).score,0);
  assert.equal((await processCalendarVote(id,-1,deps('alice'),at)).score,-2);
  assert.equal((await processCalendarVote(id,0,deps('alice'),at)).score,-1);
  assert.equal((await processCalendarVote(id,0,deps('alice'),at)).score,-1);
});

test('all free feed categories have voting, while sponsor IDs, PWYC and expired cards do not',()=>{
  for(const category of ['Food & drink','Merch','Supplies','Free events']){
    const listing={...row,category};assert.ok(hasFeedVoting(listing,at.getTime()));
  }
  for(const patch of [{id:'sponsor-123'},{pricing:'pwyc' as const},{expiresAt:at.toISOString()},{expiresAt:'invalid'}])assert.equal(hasFeedVoting({...row,...patch},at.getTime()),false);
  assert.ok(isCalendarVoteId(id));
  assert.equal(calendarListingId('laurier',url,starts,ends),id);
  assert.notEqual(calendarListingId('laurier',url,starts,'2027-01-05T18:00:00.000Z'),id);
});

test('storage failures cannot produce a fabricated confirmed vote',async()=>{
  await assert.rejects(processCalendarVote(id,1,{session:async()=>'alice',listing:async()=>row,write:async()=>{throw new VoteError('unavailable');}},at),{message:'unavailable'});
});
