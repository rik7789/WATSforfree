# Automatic listings and expiry

The restored `/listings` layout now merges eligible events from official public
calendars with verified, published community listings from Supabase. It no longer
renders `data/listings.json`. Existing authentication and page styling remain.

The listings header includes the WATsForFree logo. After verified login, the
separate Chef On Call section loads current verified sponsor offers from the
existing database integration. When that integration has no current offers, its
official student-deals link remains available. Sponsor promotions are unaffected
by community listing filters, sorting or dietary tags.

## Listing controls

The first section after the page introduction is **Regular campus programs**,
above the sponsor and dated-event feed. It contains source-linked references for
Bomber PWYC meals and Laurier/Luther Weekly Distro. These are regular service
references rather than invented timed events, so they remain accessible during a
break and do not produce live map pins or voting controls. Bomber stays labeled
PWYC. Known closures, eligibility, source-check dates and holiday-hour reminders
are shown. After a schedule's review date, detailed hours are suppressed until
rechecked; the official resource link remains. Curated content is maintained in
`lib/regular-programs.ts`.

The dated-event feed defaults to chronological start time, soonest first. Food
tags and recurrence metadata do not move a later event ahead of an earlier one.
The separate regular-program reference section remains pinned above the feed.
Users can still explicitly select another sort. Cards and map popups can show
both **Free food** and **Free event** when the organizer confirms both benefits.
Admission alone never establishes free food. A free event must explicitly offer
food, complimentary refreshments or included food service for the food badge;
PWYC meals and purchase-required sponsor deals do not qualify.
An event with both benefits appears in both relevant category filters. Curated
duplicates can retain verified calendar benefit metadata alongside their own details.

Cards and map pins share search, category, campus, date and price filters. Map
pins use food, T-shirt, notebook and calendar icons, with a count badge for shared
venues. Mixed venues retain each category's icon. Popups use the site's purple
and amber palette and show event names, dates, offer labels and action links.
Date filters use Toronto time. Sort by event time, expiry, name, or distance after
choosing **Use my location**. Location is kept in browser state; it is not placed
in requests, URLs, local storage or database records. Records with no confirmed
coordinates sort after known locations when distance sorting is selected.

Dietary options include Halal, Kosher, Vegan, Vegetarian, Gluten-free, Dairy-free
and Nut-free. Tags come from explicit organizer text, including text in a calendar
feed that is summarized for display. Missing information stays unspecified;
organizer names and religious affiliation do not establish dietary suitability.
Negated claims are excluded, and peanut-free is not treated as nut-free. Users
are reminded to confirm ingredients, preparation and allergens with organizers.

Free calendar and moderated community cards also include account-scoped
upvote/downvote controls. Calendar votes require the additional one-time
`202612300008_calendar_votes.sql` migration; no additional API keys are needed.
See [Voting setup and behavior](voting.md). Sponsor and pay-what-you-can offers
remain outside voting.

## Sources requiring no provider keys

The app reads the following public feeds:

