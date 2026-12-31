"use client";

import { useEffect, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import type { Listing, ListingCoordinates } from "@/lib/listings";
import {MAP_CATEGORIES,mapCategory,categoryIcon} from '@/lib/map-category';
import {listingBenefitTags} from '@/lib/listing-tags';
import {googleMapsUrl} from '@/lib/google-maps';

interface MappedListing extends Listing {
  coordinates: ListingCoordinates;
  pricing?:'free'|'pwyc';
  freeFood?:boolean;
  freeEvent?:boolean;
}

interface ListingsMapProps {
  listings: MappedListing[];
  userLocation: ListingCoordinates | null;
}

export default function ListingsMap({
  listings,
  userLocation,
}: ListingsMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerLayerRef = useRef<LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const [mapError, setMapError] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    import("leaflet")
      .then((leaflet) => {
        if (isCancelled || !containerRef.current) {
          return;
        }

        const map = leaflet
          .map(containerRef.current, { scrollWheelZoom: false })
          .setView([43.4702, -80.5452], 13);
        const markerLayer = leaflet.layerGroup().addTo(map);
        leafletRef.current = leaflet;
        mapRef.current = map;
        markerLayerRef.current = markerLayer;
        setMapError(false);
        leaflet
          .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19,
          })
          .addTo(map);
        setMapReady(true);
      })
      .catch((error: unknown) => {
        console.error("Unable to load the event map.", error);
        if (!isCancelled) {
          setMapError(true);
        }
      });

    return () => {
      isCancelled = true;
      markerLayerRef.current?.remove();
      mapRef.current?.remove();
      markerLayerRef.current = null;
      mapRef.current = null;
      leafletRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const markerLayer = markerLayerRef.current;
    const leaflet = leafletRef.current;

    if (!mapReady || !map || !markerLayer || !leaflet) {
      return;
    }

    markerLayer.clearLayers();
    const markers = new Map<string, MappedListing[]>();
    for (const listing of listings) {
      const key = `${listing.coordinates.latitude},${listing.coordinates.longitude}`;
      markers.set(key, [...(markers.get(key) ?? []), listing]);
    }

    const bounds: [number, number][] = [];
    for (const group of markers.values()) {
      const { latitude, longitude } = group[0].coordinates;
      bounds.push([latitude, longitude]);

      const popup = document.createElement("div");
      popup.className='event-map-card';
      const heading = document.createElement("h3");
      heading.className='event-map-location';
      heading.textContent = group[0].location;
      popup.append(heading);

      for (const listing of group) {
        const item = document.createElement("div");
        item.className = "event-map-item";
        const category=mapCategory(listing.category);
        const badge=document.createElement('span');
        badge.className=`event-map-category event-map-category-${category}`;
        badge.innerHTML=categoryIcon(category);
        badge.append(document.createTextNode(listing.category==='Free events'?'Free event':MAP_CATEGORIES[category].label));
        const badges=document.createElement('div');badges.className='event-map-badges';badges.append(badge);
        for(const label of listingBenefitTags(listing).filter(tag=>!(tag==='Free event'&&listing.category==='Free events'))){
          const benefit=document.createElement('span');
          benefit.className=`event-map-category ${label==='Free food'?'event-map-free-food':''}`;
          benefit.textContent=label;badges.append(benefit);
        }
        item.append(badges);
        const title = document.createElement("strong");
        title.className='event-map-title';
        title.textContent = listing.event;
        item.append(title);
        const date=document.createElement('p');
        date.className='event-map-date';date.textContent=listing.date;item.append(date);
        const description=document.createElement('p');
        description.className='event-map-description';description.textContent=listing.title;item.append(description);
        const actions=document.createElement('div');actions.className='event-map-actions';

        if (listing.sourceUrl) {
          const details = document.createElement("a");
          details.href = listing.sourceUrl;
          details.target = "_blank";
          details.rel = "noopener noreferrer";
          details.className = "event-map-primary";
          details.textContent = "Event details";
          actions.append(details);
        }

        const directions = document.createElement("a");
        directions.href = googleMapsUrl(listing.location,listing.coordinates)!;
        directions.target = "_blank";
        directions.rel = "noopener noreferrer";
        directions.className = "event-map-directions";
        directions.textContent = "Open in Google Maps";
        actions.append(directions);
        item.append(actions);
        popup.append(item);
      }

      const categories=[...new Set(group.map(listing=>mapCategory(listing.category)))];
      const label=categories.map(category=>MAP_CATEGORIES[category].label).join(', ');
      leaflet
        .marker([latitude, longitude], {
          title:`${label}: ${group.length} ${group.length===1?'listing':'listings'}`,
          alt:`${label}: ${group.length} ${group.length===1?'listing':'listings'}`,
          icon: leaflet.divIcon({
            className: `listing-map-pin listing-map-pin-${categories[0]}`,
            html: `<div class="listing-map-pin-body">${categories.map(category=>`<span class="listing-map-symbol">${categoryIcon(category)}</span>`).join('')}${group.length>1?`<b class="listing-map-count">${group.length}</b>`:''}</div>`,
            iconSize: [44+Math.max(0,categories.length-1)*20, 44],
            iconAnchor: [22+Math.max(0,categories.length-1)*10, 44],
            popupAnchor:[0,-40],
          }),
        })
        .bindPopup(popup,{className:'event-map-popup',maxWidth:280,minWidth:220})
        .addTo(markerLayer);
    }

    if (userLocation) {
      const userPoint: [number, number] = [
        userLocation.latitude,
        userLocation.longitude,
      ];
      leaflet
        .circleMarker(userPoint, {
          radius: 8,
          color: "#ffffff",
          weight: 3,
          fillColor: "#2563eb",
          fillOpacity: 1,
        })
        .bindPopup("Your location (only visible in your browser)",{className:'event-map-popup'})
        .addTo(markerLayer);
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    }

    const invalidateSizeTimeout = window.setTimeout(
      () => map.invalidateSize(),
      0
    );

    return () => window.clearTimeout(invalidateSizeTimeout);
  }, [listings, mapReady, userLocation]);

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-300" aria-label="Map pin categories">
        {Object.entries(MAP_CATEGORIES).map(([key,value])=><span key={key} className="inline-flex items-center gap-2">
          <svg className="h-4 w-4 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={value.path}/></svg>{value.label}
        </span>)}
      </div>
      <div
        ref={containerRef}
        className="h-[320px] w-full overflow-hidden rounded-2xl sm:h-[400px]"
        role="region"
        aria-label="Map of event locations"
      />
      {mapError && (
        <p role="alert" className="mt-3 text-sm text-rose-300">
          The event map could not be loaded. Event listings and Google Maps
          directions are still available below.
        </p>
      )}
    </>
  );
}
