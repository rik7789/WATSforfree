"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import EventImage from "@/components/EventImage";
import { signOut } from "@/app/actions/auth";
import ListingsMap from "@/components/ListingsMap";
import {nextFeedRefresh, type FeedListing} from "@/lib/listing-feed";
import SponsorSection from "@/components/SponsorSection";
import RegularPrograms from "@/components/RegularPrograms";
import GoogleMapsButton from "@/components/GoogleMapsButton";
import {APP_VERSION} from "@/constants/release";
import {listingBenefitTags} from '@/lib/listing-tags';
import VoteControl from "@/components/VoteControl";
import {hasFeedVoting,type VoteSnapshot} from "@/lib/votes";
import type {VoteResult} from "@/app/actions/votes";
import type {StoredSponsorOffer} from "@/lib/sponsor/public";
import type {ListingCoordinates} from "@/lib/listings";
import {DIETARY_OPTIONS,DEFAULT_FEED_PREFERENCES,selectFeedListings,dietaryLabel,listingDistance,formatDistance,type FeedPreferences} from "@/lib/listing-preferences";

interface ListingsFeedProps {
  email: string;
  listings: FeedListing[];
  asOf: number;
  refreshWarning?: boolean;
  sponsorOffers?: StoredSponsorOffer[];
  voteStates?: Record<string,VoteSnapshot>;
  castVoteAction?: (id:unknown,value:unknown)=>Promise<VoteResult>;
  feedStatus?:{checkedAt:string;sources:{name:string;state:string;count:number}[]};
}

const filters = [
  { id: "all", label: "All listings" },
  { id: "food", label: "Food & drink" },
  { id: "other", label: "Merch & supplies" },
  { id: "events", label: "Free events" },
] as const;

