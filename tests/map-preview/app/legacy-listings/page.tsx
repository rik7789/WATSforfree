import ListingsFeed from '@/components/ListingsFeed';
import type { FeedListing } from '@/lib/listing-feed';

const listings: FeedListing[] = [
  {id:'fixture-food',title:'Fixture coffee',event:'Fixture coffee break',category:'Food',location:'SLC, University of Waterloo',date:'Fixture only',description:'Map integration fixture',source:'Fixture',sourceUrl:'https://example.com/coffee',startsAt:'2099-01-01T05:00:00Z',expiresAt:'2099-01-02T05:00:00Z',coordinates:{latitude:43.4713308,longitude:-80.5454297}},
  {id:'fixture-supplies',title:'Fixture notebooks',event:'Fixture supplies pickup',category:'Supplies',location:'Davis Centre, University of Waterloo',date:'Fixture only',description:'Map integration fixture',source:'Fixture',sourceUrl:null,startsAt:'2099-01-01T05:00:00Z',expiresAt:'2099-01-02T05:00:00Z',coordinates:{latitude:43.4722101,longitude:-80.541051}},
];

export default async function Preview({searchParams}:{searchParams:Promise<{expireAt?:string}>}) {
  const {expireAt}=await searchParams;
  // Request-time fixture snapshot; the client receives the same timestamp.
  // eslint-disable-next-line react-hooks/purity
  const asOf=Date.now();
  const rows=expireAt&&Number.isFinite(Date.parse(expireAt))
    ? listings.map(row=>({...row,expiresAt:expireAt})):listings;
  return <ListingsFeed email="fixture@example.com" listings={rows} asOf={asOf} />;
}
