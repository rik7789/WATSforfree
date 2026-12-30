// Synthetic UI test repository only. PostgreSQL persistence and permissions are
// exercised separately by tests/database.test.ts. Production never imports this.
import {calendarListingId} from '../../../lib/calendars/identity';
import type {FeedListing} from '../../../lib/listing-feed';
import type {VoteSnapshot,VoteValue} from '../../../lib/votes';

const startsAt='2099-01-01T15:00:00.000Z',expiresAt='2099-01-01T18:00:00.000Z';
const sourceUrl='https://events.wlu.ca/fixture-only-vote.html';
export const previewCardIds=['10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003'];
export const voteFixtureRows:FeedListing[]=[
  {id:calendarListingId('laurier',sourceUrl,startsAt,expiresAt),title:'Free food',event:'Fixture calendar lunch',category:'Food & drink',location:'Fixture hall',description:'Synthetic calendar fixture',date:'Fixture only',source:'Fixture',sourceUrl,startsAt,expiresAt,pricing:'free',coordinates:null},
  {id:'11111111-1111-4111-8111-111111111111',title:'Free food',event:'Fixture community lunch',category:'Food & drink',location:'Fixture hall',description:'Synthetic community fixture',date:'Fixture only',source:'Fixture',sourceUrl:'https://example.com/test',startsAt,expiresAt,pricing:'free',coordinates:null},
  {id:'22222222-2222-4222-8222-222222222222',title:'Pay what you can',event:'Fixture PWYC lunch',category:'Food & drink',location:'Fixture hall',description:'Synthetic PWYC fixture',date:'Fixture only',source:'Fixture',sourceUrl:null,startsAt,expiresAt,pricing:'pwyc',coordinates:null},
];
const globalStore=globalThis as typeof globalThis&{__previewVotes?:Map<string,VoteValue>};
const votes=globalStore.__previewVotes??=new Map<string,VoteValue>();
export function fixtureVoteState(id:string,actor:string,room='default'):VoteSnapshot {
  const prefix=room+':'+id+':';
  return {score:[...votes].filter(([key])=>key.startsWith(prefix)).reduce((sum,[,value])=>sum+value,0),ownVote:votes.get(prefix+actor)??0,signedIn:actor!=='anonymous'};
}
export function writeFixtureVote(id:string,actor:string,value:VoteValue,room='default'):VoteSnapshot {
  if(actor==='failed')throw Error('Synthetic write failure');
  const key=room+':'+id+':'+actor;
  if(value===0)votes.delete(key);else votes.set(key,value);
  return fixtureVoteState(id,actor,room);
}
