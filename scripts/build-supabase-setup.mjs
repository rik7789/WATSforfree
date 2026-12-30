// Builds a one-time SQL Editor bundle for projects with Auth but no app schema.
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const directory=new URL('supabase/migrations/',root);
const files=(await readdir(directory)).filter(name=>name.endsWith('.sql')).sort();
const migrations=await Promise.all(files.map(async name=>({name,sql:await readFile(new URL(name,directory),'utf8')})));
const tables=migrations.flatMap(({sql})=>[...sql.matchAll(/^create table public\.([a-z_]+)\s*\(/gmi)].map(match=>'public.'+match[1]));
const script=[
  '-- WATsForFree feature setup: run once in the existing project SQL Editor.',
  '-- Generated from repository migrations. Existing Auth users are untouched.',
  '-- All changes are atomic. Existing feature tables cause a safe rollback.',
  '-- Sponsor/import jobs remain disabled until their server settings are ready.',
  'begin;',
  `do $preflight$\ndeclare existing text;\nbegin\n if to_regclass('auth.users') is null then raise exception 'Run this in your existing Supabase project with Auth enabled'; end if;\n select string_agg(name, ', ') into existing from unnest(array[${tables.map(name=>"'"+name+"'").join(',')}]) as objects(name) where to_regclass(name) is not null;\n if existing is not null then raise exception 'Existing feature tables found: %. No changes applied. Inspect these before choosing incremental migrations.',existing; end if;\nend $preflight$;`,
  ...migrations.map(({name,sql})=>`\n-- ${name}\n${sql.replace(/^\s*begin;\s*/i,'').replace(/\s*commit;\s*$/i,'')}`),
  'commit;',
  "select to_regclass('public.calendar_votes') as voting, to_regclass('public.sponsor_offers') as deals, to_regclass('public.sponsor_images') as photos;",
].join('\n\n')+'\n';
await mkdir(new URL('test-results/',root),{recursive:true});
const output=new URL('test-results/supabase-setup.sql',root);
await writeFile(output,script);
process.stdout.write(`Built ${output.pathname} from ${files.length} migrations.\n`);
