import Link from "next/link";
import { redirect } from "next/navigation";
import ListingsFeed from "@/components/ListingsFeed";
import { loadPublicListings } from "@/lib/community-server";
import { mergeFeedListings, toFeedListing } from "@/lib/listing-feed";
import { loadCalendarListings } from "@/lib/calendars/server";
import {loadSponsorOffers} from "@/lib/sponsor/server";
import {loadFeedVoteStates} from "@/lib/vote-server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ListingsPage() {
  if (!getSupabasePublicConfig()) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <div className="max-w-lg rounded-2xl border border-white/10 bg-white/[0.03] p-8">
          <h1 className="text-2xl font-semibold text-white">
            Authentication setup required
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Add the Supabase project URL and publishable key to your local
            environment to sign in and view listings.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950"
          >
            Go to log in
          </Link>
        </div>
      </main>
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user }, error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const [community,calendars,sponsor] = await Promise.allSettled([
    loadPublicListings(),loadCalendarListings(),loadSponsorOffers(),
  ]);
  if(community.status==='rejected'&&calendars.status==='rejected'){
    throw new Error('Unable to refresh listings.');
  }
  // Request-time Server Component snapshot, shared with the client for hydration.
  // eslint-disable-next-line react-hooks/purity
  const asOf=Date.now();
  const listings=mergeFeedListings([
    community.status==='fulfilled'?community.value.map(toFeedListing):[],
    calendars.status==='fulfilled'?calendars.value.listings:[],
  ],asOf);
  const voteStates=await loadFeedVoteStates(listings,true);
  return <ListingsFeed email={user.email ?? ""} listings={listings} asOf={asOf}
    voteStates={voteStates}
    feedStatus={calendars.status==='fulfilled'?{checkedAt:calendars.value.checkedAt,sources:calendars.value.sources}:undefined}
    sponsorOffers={sponsor.status==='fulfilled'?sponsor.value:[]}
    refreshWarning={calendars.status==='rejected'||calendars.value.sources.some(source=>source.state!=='updated')} />;
}
