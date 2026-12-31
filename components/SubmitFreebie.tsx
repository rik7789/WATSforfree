import Link from 'next/link';
export default function SubmitFreebie(){
  return <aside className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-4 px-6 py-6" aria-label="Submit an offer">
    <Link href="/submit" className="inline-flex min-h-12 items-center rounded bg-amber-400 px-5 py-3 font-semibold text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300">Post free food</Link>
    <p className="max-w-prose text-sm text-slate-300">Share free food with your community. Submissions are reviewed before they appear publicly. Optional contact details stay private.</p>
  </aside>;
}