export default function ListingsFeed({ email, listings, asOf, refreshWarning=false, sponsorOffers=[], voteStates={}, castVoteAction,feedStatus }: ListingsFeedProps) {
  const router = useRouter();
  const [now, setNow] = useState(asOf);
  const [activeFilter, setActiveFilter] =
    useState<(typeof filters)[number]["id"]>("all");
  const [search, setSearch] = useState("");
  const [preferences,setPreferences]=useState(DEFAULT_FEED_PREFERENCES);
  const [userLocation,setUserLocation]=useState<ListingCoordinates|null>(null);
  const [locationState,setLocationState]=useState<'idle'|'loading'|'ready'|'failed'>('idle');

  function changePreference<K extends keyof FeedPreferences>(key:K,value:FeedPreferences[K]) {
    setPreferences(previous=>({...previous,[key]:value}));
  }
  function locate() {
    if(!navigator.geolocation){setLocationState('failed');return;}
    setLocationState('loading');
    navigator.geolocation.getCurrentPosition(({coords})=>{
      setUserLocation({latitude:coords.latitude,longitude:coords.longitude});
      setLocationState('ready');changePreference('sort','nearest');
    },()=>setLocationState('failed'),{enableHighAccuracy:false,maximumAge:300_000,timeout:10_000});
  }

  useEffect(() => {
    const refresh = () => {
      setNow(Date.now());
      router.refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const liveNow=Date.now();
    const crossedExpiry=listings.some(listing=>Date.parse(listing.expiresAt)>now&&Date.parse(listing.expiresAt)<=liveNow);
    const timer = window.setTimeout(refresh, crossedExpiry?1:nextFeedRefresh(listings, liveNow));
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [listings, now, router]);

  const visibleListings = useMemo(() => selectFeedListings(listings,
    {...preferences,category:activeFilter,search},now,userLocation),
    [activeFilter,listings,now,preferences,search,userLocation]);

  const mappedListings = useMemo(
    () => visibleListings.flatMap((listing) => listing.coordinates
      ? [{...listing, coordinates:listing.coordinates}] : []),
    [visibleListings]
  );

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-6 pb-16 pt-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/" aria-label="WATsForFree home" className="inline-flex items-center gap-3 text-xl font-bold text-amber-400">
            <Image src="/logo.png" alt="WATsForFree logo" width={40} height={40} className="h-10 w-10 object-contain" priority />
            <span>WAT<span className="font-serif text-slate-300">sForFree</span></span>
          </Link>
          <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-200">Version {APP_VERSION}</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <Link href="/submit" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 font-semibold text-slate-950 transition hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300"><span aria-hidden="true">+</span>Post free food</Link>
          <span className="hidden text-slate-400 sm:inline">{email}</span>
          <form action={signOut}>
            <button
              type="submit"
              className="rounded-full border border-white/10 px-4 py-2 text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300"
            >
              Log out
            </button>
          </form>
        </div>
      </header>

      <section className="py-12">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-amber-300">
          Waterloo Region
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
          Free stuff on campus
        </h1>
        <p className="mt-4 max-w-2xl text-slate-400">
          Find free food, events, supplies, and more. Check the organizer&apos;s
          page for the latest details before heading out.
        </p>
      </section>

      <RegularPrograms asOf={now} />
      <SponsorSection offers={sponsorOffers} embedded asOf={now} />

      <section aria-label="Free item listings">
        {feedStatus&&<details className="mb-5 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
          <summary className="cursor-pointer text-amber-200">Live sources · {feedStatus.sources.filter(source=>source.state==='updated').length}/{feedStatus.sources.length} available</summary>
          <p className="mt-3 text-xs text-slate-400">Checked {new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'short'}).format(new Date(feedStatus.checkedAt))} (Toronto). Overlapping events appear only once.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">{feedStatus.sources.map(source=><li key={source.name} className="flex flex-wrap justify-between gap-2"><span>{source.name}</span><span className={source.state==='updated'?'text-slate-400':'text-amber-200'}>{source.state==='updated'?`${source.count} eligible`:source.state==='partial'?'Partially refreshed':'Could not refresh'}</span></li>)}</ul>
        </details>}
        {refreshWarning && <p role="status" className="mb-5 text-sm text-amber-200">Some events could not be refreshed. Please check the event details before heading out.</p>}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2" aria-label="Listing categories">
            {filters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                aria-pressed={activeFilter === filter.id}
                className={`rounded-full border px-4 py-2 text-sm transition ${
                  activeFilter === filter.id
                    ? "border-amber-400 bg-amber-400 text-slate-950"
                    : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="listing-search">
            Search listings
          </label>
          <input
            id="listing-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search food, events, locations..."
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-amber-400 sm:max-w-sm"
          />
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="flex min-w-0 flex-col gap-2 text-sm text-slate-300">Dietary / religious options
            <select value={preferences.dietary} onChange={event=>changePreference('dietary',event.target.value as FeedPreferences['dietary'])} className="min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-[#18093E] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-amber-400">
              <option value="all">All dietary options</option>
              {DIETARY_OPTIONS.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
              <option value="unspecified">Not specified</option>
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-2 text-sm text-slate-300">Campus
            <select value={preferences.campus} onChange={event=>changePreference('campus',event.target.value as FeedPreferences['campus'])} className="min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-[#18093E] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-amber-400">
              <option value="all">All campuses</option><option value="waterloo">UWaterloo</option><option value="laurier">Wilfrid Laurier</option><option value="community">Local community</option>
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-2 text-sm text-slate-300">Price
            <select value={preferences.pricing} onChange={event=>changePreference('pricing',event.target.value as FeedPreferences['pricing'])} className="min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-[#18093E] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-amber-400">
              <option value="all">Free & pay what you can</option><option value="free">Free</option><option value="pwyc">Pay what you can</option>
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-2 text-sm text-slate-300">When
            <select value={preferences.when} onChange={event=>changePreference('when',event.target.value as FeedPreferences['when'])} className="min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-[#18093E] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-amber-400">
              <option value="all">All upcoming events</option><option value="today">Today</option><option value="week">Next 7 days</option>
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-2 text-sm text-slate-300">Sort listings
            <select value={preferences.sort} onChange={event=>changePreference('sort',event.target.value as FeedPreferences['sort'])} className="min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-[#18093E] px-3 py-2 text-white focus-visible:outline-2 focus-visible:outline-amber-400">
              <option value="soonest">Soonest first</option><option value="ending">Ending soon</option><option value="nearest" disabled={!userLocation}>Nearest to me</option><option value="name">Name A–Z</option>
            </select>
          </label>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">Dietary tags reflect organizer-stated options. Confirm ingredients, preparation and allergens with the organizer.</p>
        <p className="mt-2 text-xs text-amber-200">{preferences.sort==='soonest'?'Events are shown soonest first.':'You are viewing a custom sort. Choose Soonest first for chronological order.'}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <button type="button" onClick={locate} disabled={locationState==='loading'} className="min-h-11 rounded-full border border-amber-400/40 px-4 py-2 text-amber-200 hover:bg-amber-400/10 disabled:opacity-50">{locationState==='loading'?'Finding location…':'Use my location'}</button>
          {userLocation&&<button type="button" onClick={()=>{setUserLocation(null);setLocationState('idle');changePreference('sort','soonest');}} className="min-h-11 px-2 text-slate-300 underline">Clear location</button>}
          <button type="button" onClick={()=>{setPreferences(DEFAULT_FEED_PREFERENCES);setActiveFilter('all');setSearch('');}} className="min-h-11 px-2 text-slate-300 underline">Reset filters</button>
          {locationState==='failed'&&<span role="status" className="text-slate-400">Location unavailable. You can still sort by event time.</span>}
        </div>

        <section aria-labelledby="listing-map-heading" className="mt-8">
          <h2 id="listing-map-heading" className="mb-4 text-xl font-semibold text-white">
            Campus map
          </h2>
          <ListingsMap listings={mappedListings} userLocation={userLocation} />
        </section>

        <p className="mt-6 text-sm text-slate-500" aria-live="polite">
          {visibleListings.length}{" "}
          {visibleListings.length === 1 ? "listing" : "listings"}
        </p>

        {visibleListings.length ? (
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            {visibleListings.map((listing) => (
              <article
                key={listing.id}
                className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition hover:border-amber-400/30"
              >
                {listing.image&&<EventImage key={listing.image.url} image={listing.image} />}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-200">
                    {listing.category==='Free events'?'Free event':listing.category}
                  </span>
                  {listingBenefitTags(listing).filter(tag=>!(tag==='Free event'&&listing.category==='Free events')).map(tag=><span key={tag} className={`rounded-full border px-3 py-1 text-xs font-medium ${tag==='Free food'?'border-emerald-300/30 bg-emerald-300/10 text-emerald-200':'border-sky-300/30 bg-sky-300/10 text-sky-200'}`}>{tag}</span>)}
                  </div>
                  <span className="text-xs text-slate-400">{listing.date}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2" aria-label="Listing details">
                  {listing.recurring&&<span className="rounded-full border border-violet-300/30 bg-violet-300/10 px-2.5 py-1 text-xs font-medium text-violet-200">Repeating listing</span>}
                  {listing.campus&&<span className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-slate-300">{listing.campus==='waterloo'?'UWaterloo':listing.campus==='laurier'?'Wilfrid Laurier':'Local community'}</span>}
                  {listing.dietaryTags?.map(tag=><span key={tag} className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-200">{dietaryLabel(tag)} options</span>)}
                  {userLocation&&listing.coordinates&&<span className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-slate-300">{formatDistance(listingDistance(userLocation,listing.coordinates)!)}</span>}
                </div>
                <h2 className="mt-4 text-xl font-semibold text-white">
                  {listing.event}
                </h2>
                <p className="mt-2 text-sm font-medium text-slate-200">
                  {listing.title}
                </p>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-400">
                  {listing.description}
                </p>
                {listing.conditions && <p className="mt-3 text-sm text-slate-300">{listing.conditions}</p>}
                {listing.eligibility && <p className="mt-2 text-sm text-slate-400">{listing.eligibility}</p>}
                <p className="mt-5 border-t border-white/10 pt-4 text-sm text-slate-300">
                  {listing.location}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <GoogleMapsButton location={listing.location} coordinates={listing.coordinates} title={listing.event} />
                  {listing.sourceUrl && (
                    <a
                      href={listing.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-amber-300 hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
                    >
                      Event details
                    </a>
                  )}
                </div>
                {hasFeedVoting(listing,now)&&<VoteControl key={JSON.stringify(voteStates[listing.id])} id={listing.id} title={listing.event} initial={voteStates[listing.id]} castVoteAction={castVoteAction} />}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center text-slate-400">
            {search || activeFilter!=="all" || preferences.dietary!=='all' || preferences.campus!=='all' || preferences.pricing!=='all' || preferences.when!=='all'
              ? "No listings match your search. Try a different keyword or category."
              : "No current listings. New events will appear here automatically."}
          </p>
        )}
      </section>
    </main>
  );
}
