begin;

-- Calendar entries are public read-through data, not community-listing rows.
-- Bind each ballot to the same URL/occurrence identity used by the feed parser.
create function public.calendar_vote_reference_valid(p_listing text,p_url text,p_starts timestamptz,p_ends timestamptz)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(
   p_listing ~ '^calendar-(wusa|laurier|waterloo)-[a-f0-9]{24}$'
   and length(p_url)<=2000 and p_url !~ '[[:space:]]'
   and case split_part(p_listing,'-',2)
     when 'wusa' then p_url ~ '^https://wusa[.]ca/'
     when 'laurier' then p_url ~ '^https://events[.]wlu[.]ca/'
     when 'waterloo' then p_url ~ '^https://uwaterloo[.]ca/'
     else false end
   and p_ends>p_starts
   and p_starts=date_trunc('milliseconds',p_starts)
   and p_ends=date_trunc('milliseconds',p_ends)
   and p_listing='calendar-'||split_part(p_listing,'-',2)||'-'||substr(encode(sha256(convert_to(
     p_url||'|'||to_char(p_starts at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
     ||'|'||to_char(p_ends at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'UTF8')),'hex'),1,24),false);
$$;
revoke all on function public.calendar_vote_reference_valid(text,text,timestamptz,timestamptz) from public,anon,authenticated;

create table public.calendar_votes (
 listing_id text not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 source_url text not null,
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 value smallint not null check(value in (-1,1)),
 updated_at timestamptz not null default now(),
 primary key(listing_id,user_id),
 check(public.calendar_vote_reference_valid(listing_id,source_url,starts_at,ends_at))
);
create index calendar_votes_user on public.calendar_votes(user_id);
alter table public.calendar_votes enable row level security;
revoke all on public.calendar_votes from public,anon,authenticated;
-- No direct table privileges or policies. Aggregate/own-state RPCs only.

create function public.calendar_vote_summary(p_ids text[])
returns table(listing_id text,score bigint,own_vote smallint)
language sql stable security definer set search_path='' as $$
 with ids as (
   select distinct id from unnest(p_ids) id
   where cardinality(p_ids)<=200 and id ~ '^calendar-(wusa|laurier|waterloo)-[a-f0-9]{24}$'
 )
 select ids.id,coalesce(sum(v.value),0)::bigint,
   coalesce(max(v.value) filter(where v.user_id=auth.uid()),0)::smallint
 from ids left join public.calendar_votes v on v.listing_id=ids.id and v.ends_at>statement_timestamp()
 group by ids.id;
$$;
revoke all on function public.calendar_vote_summary(text[]) from public;
grant execute on function public.calendar_vote_summary(text[]) to anon,authenticated;

create function public.set_calendar_vote(p_listing text,p_url text,p_starts timestamptz,p_ends timestamptz,p_vote smallint)
returns table(listing_id text,score bigint,own_vote smallint)
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_vote is null or p_vote not in (-1,0,1) then raise exception 'Invalid vote'; end if;
 if not public.calendar_vote_reference_valid(p_listing,p_url,p_starts,p_ends) or p_ends<=clock_timestamp() then
   raise exception 'Calendar event is not eligible for voting' using errcode='42501';
 end if;
 -- Serialize score updates and recheck expiry after waiting. The URL and exact
 -- start/end are part of the key; a caller cannot extend an existing poll's end.
 perform pg_advisory_xact_lock(hashtextextended(p_listing,20261230));
 if p_ends<=clock_timestamp() then raise exception 'Calendar event expired' using errcode='42501'; end if;
 if p_vote=0 then
   delete from public.calendar_votes v where v.listing_id=p_listing and v.user_id=actor;
 else
   insert into public.calendar_votes(listing_id,user_id,source_url,starts_at,ends_at,value)
   values(p_listing,actor,p_url,p_starts,p_ends,p_vote)
   on conflict on constraint calendar_votes_pkey do update set value=excluded.value,updated_at=now();
 end if;
 return query select p_listing,coalesce(sum(v.value),0)::bigint,
   coalesce(max(v.value) filter(where v.user_id=actor),0)::smallint
 from public.calendar_votes v where v.listing_id=p_listing and v.ends_at>clock_timestamp();
end;
$$;
revoke all on function public.set_calendar_vote(text,text,timestamptz,timestamptz,smallint) from public,anon;
grant execute on function public.set_calendar_vote(text,text,timestamptz,timestamptz,smallint) to authenticated;

commit;
