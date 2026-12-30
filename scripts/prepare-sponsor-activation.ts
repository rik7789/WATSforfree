// Prepare the current source photos for owner-run SQL Editor upload, plus the
// matching server-only Vercel settings. Generated credentials stay gitignored.
import {createHash,randomBytes} from 'node:crypto';
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {sponsorImage} from '../lib/sponsor/images.ts';
import type {StoredSponsorOffer} from '../lib/sponsor/public.ts';

const root=new URL('../',import.meta.url);
const assets=new URL('tests/map-preview/.sponsor-assets/',root);
const snapshotFile=new URL('snapshot.json',assets);
const snapshotStat=await stat(snapshotFile);
if(Date.now()-snapshotStat.mtimeMs>15*60_000)throw Error('Run npm run sponsor:preview first to fetch current source data');
const rows:StoredSponsorOffer[]=JSON.parse(await readFile(snapshotFile,'utf8'));
const checkedAt=rows[0]?.verified_at??snapshotStat.mtime.toISOString();
const offers=rows.map(({id,title,terms,conditions,valid_from,valid_until,position,image_id,image_alt})=>
  ({id,title,terms,conditions,valid_from,valid_until,position,image_id:image_id??null,image_alt:image_alt??''}));
const photos=[];
for(const id of new Set(offers.flatMap(offer=>offer.image_id?[offer.image_id]:[]))){
  if(!/^[a-f0-9]{64}$/.test(id))throw Error('Invalid photo reference');
  const photo=sponsorImage(await readFile(new URL(id,assets)));
  if(photo.id!==id)throw Error('Photo content changed');
  photos.push(photo);
}
const output=new URL('test-results/',root);
await mkdir(output,{recursive:true});
const settingsFile=new URL('chef-on-call-vercel.env',output);
let token:string;
try{
  const existing=await readFile(settingsFile,'utf8');
  token=existing.match(/^SPONSOR_DB_TOKEN=([a-f0-9]{64})$/m)?.[1]??'';
  if(!token)throw Error('Existing sponsor settings are invalid; refusing to replace them');
}catch(error){
  if(!(error&&typeof error==='object'&&'code'in error&&error.code==='ENOENT'))throw error;
  token=randomBytes(32).toString('hex');
  await writeFile(settingsFile,`SPONSOR_SYNC_ENABLED=true\nSPONSOR_DB_TOKEN=${token}\n`,{flag:'wx'});
}
try{await writeFile(new URL('chef-on-call-cron.env',output),`CRON_SECRET=${randomBytes(32).toString('hex')}\n`,{flag:'wx'});}
catch(error){if(!(error&&typeof error==='object'&&'code'in error&&error.code==='EEXIST'))throw error;}
const hash=createHash('sha256').update(token).digest('hex');
const quote=(value:string)=>"'"+value.replaceAll("'","''")+"'";
const job='initial-source-photos:'+createHash('sha256').update(checkedAt+JSON.stringify(offers)).digest('hex').slice(0,24);
const sql=[
  '-- Chef On Call: upload original current Waterloo deal photos and activate sponsor storage.',
  '-- Run in the SAME Supabase SQL Editor used for the feature setup. Auth users are untouched.',
  '-- Vercel settings are in chef-on-call-vercel.env. Keep an existing CRON_SECRET unchanged.',
  'begin;',
  `do $activation$\ndeclare current_token text; active_until timestamptz;\nbegin\n if now()>${quote(checkedAt)}::timestamptz+interval '2 hours' then raise exception 'Source snapshot is too old; fetch and prepare it again'; end if;\n select token_sha256,lease_until into strict current_token,active_until from public.sponsor_control where id=1 for update;\n if current_token is not null and current_token<>${quote(hash)} then raise exception 'Sponsor credentials already configured; no changes applied'; end if;\n if active_until>clock_timestamp() then raise exception 'Sponsor refresh is running; retry when it finishes'; end if;\nend $activation$;`,
  ...photos.map(photo=>`insert into public.sponsor_images(id,content_type,body_base64) values(${quote(photo.id)},${quote(photo.content_type)},${quote(photo.body_base64)}) on conflict(id) do nothing;`),
  `update public.sponsor_control set enabled=true,access_approved=true,mode='public-page',permission_note='Owner requested automatic Chef On Call Waterloo deal and original photo refresh.',token_sha256=${quote(hash)},next_attempt_at=null where id=1;`,
  `select public.apply_sponsor_snapshot(${quote(JSON.stringify(offers))}::jsonb,'public-page');`,
  `update public.sponsor_offers set verified_at=${quote(checkedAt)}::timestamptz,verified_until=${quote(checkedAt)}::timestamptz+interval '30 hours' where active and origin='public-page';`,
  `update public.sponsor_control set verified_at=${quote(checkedAt)}::timestamptz,verified_until=${quote(checkedAt)}::timestamptz+interval '30 hours' where id=1;`,
  `insert into public.sponsor_runs(job_key,status,lease,finished_at,metrics) values(${quote(job)},'complete',gen_random_uuid(),now(),jsonb_build_object('offers',${offers.length},'images',${photos.length},'origin','owner-initial-source-upload')) on conflict(job_key) do nothing;`,
  'commit;',
  "select (select count(*) from public.sponsor_offers where active and verified_until>now() and (valid_until is null or valid_until>now())) as active_deals,(select count(*) from public.sponsor_images) as stored_photos,(select enabled and healthy from public.sponsor_control where id=1) as sponsor_ready;",
].join('\n\n')+'\n';
await writeFile(new URL('chef-on-call-activate.sql',output),sql);
process.stdout.write(`Prepared ${offers.length} current offers and ${photos.length} original photos. SQL and server settings are in test-results/. No credentials printed.\n`);
