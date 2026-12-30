// Copies only the current public Waterloo campaign into the isolated local preview.
// No production database, credentials, publication or scheduler changes.
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fetchPermittedSource,fetchPermittedImage} from '../lib/imports/fetch.ts';
import {refreshSponsor} from '../lib/sponsor/refresh.ts';
import {reconcileSponsorOffers} from '../lib/sponsor/core.ts';
import {MAX_SPONSOR_IMAGE_BYTES} from '../lib/sponsor/images.ts';

const directory=resolve('tests/map-preview/.sponsor-assets');
const at=new Date();
const source=(url:string)=>({id:'chef-on-call',url,kind:'jsonld' as const,enabled:true,access_approved:true,publish_approved:false,official:true,
  permission_note:'User-requested local preview of current public sponsor deals and images',organizers:[]});
await mkdir(directory,{recursive:true});
const result=await refreshSponsor({
  claim:async()=>({state:'claimed',runId:'local-preview',lease:'local-preview'}),
  finish:async(_run,_lease,snapshot,failure)=>{
    const next=reconcileSponsorOffers([],snapshot,at);
    await writeFile(resolve(directory,'snapshot.json'),JSON.stringify(next.rows,null,2));
    return {state:failure?'failed':'finished',metrics:{offers:next.rows.length,images:next.rows.filter(row=>row.image_id).length}};
  },
},url=>fetchPermittedSource(source(url)),'local-preview',at,{
  fetch:url=>fetchPermittedImage(source(url),MAX_SPONSOR_IMAGE_BYTES),
  save:async(_run,_lease,image)=>{await writeFile(resolve(directory,image.id),Buffer.from(image.body_base64,'base64'));},
});
process.stdout.write(JSON.stringify(result)+'\n');
if(result.state!=='finished')process.exitCode=1;
