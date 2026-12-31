import {MapPin,ArrowUpRight} from 'lucide-react';
import type {ListingCoordinates} from '@/lib/listings';
import {googleMapsUrl} from '@/lib/google-maps';

export default function GoogleMapsButton({location,coordinates,title}:{location:string;coordinates?:ListingCoordinates|null;title:string}){
  const href=googleMapsUrl(location,coordinates);
  if(!href)return null;
  return <a href={href} target="_blank" rel="noopener noreferrer"
    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-amber-300/10 px-3 py-2 text-sm font-semibold text-amber-200 transition-colors hover:border-amber-300/60 hover:bg-amber-300/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400">
    <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
    Open in Google Maps
    <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />
    <span className="sr-only"> for {title} (opens in a new tab)</span>
  </a>;
}
