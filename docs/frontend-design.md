# Landing experience

The landing page uses the existing logo and a scoped plum, gold, and warm-paper
design system in `app/landing.css`. The application, authentication, listing maps,
server actions, and Supabase configuration keep their existing behavior.

`ProductPreview` is an isolated, interactive example: campus and category controls
only change local state. Refreshing the example never requests live offers or
enables device notifications. The feature previews and walkthrough are also
illustrative. Public copy describes only existing feed refresh, location,
filtering, submission moderation, and community voting capabilities.

Navigation includes a keyboard-accessible mobile menu. The walkthrough supports
arrow keys, Home, and End; the FAQ uses associated controls and inert collapsed
panels. Motion is finite, disabled for reduced-motion users, and never needed to
read content. Page sections render without JavaScript before optional entrance
effects initialize.

Campus photographs are stored locally as optimized WebP files. Source authors,
licenses, modifications, and attribution links are available in the footer's
Photo credits. Campus image adaptations retain their original CC BY-SA licenses.
No new runtime dependencies or third-party browser image hosts were introduced.

The footer uses existing routes. The repository contained no terms/privacy routes
to link; no placeholder legal destinations were added.

Verification includes existing unit/database/browser suites and
`tests/browser/landing-design.spec.ts` for demo controls, keyboard interactions,
photograph loading, reduced motion, mobile navigation, and viewport overflow.

The browser server builds into ignored `.next-browser` output with Supabase and
admin credentials cleared before compilation. Production `.next` output and
local configuration remain separate. Sponsor cards use the feed's shared clock
to keep server-rendered and hydrated availability consistent.
