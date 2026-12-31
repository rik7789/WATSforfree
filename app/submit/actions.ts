'use server';

import {createSupabaseServerClient} from '@/lib/supabase/server';
import {normalizeSubmission,FIELD_REFS} from '@/lib/submissions';
import {wallTime} from '@/lib/community';

export async function submitFood(_previous:{error:string|null;saved:boolean},form:FormData){
  let fields;
  try{
    if(form.get('website')) throw new Error('Invalid submission');
    fields=normalizeSubmission({...Object.fromEntries(FIELD_REFS.map(key=>[key,form.get(key)??''])),
      category:'food',pricing:'free',requires_purchase:false,requires_paid_ticket:false});
    if(wallTime(fields.end_date,fields.end_time)!.getTime()<=Date.now()) throw new Error('Expired');
  }catch{return {error:'Check all required fields, the source link, and the dates. The end must be after the start and in the future.',saved:false};}
  try{
    const db=await createSupabaseServerClient();
    const {error}=await db.rpc('submit_website_food',{p_fields:fields});
    if(error)throw new Error('Storage unavailable');
    return {error:null,saved:true};
  }catch{return {error:'Your listing could not be submitted. Please try again later.',saved:false};}
}