- [WUSA events API](https://wusa.ca/wp-json/tribe/events/v1/events?per_page=100).
- [Laurier calendar JSON export](https://events.wlu.ca/_data/current-live.json): the export linked from the official events calendar.
- [Waterloo calendar iCal export](https://uwaterloo.ca/events/events/ical): dated event occurrences from the official calendar.
- University of Waterloo Renison, student-life and engineering-wellness iCal feeds.
- [Waterloo Region calendar](https://explorewaterloo.ca/wp-json/tribe/events/v1/events?per_page=100).
- A robots-permitted public campus-club discovery feed. Cards link to the original
  organizer's campus page or public social post, use the organizer's name, and do
  not display directory branding. The Laurier discovery host disallows crawling
  and is not fetched; Laurier coverage comes from its official calendar.

Paginated feeds are collected through at most six pages per refresh, with partial
refreshes reported rather than silently treated as complete. There is no seven-card
cap. Eligible near-term food listings can be enriched from up to twelve first-party
detail pages per source to recover information absent from calendar summaries.
All requests respect robots rules. Detail failure preserves independently valid
feed records. Primary calendar times win over a duplicate discovery reference.

Only events explicitly advertising free food, merchandise, supplies or admission
are shown. Blank prices alone are not treated as free. Paid tickets, purchases,
unclear monetary conditions, cancelled events, unconfirmed venues and locations
outside the supported campus/Waterloo Region area are excluded. Recurrence rules without individually
dated occurrences are not guessed. Feed format changes fail visibly rather than
fabricating events. The map uses coordinates provided by a source; listings
without coordinates still have cards and directions through the source page.

Cards show concise factual descriptions and organizer event links. Source
directory branding is not added to card descriptions. A matching curated
Supabase entry takes precedence over an automatic entry with the same source URL
and occurrence time. Curated-only listings continue to work independently.

Cards also show event images when the source feed supplies them: WUSA and Laurier
image metadata, or Waterloo iCal IMAGE/image attachments. Only HTTPS images on
the source's campus domains are accepted. Images load lazily from the publisher,
preserve the full poster, and send no referrer. Missing or broken images leave a
text-only card. Duplicate calendar entries can supply an image to a matching
curated listing without replacing its details. No stock images or guessed images
are added, and event pages are not crawled separately for images.

## Refresh schedule

Raw public feed responses use Next.js's shared data cache with fifteen-minute
revalidation. The first page visit fetches them; later visits refresh stale feeds.
No social account, search-provider key, database import token or additional
subscription is needed for this automatic source refresh.

`GET /api/listings/status` exposes safe source counts, availability, checked time,
and whether the scheduler secret is configured. It exposes no keys or account
data. The listing page also has an expandable source-status summary. A failed
source is distinguishable from a successful source with zero eligible events.

The existing Vercel cron in `vercel.json` calls `GET /api/imports/daily` at
11:00 UTC every day. To enable that scheduled refresh, set `CRON_SECRET` to a
random server-only secret in the Vercel project and redeploy. Vercel supplies it
as the authorization bearer. The handler invalidates and refills the public
calendar cache even when `IMPORTS_ENABLED=false`. Without that secret, scheduled
calls are disabled, while page-driven hourly revalidation still works.

If the optional database importer is separately configured and enabled, that
same GET also runs the existing import pipeline and database expiry maintenance.
The existing POST scheduler remains specific to database imports. Calendar
refresh does not create database records, alter source permissions or run
migrations. Published community data still requires the existing migrations.

## Automatic removal

Expiry is checked after reading cached source data and again in the browser.
An event disappears from both cards and map pins at its recorded end time, so
it cannot survive into a later day. This does not depend on a successful cron.
Toronto date/time formatting and DST-aware iCal times are used throughout.

An open page refreshes every minute, at the next event expiry, and when the tab
returns to focus. A recurring community listing advances to its next eligible
occurrence on refresh, respecting its recorded exceptions and term end date.
Database history is retained for moderation rather than destructively deleted.

When a source gives a date/start but omits the end, the card states that the end
time is unpublished and is removed at the next Toronto midnight. A malformed
explicit end time is rejected, not guessed. All-day source flags are respected.
This prevents yesterday's undated-ending events from remaining in the public feed.

Failures are isolated by source. If some calendar sources fail, available sources
remain visible with a refresh warning. If both the database and all calendars
fail, the existing retry error page appears. A successful empty feed is distinct
from a source failure.

## Verification

`npm run test:calendars` covers all adapters, pagination, detail enrichment, safe
discovery attribution, source failure/robots rules, paid/ambiguous pricing,
unknown locations, expired records, midnight, DST, deduplication and daily cron
composition. The browser regression test checks map filtering and removal of
expired cards and pins from an already-open page. Fixtures use no real accounts.

A read-only live parser check on December 29, 2026 returned 6 eligible WUSA
events, 42 Laurier events and 0 eligible Waterloo iCal events. Counts naturally
change as organizers update their calendars; this is not a claim that all local
events or social posts are covered. No production credentials or database writes
were used for that check.

`npm run listings:audit` runs the production collector against live public sources
without database access. The December 30 (Toronto) expanded audit returned 61
unique eligible events, including 10 with advertised food, from eight source
configurations. Counts vary as sources publish or expire events. The audit writes
an ignored report to `test-results/live-listings-audit.json` and checks chronological
ordering, expiry and the absence of discovery-directory branding in card data.

Existing Supabase projects should apply `202612300010_extended_calendar_votes.sql`
to enable voting on the additional regional and organizer-post event identities.
Existing votes and Auth accounts are retained.
