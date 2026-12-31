import {test,before,after} from 'node:test';
import {createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {publicListing,type CommunityListing} from '../lib/community.ts';
import {handleTypeform,processReview} from '../lib/submissions.ts';
import {processVote,decodeVote} from '../lib/votes.ts';
import {submissionFields,typeformFixture} from './fixtures/typeform.ts';
import {PUBLIC_LISTING_COLUMNS} from '../lib/community-columns.ts';
import {fixture,recurring} from './fixtures/community.ts';
import {calendarListingId} from '../lib/calendars/identity.ts';

// Actual PostgreSQL in memory; minimal Auth schema replaces the external service.
// This file never loads .env, opens a network connection or runs activation SQL.
const db=new PGlite();
before(async()=>{
  await db.exec("create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email text);");
  await db.exec("create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;");
  const files=(await readdir(new URL('../supabase/migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort();
  for(const file of files){
    try{await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));}
    catch(error){throw new Error('Migration failed: '+file,{cause:error});}
  }
});
after(async()=>{await db.close();});

test('website food remains private until admin approval; direct RPC cannot publish or read contacts',async()=>{
  const admin='79000000-0000-4000-8000-000000000001';
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));
  const fields={...submissionFields,start_date:day,end_date:day};
  try{
    await db.exec('begin;');
    await db.query('insert into auth.users(id,email) values($1,$2)',[admin,'website-admin@example.com']);
    await db.query('insert into public.listing_admins(user_id) values($1)',[admin]);
    await db.exec('set local role anon;');
    for(let retry=0;retry<2;retry++)await db.query('select public.submit_website_food($1::jsonb)',[JSON.stringify({...fields,status:'approved',publication_status:'published'})]);
    await db.exec('savepoint denied_read;');
    await assert.rejects(()=>db.query('select fields from public.listing_submissions'));
    await db.exec('rollback to denied_read;');
    for(const invalid of [{...fields,pricing:'pwyc'},{...fields,category:'merch'},{...fields,requires_purchase:true},{...fields,title:''},{...fields,end_date:'2000-01-01'},{...fields,source_link:'javascript:alert(1)'}]){
      await db.exec('savepoint invalid_food;');
      await assert.rejects(()=>db.query('select public.submit_website_food($1::jsonb)',[JSON.stringify(invalid)]));
      await db.exec('rollback to invalid_food;');
    }
    await db.exec('reset role;');
    const inbox=await db.query<{id:string;status:string;fields:Record<string,unknown>;original_fields:Record<string,unknown>}>('select id,status,fields,original_fields from public.listing_submissions where origin=\'website\'');
    assert.equal(inbox.rows.length,1);
    const row=inbox.rows[0];
    assert.equal(row.status,'pending');
    assert.equal(row.fields.publication_status,undefined);
    assert.equal(row.original_fields.private_contact,undefined);
    assert.equal((await db.query('select id from public.community_listings')).rows.length,0);
    const form=new FormData();
    for(const [key,value] of Object.entries(fields))if(typeof value==='string')form.set(key,value);
    for(const [key,value] of Object.entries({target:'submission',id:row.id,version:'0',action:'approve',confirmed:'on',availability:'unknown'}))form.set(key,value);
    await db.exec('set local role authenticated;');
    await db.query("select set_config('request.jwt.claim.sub',$1,true)",[admin]);
    await processReview(form,async()=>async c=>{await db.query('select public.moderate_listing($1,$2,$3,$4,$5::jsonb,$6,$7)',[c.target,c.id,c.version,c.action,JSON.stringify(c.row),c.note,c.confirmed]);});
    await db.exec('set local role anon;');
    const published=await db.query<{title:string}>('select title from public.community_listings');
    assert.equal(published.rows[0].title,fields.title);
  }finally{await db.exec('rollback;reset role;');}
});

