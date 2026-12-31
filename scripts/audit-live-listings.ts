// Read-only verification of the exact production collection/parsing pipeline.
import {mkdir,writeFile} from 'node:fs/promises';
import {collectCalendarListings} from '../lib/calendars/collect.ts';
import assert from 'node:assert/strict';

const result=await collectCalendarListings(async url=>{
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000),headers:{'User-Agent':'WATSFORFREEBot/1.0'}});
  const body=await response.text();
  if(Buffer.byteLength(body)>2_000_000)throw Error('calendar_too_large');
  return {status:response.status,body,contentType:response.headers.get('content-type')??''};
});
assert.ok(result.listings.every((row,index)=>index===0||Date.parse(result.listings[index-1].startsAt)<=Date.parse(row.startsAt)));
assert.ok(result.listings.every(row=>Date.parse(row.expiresAt)>Date.parse(result.checkedAt)));
assert.ok(result.listings.every(row=>!/wat2do/i.test([row.event,row.source,row.description,row.sourceUrl].join(' '))));
const directory=new URL('../test-results/',import.meta.url);await mkdir(directory,{recursive:true});
await writeFile(new URL('live-listings-audit.json',directory),JSON.stringify(result,null,2));
console.log(JSON.stringify({checkedAt:result.checkedAt,total:result.listings.length,food:result.listings.filter(row=>row.freeFood).length,chronological:true,expiredVisible:0,
  sources:result.sources,foodEvents:result.listings.filter(row=>row.freeFood).map(row=>({title:row.event,url:row.sourceUrl,end:row.expiresAt}))},null,2));
