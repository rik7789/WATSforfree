import {ArrowUpRight,Clock3,MapPin,Repeat2,ShoppingBasket,Utensils} from 'lucide-react';
import {REGULAR_PROGRAMS,regularProgramStatus} from '@/lib/regular-programs';
import GoogleMapsButton from '@/components/GoogleMapsButton';

export default function RegularPrograms({asOf}:{asOf:number}){
  return <section aria-labelledby="regular-programs-heading" className="pb-12">
    <div className="mb-5 flex items-start gap-3">
      <Repeat2 aria-hidden="true" className="mt-1 h-6 w-6 shrink-0 text-amber-300" />
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">Your regular campus stops</p>
        <h2 id="regular-programs-heading" className="mt-2 text-2xl font-semibold text-white">Regular campus programs</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">Weekly and weekday food support, pinned here for easy access. Check the organizer’s latest hours before visiting.</p>
      </div>
    </div>
    <div className="grid gap-5 md:grid-cols-2">
      {REGULAR_PROGRAMS.map(program=>{
        const status=regularProgramStatus(program,asOf);
        const Icon=program.kind==='meal'?Utensils:ShoppingBasket;
        return <article key={program.id} className="flex min-w-0 flex-col rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-400/10 to-white/[0.02] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/25 bg-violet-300/10 px-3 py-1 text-xs font-medium text-violet-200"><Repeat2 aria-hidden="true" className="h-3.5 w-3.5" />{status.fresh?program.cadence:'Regular program'}</span>
            <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-200">{status.fresh?program.price:'See current terms'}</span>
          </div>
          <div className="mt-5 flex items-start gap-3">
            <span className="rounded-xl bg-violet-300/10 p-2.5 text-violet-200"><Icon aria-hidden="true" className="h-5 w-5" /></span>
            <div><p className="text-xs text-slate-400">{program.campus}</p><h3 className="mt-1 text-xl font-semibold leading-snug text-white">{program.title}</h3></div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">{program.description}</p>
          <div className="mt-5 rounded-xl border border-white/10 bg-black/15 p-4">
            <p className={`text-xs font-semibold ${status.onBreak?'text-amber-200':'text-violet-200'}`}>{status.label}</p>
            {status.fresh&&<>
              <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-slate-300"><Clock3 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />{program.schedule}</p>
              {status.onBreak&&<p className="mt-3 text-sm leading-relaxed text-amber-100">{program.break?.note}</p>}
              <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-slate-300"><MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />{program.location}</p>
            </>}
            {!status.fresh&&<p className="mt-2 text-sm leading-relaxed text-slate-400">Hours, locations and eligibility may have changed since our last check. Use the official program page for current details.</p>}
          </div>
          {status.fresh&&<p className="mt-4 flex-1 text-sm leading-relaxed text-slate-400">{program.eligibility}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4">
            {status.fresh&&<GoogleMapsButton location={program.mapsQuery} title={program.title} />}
            <a href={program.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-amber-200 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400">Official program details<ArrowUpRight aria-hidden="true" className="h-4 w-4" /><span className="sr-only"> for {program.title} (opens in a new tab)</span></a>
            {program.supportingUrl&&<a href={program.supportingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs text-slate-400 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-amber-400">Who Distro is for<span className="sr-only"> (opens in a new tab)</span></a>}
          </div>
          <p className="mt-3 text-xs text-slate-500">Schedule checked {program.checkedOn}. Times are local to Waterloo.</p>
        </article>;
      })}
    </div>
  </section>;
}