test('regional and organizer-post ballot identities keep scoped summaries and reject mismatched hosts',async()=>{
  const starts='2027-01-03T17:00:00.000Z',ends='2027-01-03T19:00:00.000Z';
  for(const [provider,url] of [['region','https://explorewaterloo.ca/event/fixture-only/'],['discovery','https://www.instagram.com/p/fixture-only/']] as const){
    const id=calendarListingId(provider,url,starts,ends);
    const valid=await db.query<{ok:boolean}>('select public.calendar_vote_reference_valid($1,$2,$3,$4) as ok',[id,url,starts,ends]);
    assert.equal(valid.rows[0].ok,true);
    const mismatch=await db.query<{ok:boolean}>('select public.calendar_vote_reference_valid($1,$2,$3,$4) as ok',[id,'https://wrong.example/event',starts,ends]);
    assert.equal(mismatch.rows[0].ok,false);
    await db.exec('begin;set local role anon;');
    try{const summary=await db.query<{listing_id:string;score:number|string}>('select * from public.calendar_vote_summary($1::text[])',[[id]]);assert.equal(summary.rows[0].listing_id,id);assert.equal(Number(summary.rows[0].score),0);}
    finally{await db.exec('rollback;reset role;');}
  }
});

test('calendar ballots persist in PostgreSQL with private account rows, exact identity binding and expiry checks',async()=>{
  const alice='74000000-0000-4000-8000-000000000001',bob='74000000-0000-4000-8000-000000000002';
  const url='https://events.wlu.ca/2027/jan/vote-fixture.html';
  const starts=new Date(Date.now()+3600000).toISOString(),ends=new Date(Date.now()+7200000).toISOString();
  const id=calendarListingId('laurier',url,starts,ends);
  const claim=async(actor:string)=>{await db.exec('set local role authenticated;');await db.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);};
  const cast=async(value:number,key=id,source=url,start=starts,end=ends)=>{
    const result=await db.query('select * from public.set_calendar_vote($1,$2,$3::timestamptz,$4::timestamptz,$5::smallint)',[key,source,start,end,value]);
    return decodeVote(result.rows[0],true);
  };
  const denied=async(work:()=>Promise<unknown>)=>{
    await db.exec('savepoint denied_calendar_vote;');
    await assert.rejects(work());
    await db.exec('rollback to savepoint denied_calendar_vote;');
  };
  try{
    await db.exec('begin;');
    await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)',[alice,'calendar-alice@example.com',bob,'calendar-bob@example.com']);
    await claim(alice);
    assert.deepEqual(await cast(1),{score:1,ownVote:1,signedIn:true});
    assert.equal((await cast(1)).score,1);
    await claim(bob);assert.equal((await cast(-1)).score,0);
    await claim(alice);assert.equal((await cast(-1)).score,-2);
    assert.deepEqual(await cast(0),{score:-1,ownVote:0,signedIn:true});
    assert.equal((await cast(0)).score,-1);
    await denied(()=>db.query('select * from public.calendar_votes'));
    await denied(()=>cast(2));
    // Changing event expiry or source cannot mutate the existing poll identity.
    await denied(()=>cast(1,id,url,starts,new Date(Date.parse(ends)+86400000).toISOString()));
    await denied(()=>cast(1,id,'https://unregistered.example/event',starts,ends));
    const pastStart=new Date(Date.now()-7200000).toISOString(),pastEnd=new Date(Date.now()-3600000).toISOString();
    const pastId=calendarListingId('laurier',url,pastStart,pastEnd);
    await denied(()=>cast(1,pastId,url,pastStart,pastEnd));
    await claim('');await denied(()=>cast(1));
    await db.exec("set local role anon;select set_config('request.jwt.claim.sub','',true);");
    await denied(()=>cast(1));
    const publicScore=await db.query<{listing_id:string;score:number;own_vote:number}>('select * from public.calendar_vote_summary($1::text[])',[[id]]);
    assert.equal(Number((publicScore.rows[0] as {score:unknown}).score),-1);
    assert.equal(Number((publicScore.rows[0] as {own_vote:unknown}).own_vote),0);
    assert.deepEqual(Object.keys(publicScore.rows[0]).sort(),['listing_id','own_vote','score']);
    await db.exec('commit;begin;');
    await claim(bob);
    const refreshed=await db.query('select * from public.calendar_vote_summary($1::text[])',[[id]]);
    assert.deepEqual(decodeVote(refreshed.rows[0],true),{score:-1,ownVote:-1,signedIn:true});
    await db.exec('reset role;');
    assert.equal((await db.query('select user_id from public.calendar_votes where listing_id=$1',[id])).rows.length,1);
  }finally{
    await db.exec('rollback;reset role;');
    await db.query('delete from auth.users where id=any($1::uuid[])',[[alice,bob]]);
  }
});
for(const file of ['listing_visibility.sql','submission_moderation.sql','community_votes.sql','daily_imports.sql','sponsor_offers.sql','sponsor_images.sql','review_regressions.sql','listing_expiry.sql']){
  test('PostgreSQL transaction: '+file,async()=>{
    try{await db.exec(await readFile(new URL('../supabase/tests/'+file,import.meta.url),'utf8'));}
    finally{await db.exec('rollback; reset role;');}
  });
}
test('signed delivery → private pending → approval → persisted account votes → unpublish uses actual SQL',async()=>{
  const admin='70000000-0000-4000-8000-000000000001',member='70000000-0000-4000-8000-000000000002';
  const claim=async(actor:string)=>db.exec("set local role authenticated;select set_config('request.jwt.claim.sub','"+actor+"',true);");
  const publicPost=async(id:string)=>{
    const result=await db.query<{row:CommunityListing}>('select to_jsonb(l) as row from (select '+PUBLIC_LISTING_COLUMNS+' from public.community_listings where id=$1) l',[id]);
    return result.rows[0]?publicListing({...result.rows[0].row,source_record_id:null}):null;
  };
  const review=async(form:FormData)=>processReview(form,async()=>{
    const role=await db.query<{allowed:boolean}>('select public.is_listing_admin() as allowed');
    if(!role.rows[0].allowed)throw Error('Non-admin');
    return async c=>{await db.query('select public.moderate_listing($1,$2,$3,$4,$5::jsonb,$6,$7)',[c.target,c.id,c.version,c.action,JSON.stringify(c.row),c.note,c.confirmed]);};
  });
  const vote=(id:string,value:number)=>processVote(id,value,{
    session:async()=>{const r=await db.query<{actor:string}>('select auth.uid() as actor');return r.rows[0].actor;},
    listing:publicPost,
    write:async(id,value)=>{const r=await db.query('select * from public.set_community_vote($1,$2::smallint)',[id,value]);return decodeVote(r.rows[0],true);},
  });
  try{
    await db.exec('begin;');
    await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)',[admin,'flow-admin@example.com',member,'flow-member@example.com']);
    await db.query('insert into public.listing_admins(user_id) values($1)',[admin]);
    await db.exec("insert into public.listing_ingest_keys values('typeform',encode(sha256(convert_to('flow-ingest-token','UTF8')),'hex'));set local role anon;");
    const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));
    const fields={...submissionFields,start_date:day,end_date:day},payload=typeformFixture();
    for(const answer of payload.form_response.answers)if(answer.field.ref==='start_date'||answer.field.ref==='end_date')Object.assign(answer,{text:day});
    payload.form_response.submitted_at=new Date().toISOString();
    const raw=JSON.stringify(payload),secret='fixture-signing-secret';
    for(let delivery=0;delivery<2;delivery++){
      const response=await handleTypeform(new Request('https://local.invalid/api/webhooks/typeform',{method:'POST',body:raw,headers:{'typeform-signature':'sha256='+createHmac('sha256',secret).update(raw).digest('base64')}}),
        {formId:'fixture-form',secret,mapping:{}},async submission=>{
          await db.query('select public.receive_listing_submission($1,$2,$3::jsonb,$4::jsonb)',['flow-ingest-token',submission.key,JSON.stringify(submission.fields),JSON.stringify(submission.provenance)]);
        });
      assert.equal(response.status,200);
    }
    assert.equal((await db.query('select id from public.community_listings')).rows.length,0);
    await claim(admin);
    const pending=await db.query<{id:string}>('select id from public.listing_submissions');
    assert.equal(pending.rows.length,1);
    const form=new FormData();
    for(const [key,value] of Object.entries(fields))if(typeof value==='string')form.set(key,value);
    for(const [key,value] of Object.entries({target:'submission',id:pending.rows[0].id,version:'0',action:'approve',confirmed:'on',availability:'unknown',source_record_id:'fixture-form:PRIVATE-RAW-RESPONSE'}))form.set(key,value);
    await review(form);
    const approved=await db.query<{listing_id:string}>('select listing_id from public.listing_submissions');
    const id=approved.rows[0].listing_id;
    await db.exec('set local role anon;');
    assert.ok(await publicPost(id));
    assert.doesNotMatch(JSON.stringify(await publicPost(id)),/private@example|PRIVATE-RAW/);
    await claim(member);
    assert.equal((await vote(id,1)).score,1);
    assert.equal((await vote(id,1)).score,1);
    await claim(admin);
    assert.equal((await vote(id,-1)).score,0);
    assert.equal((await vote(id,0)).score,1);
    await db.exec('commit;');
    // Reload a serialized PostgreSQL data directory, rather than a fake repository.
    const reopened=new PGlite({loadDataDir:await db.dumpDataDir()});
    try{
      await reopened.exec("set role authenticated;set request.jwt.claim.sub='"+member+"';");
      const persisted=await reopened.query('select * from public.community_vote_summary(array[$1::uuid])',[id]);
      assert.equal(decodeVote(persisted.rows[0],true).ownVote,1);
      assert.equal(decodeVote(persisted.rows[0],true).score,1);
    }finally{await reopened.close();}
    await db.exec('begin;');await claim(admin);
    const unpublish=new FormData();
    for(const [key,value] of Object.entries({target:'listing',id,version:'1',action:'unpublish',internal_note:'Fixture unpublish'}))unpublish.set(key,value);
    await review(unpublish);await db.exec('commit;begin;set local role anon;');
    assert.equal(await publicPost(id),null);
    await claim(member);
    await assert.rejects(vote(id,1));
  }finally{await db.exec('rollback;reset role;');}
});
test('SQL and application occurrence visibility agree across schedules, closures and clock changes',async()=>{
  const cases=[
    {row:fixture(),at:'2026-12-21T16:00:00Z'},
    {row:fixture({pricing_type:'pwyc'}),at:'2026-12-21T16:00:00Z'},
    {row:fixture({publication_status:'draft'}),at:'2026-12-21T16:00:00Z'},
    {row:recurring({recurrence:{frequency:'daily',start_date:'2026-12-01',end_date:'2026-12-20',start_time:'10:00',end_time:'11:00',excluded_dates:[],closures:[]}}),at:'2026-12-21T16:00:00Z'},
    ...['2027-03-14T06:00:00Z','2027-11-07T05:45:00Z','2027-11-07T07:30:00Z'].flatMap(at=>
      ['01:30','02:30','10:30'].map(start_time=>({row:recurring({recurrence:{frequency:'daily' as const,start_date:'2026-01-01',end_date:'2027-12-31',start_time,end_time:'03:30',excluded_dates:[],closures:[]}}),at}))),
    {row:recurring({recurrence:{frequency:'weekdays',start_date:'2026-01-01',end_date:'2027-12-31',start_time:'10:30',end_time:'14:00',excluded_dates:[],closures:[{start:'2026-12-01',end:'2027-12-31'}]}}),at:'2026-12-21T16:00:00Z'},
  ];
  for(const {row,at} of cases){
    const result=await db.query<{visible:boolean}>('select public.community_listing_visible(jsonb_populate_record(null::public.community_listings,$1::jsonb),$2::timestamptz) as visible',[JSON.stringify(row),at]);
    assert.equal(result.rows[0].visible,!!publicListing(row,new Date(at)),at+' '+JSON.stringify(row.recurrence));
  }
});
