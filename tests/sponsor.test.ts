import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSponsorPage} from '../lib/sponsor/public-page.ts';
import {visibleSponsorOffers,reconcileSponsorOffers,validateManualOffers,statedDates,type StoredSponsorOffer,type SponsorSnapshot} from '../lib/sponsor/core.ts';
import {refreshSponsor,type SponsorStore} from '../lib/sponsor/refresh.ts';
import {sponsorHTML,sponsorScript,fixtureOffer} from './fixtures/sponsor.ts';
import {sponsorImage,sponsorImageURL} from '../lib/sponsor/images.ts';
const at=new Date('2026-12-21T16:00:00Z');
const parsed=(offers:unknown[])=>parseSponsorPage(sponsorHTML,sponsorScript(offers),at);

test('selected sponsor images preserve alt text and only use official campaign assets',()=>{
  const offer=parsed([fixtureOffer({image:'/images/student-offers/meal.jpg',imageAlt:'A student meal'})]).offers[0];
  assert.equal(offer.image_source,'https://chefoncalldelivery.com/images/student-offers/meal.jpg');
  assert.equal(offer.image_alt,'A student meal');
  for(const url of ['javascript:alert(1)','https://other.example/photo.jpg','http://chefoncalldelivery.com/images/student-offers/meal.jpg',
    'https://chefoncalldelivery.com@evil.example/images/student-offers/meal.jpg','/private/meal.jpg'])assert.equal(sponsorImageURL(url),undefined);
  assert.throws(()=>sponsorImage(Buffer.from('<html>not an image</html>')));
  assert.throws(()=>sponsorImage(Buffer.alloc(1_500_001)));
});

