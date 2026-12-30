import {createSupabaseServerClient} from '@/lib/supabase/server';

export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const missing=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  if(!/^[a-f0-9]{64}$/.test(id))return missing();
  try{
    const db=await createSupabaseServerClient();
    // RLS exposes only images attached to current, active public sponsor offers.
    const {data,error}=await db.from('sponsor_images').select('content_type,body_base64').eq('id',id).maybeSingle();
    if(error||!data)return missing();
    const bytes=new Uint8Array(Buffer.from(data.body_base64,'base64'));
    return new Response(bytes,{headers:{'Content-Type':data.content_type,'Cache-Control':'public, max-age=3600',
      'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
  }catch{return missing();}
}
