import ListingsFeed from '@/components/ListingsFeed';
import type { FeedListing } from '@/lib/listing-feed';
import type {StoredSponsorOffer} from '@/lib/sponsor/public';
import {voteFixtureRows,fixtureVoteState,previewCardIds} from '../../lib/vote-fixture';
import {fixtureVoteAction} from './vote-actions';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const listings: FeedListing[] = [
  {id:'fixture-food',title:'Fixture coffee',event:'Fixture coffee break',category:'Food',location:'SLC, University of Waterloo',date:'Fixture only',description:'Map integration fixture',source:'Fixture',sourceUrl:'https://example.com/coffee',startsAt:'2099-01-01T05:00:00Z',expiresAt:'2099-01-02T05:00:00Z',coordinates:{latitude:43.4713308,longitude:-80.5454297}},
  {id:'fixture-supplies',title:'Fixture notebooks',event:'Fixture supplies pickup',category:'Supplies',location:'Davis Centre, University of Waterloo',date:'Fixture only',description:'Map integration fixture',source:'Fixture',sourceUrl:null,startsAt:'2099-01-01T05:00:00Z',expiresAt:'2099-01-02T05:00:00Z',coordinates:{latitude:43.4722101,longitude:-80.541051}},
];

export default async function Preview({searchParams}:{searchParams:Promise<{expireAt?:string;features?:string;voting?:string;account?:string;deals?:string;room?:string;benefits?:string}>}) {
  const {expireAt,features,voting,account='alice',deals,room:requestedRoom,benefits}=await searchParams;
  const room=requestedRoom&&/^[a-z0-9-]{1,80}$/.test(requestedRoom)?requestedRoom:'default';
  // Request-time fixture snapshot; the client receives the same timestamp.
  // eslint-disable-next-line react-hooks/purity
  const asOf=Date.now();
  let rows=expireAt&&Number.isFinite(Date.parse(expireAt))
    ? listings.map(row=>({...row,expiresAt:expireAt})):listings;
  let sponsorOffers:StoredSponsorOffer[]=[];
  if(features==='true'){
    const time=(hours:number)=>new Date(asOf+hours*3600000).toISOString();
    rows=[
      {...listings[0],startsAt:time(1),expiresAt:time(2),dietaryTags:['halal','vegan'],campus:'waterloo',pricing:'free'},
      {...listings[1],startsAt:time(.5),expiresAt:time(4),dietaryTags:[],campus:'waterloo',pricing:'free'},
      {...listings[0],id:'fixture-kosher',event:'Fixture kosher lunch',title:'Fixture lunch',startsAt:time(2),expiresAt:time(3),dietaryTags:['kosher','vegetarian'],campus:'laurier',pricing:'free',location:'Fixture Laurier hall',coordinates:{latitude:43.473,longitude:-80.529}},
      {...listings[0],id:'fixture-pwyc',event:'Fixture PWYC meal',title:'Pay what you can',startsAt:time(3),expiresAt:time(5),dietaryTags:['vegetarian'],campus:'community',pricing:'pwyc',coordinates:null},
    ];
    sponsorOffers=[{id:'fixture-sponsor',title:'Fixture Chef On Call offer',terms:'Fixture discount with a purchase.',conditions:'Synthetic sponsor terms.',position:0,valid_from:null,valid_until:time(24),active:true,verified_at:time(-1),verified_until:time(24)}];
  }
  if(benefits==='true'){
    const time=(hours:number)=>new Date(asOf+hours*3600000).toISOString();
    rows=[
      {...listings[1],event:'A fixture free event',category:'Free events',title:'Free admission',startsAt:time(1),expiresAt:time(2),pricing:'free',freeEvent:true,freeFood:false},
      {...listings[0],event:'Z fixture food event',title:'Lunch provided',startsAt:time(3),expiresAt:time(4),pricing:'free',freeFood:true,freeEvent:true},
    ];
  }
  if(deals==='live'){
    try{sponsorOffers=JSON.parse(await readFile(resolve(process.cwd(),'tests/map-preview/.sponsor-assets/snapshot.json'),'utf8'));}
    catch{sponsorOffers=[];}
  }
  rows=rows.map(row=>({...row,id:row.id==='fixture-food'?previewCardIds[0]:row.id==='fixture-supplies'?previewCardIds[1]:row.id==='fixture-kosher'?previewCardIds[2]:row.id,pricing:row.pricing??'free'}));
  if(voting==='true')rows=voteFixtureRows;
  const voteStates=Object.fromEntries(rows.map(row=>[row.id,fixtureVoteState(row.id,account,room)]));
  return <ListingsFeed email="fixture@example.com" listings={rows} asOf={asOf} sponsorOffers={sponsorOffers} voteStates={voteStates}
    feedStatus={{checkedAt:new Date(asOf).toISOString(),sources:[{name:'Sample campus calendar',state:'updated',count:rows.length}]}}
    castVoteAction={fixtureVoteAction.bind(null,account,room)} />;
}