test('refresh copies current photos once, persists content IDs, and publishes text if a photo fails',async()=>{
  const image=sponsorImage(Buffer.from([255,216,255,0,0,0,0,0,0,0,0,0]));
  const offers=[fixtureOffer({image:'/images/student-offers/meal.jpg',imageAlt:'Meal'}),fixtureOffer({term:'second',image:'/images/student-offers/meal.jpg'})];
  let saved:SponsorSnapshot|null=null,fetches=0,uploads=0;
  const store:SponsorStore={claim:async()=>({state:'claimed',runId:'run',lease:'lease'}),
    finish:async(_run,_lease,snapshot)=>{saved=snapshot;return {state:'finished'};}};
  const fetcher=async(url:string)=>url.endsWith('.js')?sponsorScript(offers):sponsorHTML;
  await refreshSponsor(store,fetcher,'test',at,{fetch:async()=>{fetches++;return Buffer.from(image.body_base64,'base64');},
    save:async(run,lease,copied)=>{assert.equal(run,'run');assert.equal(lease,'lease');assert.deepEqual(copied,image);uploads++;}});
  assert.equal(fetches,1);assert.equal(uploads,1);
  const snapshot=saved as SponsorSnapshot|null;
  assert.equal(snapshot?.offers[0].image_id,image.id);assert.equal(snapshot?.offers[1].image_id,image.id);
  assert.doesNotMatch(JSON.stringify(snapshot),/image_source|body_base64|SYNTHETIC/);
  await refreshSponsor(store,fetcher,'test',at,{fetch:async()=>{throw Error('unavailable');},save:async()=>{throw Error('should not upload');}});
  const fallback=saved as SponsorSnapshot|null;
  assert.equal(fallback?.offers.length,2);assert.equal(fallback?.offers[0].image_id,null);
});
test('only the displayed Waterloo campaign is normalized; codes never enter stored/public fields',()=>{
  const snapshot=parsed([fixtureOffer(),fixtureOffer({term:'second',title:'Fixture second'})]);
  assert.equal(snapshot.offers.length,2);assert.match(snapshot.offers[0].terms,/\$10 purchase/);
  assert.match(snapshot.offers[0].conditions,/Student ID/);
  assert.doesNotMatch(JSON.stringify(snapshot),/SYNTHETIC|code/);
  assert.equal(snapshot.offers[0].valid_until,'2027-01-01T05:00:00.000Z');
  assert.equal(parseSponsorPage(sponsorHTML,sponsorScript([fixtureOffer()]),new Date('2027-01-02T10:00:00Z')).offers.length,0);
});
test('two offers changing to one updates terms and retires only removed records; new offers are added',()=>{
  const first=reconcileSponsorOffers([],parsed([fixtureOffer(),fixtureOffer({term:'second',title:'Fixture second'})]),at);
  const second=reconcileSponsorOffers(first.rows,parsed([fixtureOffer({copy:'Save $3 with a $12 purchase.'})]),at);
  assert.equal(visibleSponsorOffers(second.rows,true,at).length,1);
  assert.match(visibleSponsorOffers(second.rows,true,at)[0].terms,/\$12 purchase/);
  assert.equal(second.rows.filter(o=>!o.active).length,1);
  const third=reconcileSponsorOffers(second.rows,parsed([fixtureOffer(),fixtureOffer({term:'new',title:'Fixture new'})]),at);
  assert.equal(visibleSponsorOffers(third.rows,true,at).length,2);
});
test('expired and removed deals retire after reliable snapshots; confirmed empty differs from failure',()=>{
  const first=reconcileSponsorOffers([],parsed([fixtureOffer()]),at);
  const empty=reconcileSponsorOffers(first.rows,parsed([]),at);
  assert.equal(empty.healthy,true);assert.equal(visibleSponsorOffers(empty.rows,true,at).length,0);assert.equal(empty.rows[0].active,false);
  const failed=reconcileSponsorOffers(first.rows,null,at);
  assert.equal(failed.rows[0].active,true);assert.equal(visibleSponsorOffers(failed.rows,failed.healthy,at).length,0);
  assert.equal(parsed([fixtureOffer({fine:'Valid December 1–20, 2026.'})]).offers.length,0);
});
test('freshness caps manual and automatic snapshots; future starts and expired dates stay hidden',()=>{
  const current=reconcileSponsorOffers([],parsed([fixtureOffer()]),at);
  assert.equal(visibleSponsorOffers(current.rows,true,new Date('2026-12-22T23:00:00Z')).length,0);
  const future={...current.rows[0],valid_from:'2026-12-22T15:00:00Z'};
  assert.equal(visibleSponsorOffers([future],true,at).length,0);
  assert.equal(visibleSponsorOffers([{...current.rows[0],valid_until:at.toISOString()}],true,at).length,0);
  assert.equal(statedDates('Valid March 1–31, 2027.').valid_until,'2027-04-01T04:00:00.000Z');
  assert.throws(()=>statedDates('Valid December 1 until further notice, 2026.'));
});
test('source changes fail closed without executing calls or accepting partial/blank offers',()=>{
  assert.throws(()=>parseSponsorPage('',sponsorScript([]),at));
  assert.throws(()=>parsed([fixtureOffer({title:''})]));
  assert.throws(()=>parsed([fixtureOffer(),fixtureOffer()]));
  const attack=sponsorScript([fixtureOffer()]).replace('var available=','process.exit();var available=');
  assert.throws(()=>parseSponsorPage(sponsorHTML,attack,at));
  assert.throws(()=>parseSponsorPage(sponsorHTML,sponsorScript([fixtureOffer()]).replace('function select(search){','function select(search){return "western";'),at));
  assert.throws(()=>parseSponsorPage(sponsorHTML,sponsorScript([fixtureOffer()]).replace('var api=','markets.waterloo.offers=[];var api='),at));
  const extra=[fixtureOffer(),fixtureOffer({term:'two'}),fixtureOffer({term:'not-displayed',title:'UNRENDERED'})];
  assert.equal(parsed(extra).offers.length,2);assert.doesNotMatch(JSON.stringify(parsed(extra)),/UNRENDERED/);
});
test('manual verification rejects extra/code fields, expired dates and duplicate IDs',()=>{
  const manual={id:'manual-fixture',title:'Fixture',terms:'Save $2',conditions:'$10 purchase, student ID',valid_from:null,valid_until:null};
  assert.equal(validateManualOffers([manual],at).length,1);
  assert.throws(()=>validateManualOffers([{...manual,code:'NEVER'}],at));
  assert.throws(()=>validateManualOffers([{...manual,valid_until:'2026-01-01T00:00:00Z'}],at));
  assert.throws(()=>validateManualOffers([manual,manual],at));
});
test('refreshes commit reliable snapshots, hide on failure, and do not fetch during overlap/duplicate/manual states',async()=>{
  let rows:StoredSponsorOffer[]=[],healthy=false,fetches=0;
  let claimState='claimed',fail=false;
  const store:SponsorStore={
    claim:async()=>({state:claimState,runId:'fixture-run',lease:'fixture-lease'}),
    finish:async(_run,_lease,snapshot:SponsorSnapshot|null,failure)=>{
      const next=reconcileSponsorOffers(rows,snapshot,at);rows=next.rows;healthy=next.healthy;
      return {state:failure?'failed':'finished'};
    },
  };
  const fetcher=async(url:string)=>{fetches++;if(fail)throw Error('network_failure');return url.endsWith('.js')?sponsorScript([fixtureOffer()]):sponsorHTML;};
  assert.equal((await refreshSponsor(store,fetcher,'fixture-job',at)).state,'finished');assert.equal(visibleSponsorOffers(rows,healthy,at).length,1);
  for(const state of ['overlap','duplicate','manual','unapproved']){claimState=state;const before=fetches;assert.equal((await refreshSponsor(store,fetcher,'fixture-job',at)).state,state);assert.equal(fetches,before);}
  claimState='claimed';fail=true;assert.equal((await refreshSponsor(store,fetcher,'fixture-job',at)).state,'failed');assert.equal(visibleSponsorOffers(rows,healthy,at).length,0);
});
