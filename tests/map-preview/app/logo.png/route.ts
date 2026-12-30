import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

export async function GET(){
  const bytes=await readFile(resolve(process.cwd(),'public/logo.png'));
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'}});
}
