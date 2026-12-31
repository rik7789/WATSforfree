'use client';

import {useActionState,useState,type ChangeEvent} from 'react';
import {submitFood} from '@/app/submit/actions';

const inputClass='mt-2 w-full rounded-xl border border-white/20 bg-[#18093E] px-4 py-3 text-white focus:outline-2 focus:outline-amber-400';
const fields=[
  ['title','Listing title','text',160],['organizer','Organizer or your name','text',160],
  ['venue','Venue / room','text',240],['address','Full address','text',400],
  ['start_date','Start date','date',10],['start_time','Start time','time',5],
  ['end_date','End date','date',10],['end_time','End time','time',5],
  ['source_link','Public source or evidence link','url',2000],
] as const;

export default function FoodSubmissionForm(){
  const [state,action,pending]=useActionState(submitFood,{error:null,saved:false});
  const [values,setValues]=useState<Record<string,string>>({campus:'waterloo'});
  const [confirmed,setConfirmed]=useState(false);
  function edit(event:ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>){
    const {name,value}=event.target;
    setValues(previous=>({...previous,[name]:value}));
  }
  if(state.saved)return <div role="status" className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-6"><h2 className="text-xl font-semibold">Submitted for review</h2><p className="mt-2">Thanks for sharing! Your listing will appear after an admin reviews and approves it.</p><a href="/submit" className="mt-4 inline-block text-amber-300 underline">Submit another listing</a></div>;
  return <form action={action} className="space-y-6 rounded-2xl border border-white/10 bg-white/5 p-6">
    <p className="text-sm text-slate-300">All fields are required except contact details and the recurring schedule. Times are in Toronto time.</p>
    <div className="grid gap-5 sm:grid-cols-2">{fields.map(([name,label,type,maxLength])=><label key={name} className="text-sm font-medium">{label}<input className={inputClass} name={name} type={type} required maxLength={maxLength} value={values[name]??''} onChange={edit}/></label>)}
      <label className="text-sm font-medium">Campus / area<select name="campus" className={inputClass} required value={values.campus} onChange={edit}><option value="waterloo">University of Waterloo</option><option value="laurier">Wilfrid Laurier University</option><option value="community">Local community</option></select></label>
    </div>
    <label className="block text-sm font-medium">What food is free?<textarea name="what_is_free" className={inputClass} maxLength={3000} rows={3} required value={values.what_is_free??''} onChange={edit}/></label>
    <label className="block text-sm font-medium">Conditions (RSVP, student ID, quantity limits; write None if none)<textarea name="conditions" className={inputClass} maxLength={2000} rows={3} required value={values.conditions??''} onChange={edit}/></label>
    <label className="block text-sm font-medium">Recurring schedule (optional)<textarea name="recurring_schedule" className={inputClass} maxLength={2000} rows={2} value={values.recurring_schedule??''} onChange={edit}/></label>
    <label className="block text-sm font-medium">Contact email or phone (optional, kept private)<input name="private_contact" className={inputClass} maxLength={254} value={values.private_contact??''} onChange={edit}/></label>
    <div hidden aria-hidden="true"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
    <label className="flex items-start gap-3 text-sm"><input type="checkbox" required className="mt-1" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/>I confirm the food is free, with no purchase or paid ticket required, and understand this listing needs admin approval.</label>
    {state.error&&<p role="alert" className="text-rose-300">{state.error}</p>}
    <button disabled={pending} className="min-h-12 rounded-xl bg-amber-400 px-6 py-3 font-semibold text-slate-950 disabled:opacity-60">{pending?'Submitting…':'Submit for approval'}</button>
  </form>;
}
