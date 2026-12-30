import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {sponsorImage} from '@/lib/sponsor/images';

export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!/^[a-f0-9]{64}$/.test(id))return new Response(null,{status:404});
  try{
    const bytes=await readFile(resolve(process.cwd(),'tests/map-preview/.sponsor-assets',id));
    const image=sponsorImage(bytes);
    if(image.id!==id)return new Response(null,{status:404});
    return new Response(new Uint8Array(bytes),{headers:{'Content-Type':image.content_type,'X-Content-Type-Options':'nosniff'}});
  }catch{return new Response(null,{status:404});}
}
