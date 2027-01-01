import {spawn,spawnSync} from 'node:child_process';

// NEXT_PUBLIC values are compiled into a production build. Overriding them only
// when starting an existing build cannot isolate browser tests from a real DB.
const env={...process.env,WATS_BROWSER_TEST:'true'};
for(const name of [
  'NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SERVICE_ROLE_KEY','SUPABASE_ADMIN_EMAIL','SUPABASE_ADMIN_PASSWORD',
  'ADMIN_USERNAME','ADMIN_PASSWORD','TYPEFORM_WEBHOOK_SECRET','TYPEFORM_INGEST_TOKEN',
  'IMPORTS_DB_TOKEN','SPONSOR_DB_TOKEN','CRON_SECRET',
])env[name]='';
for(const name of ['TYPEFORM_SUBMISSIONS_ENABLED','IMPORTS_ENABLED','SPONSOR_SYNC_ENABLED'])env[name]='false';
const cli='node_modules/next/dist/bin/next';
const build=spawnSync(process.execPath,[cli,'build'],{env,stdio:'inherit'});
if(build.status!==0)process.exit(build.status??1);
const server=spawn(process.execPath,[cli,'start','--hostname','127.0.0.1','--port','3000'],{env,stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.kill(signal));
server.on('exit',code=>process.exit(code??0));
