// Explicit one-time setup. No provisioning runs during application startup.
import {randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';

process.loadEnvFile?.('.env.local');
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local before running setup.');
if(!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) throw new Error('Set ADMIN_USERNAME and ADMIN_PASSWORD in .env.local before running setup.');
const config={
  ADMIN_USERNAME:process.env.ADMIN_USERNAME,
  ADMIN_PASSWORD:process.env.ADMIN_PASSWORD,
  SUPABASE_ADMIN_EMAIL:process.env.SUPABASE_ADMIN_EMAIL || 'admin67@watsforfree.invalid',
  SUPABASE_ADMIN_PASSWORD:process.env.SUPABASE_ADMIN_PASSWORD || randomBytes(32).toString('base64url'),
};
// Save the generated credential before provisioning, so retries can recover.
let source=await readFile('.env.local','utf8');
for(const [name,value] of Object.entries(config)){
  const line=`${name}=${JSON.stringify(value)}`;
  const pattern=new RegExp(`^${name}=.*$`,'m');
  source=pattern.test(source)?source.replace(pattern,()=>line):`${source}\n${line}\n`;
}
await writeFile('.env.local',source,{mode:0o600});
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const {data,error}=await db.auth.admin.createUser({email:config.SUPABASE_ADMIN_EMAIL,password:config.SUPABASE_ADMIN_PASSWORD,email_confirm:true});
let id=data.user?.id;
if(error){
  // Never reset an existing account's password or grant it a role just by email.
  const authClient=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const login=await authClient.auth.signInWithPassword({email:config.SUPABASE_ADMIN_EMAIL,password:config.SUPABASE_ADMIN_PASSWORD});
  if(login.error || !login.data.user) throw new Error('Admin setup could not create or authenticate the dedicated account. Check the configuration; existing account passwords were not changed.');
  id=login.data.user.id;
  await authClient.auth.signOut();
}
const {error:roleError}=await db.from('listing_admins').upsert({user_id:id},{onConflict:'user_id'});
if(roleError) throw new Error('The dedicated account is ready, but the admin role could not be saved. Apply the moderation migrations and follow the manual role-grant instructions in docs/website-food-submissions.md.');
console.log('Admin account and role configured. Restart the app. Copy the four server-only admin variables from .env.local into your deployment environment.');
