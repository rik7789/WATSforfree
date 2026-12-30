import 'server-only';
import {createSupabaseServerClient} from '@/lib/supabase/server';
import {getSupabasePublicConfig} from '@/lib/supabase/config';
import {fetchPermittedSource,fetchPermittedImage} from '@/lib/imports/fetch';
import {MAX_SPONSOR_IMAGE_BYTES,sponsorImageURL} from './images';
import {torontoJobKey} from '@/lib/imports/core';
import {refreshSponsor} from './refresh';
import {visibleSponsorOffers,type StoredSponsorOffer,SPONSOR_URL} from './core';

export async function loadSponsorOffers(){
  if(!getSupabasePublicConfig())return [];
  try{
    const db=await createSupabaseServerClient();
    const current=await db.rpc('sponsor_is_current');
    if(current.error||current.data!==true)return [];
    const {data,error}=await db.from('sponsor_offers')
      .select('id,title,terms,conditions,valid_from,valid_until,position,active,verified_at,verified_until').order('position');
    if(error)return [];
    // Preserve existing text offers while the additive image migration rolls out.
    const images=await db.from('sponsor_offers').select('id,image_id,image_alt');
    const metadata=new Map((images.error?[]:images.data??[]).map(row=>[row.id,row]));
    return visibleSponsorOffers((data as StoredSponsorOffer[]).map(row=>({...row,...metadata.get(row.id)})),true);
  }catch{return [];}
}
export async function runSponsorRefresh(manualKey?:string){
  if(process.env.SPONSOR_SYNC_ENABLED!=='true'||!process.env.SPONSOR_DB_TOKEN)return {state:'disabled'};
  const db=await createSupabaseServerClient();
  const invoke=async(op:string,run:string|null,lease:string|null,payload:unknown)=>{
    const {data,error}=await db.rpc('sponsor_job',{p_token:process.env.SPONSOR_DB_TOKEN,p_op:op,p_run:run,p_lease:lease,p_payload:payload});
    if(error)throw Error('sponsor_storage_unavailable');
    return data;
  };
  const source=(url:string)=>({id:'chef-on-call',url,kind:'jsonld' as const,enabled:true,access_approved:true,publish_approved:false,official:true,
    permission_note:'User-requested public sponsor refresh; approval checked by sponsor_job claim',organizers:[]});
  return refreshSponsor({
    claim:key=>invoke('claim',null,null,{jobKey:key}),
    finish:(run,lease,snapshot,failure,retryAfter)=>invoke('finish',run,lease,{snapshot,failure,retryAfter}),
  },url=>fetchPermittedSource(source(url)),manualKey?'manual:'+manualKey:torontoJobKey(),new Date(),{
    fetch:async url=>{
      if(!sponsorImageURL(url))throw Error('sponsor_image_source');
      return fetchPermittedImage(source(url),MAX_SPONSOR_IMAGE_BYTES);
    },
    save:async(run,lease,image)=>{
      const {error}=await db.rpc('store_sponsor_image',{p_token:process.env.SPONSOR_DB_TOKEN,p_run:run,p_lease:lease,p_image:image});
      if(error)throw Error('sponsor_image_storage');
    },
  });
}
export {SPONSOR_URL};
