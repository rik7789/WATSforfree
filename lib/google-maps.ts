import type {ListingCoordinates} from './listings';

export function googleMapsUrl(location:string,coordinates?:ListingCoordinates|null):string|null {
  const validCoordinates=coordinates
    &&Number.isFinite(coordinates.latitude)&&Math.abs(coordinates.latitude)<=90
    &&Number.isFinite(coordinates.longitude)&&Math.abs(coordinates.longitude)<=180;
  const destination=validCoordinates
    ?`${coordinates.latitude},${coordinates.longitude}`:location.trim();
  return destination
    ?`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`:null;
}
