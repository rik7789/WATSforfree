import ListingsFeed from '@/components/ListingsFeed';
import type { Listing } from '@/lib/listings';

const listings: Listing[] = [
  {id:'fixture-food',title:'Fixture coffee',event:'Fixture coffee break',category:'Food',location:'SLC, University of Waterloo',date:'Fixture only',description:'Map integration fixture',source:'Fixture',sourceUrl:'https://example.com/coffee'},
  {id:'fixture-supplies',title:'Fixture notebooks',event:'Fixture supplies pickup',category:'Supplies',location:'Davis Centre, University of Waterloo',date:'Fixture only',description:'Map integration fixture',source:'Fixture',sourceUrl:null},
];

export default function Preview() {
  return <ListingsFeed email="fixture@example.com" listings={listings} />;
}
