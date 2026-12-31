begin;

alter table public.listing_submissions drop constraint listing_submissions_origin_check;
alter table public.listing_submissions add constraint listing_submissions_origin_check
  check(origin in ('typeform','import','website'));

-- Public intake can only append a pending candidate, never read the inbox,
-- grant a role or create a published listing. Validate direct RPC calls too.
create function public.submit_website_food(p_fields jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare f jsonb; k text; max_length integer; starts timestamptz; ends timestamptz;
begin
  if p_fields is null or jsonb_typeof(p_fields)<>'object' or pg_column_size(p_fields)>24000 then
    raise exception 'Invalid submission';
  end if;
  select jsonb_object_agg(key,value) into f from jsonb_each(p_fields)
    where key=any(array['title','organizer','category','campus','venue','address','start_date','start_time',
      'end_date','end_time','what_is_free','conditions','pricing','requires_purchase','requires_paid_ticket',
      'source_link','recurring_schedule','private_contact']);
  foreach k in array array['title','organizer','venue','address','start_date','start_time','end_date','end_time','what_is_free','conditions','source_link'] loop
    max_length:=case k when 'title' then 160 when 'organizer' then 160 when 'venue' then 240 when 'address' then 400
      when 'what_is_free' then 3000 when 'conditions' then 2000 when 'source_link' then 2000
      when 'start_date' then 10 when 'end_date' then 10 else 5 end;
    if jsonb_typeof(f->k) is distinct from 'string' or length(trim(f->>k))=0 or length(f->>k)>max_length then
      raise exception 'Invalid field';
    end if;
  end loop;
  foreach k in array array['recurring_schedule','private_contact'] loop
    if f ? k and (jsonb_typeof(f->k)<>'string' or length(f->>k)>case k when 'private_contact' then 254 else 2000 end) then
      raise exception 'Invalid optional field';
    end if;
  end loop;
  if f->>'category' is distinct from 'food' or f->>'pricing' is distinct from 'free'
    or (f->'requires_purchase') is distinct from 'false'::jsonb or (f->'requires_paid_ticket') is distinct from 'false'::jsonb
    or coalesce(f->>'campus','') not in ('waterloo','laurier','community')
    or f->>'source_link' !~* '^https?://[^[:space:]/@]+([/?#][^[:space:]]*)?$'
    or f->>'start_date' !~ '^\d{4}-\d{2}-\d{2}$' or f->>'end_date' !~ '^\d{4}-\d{2}-\d{2}$'
    or f->>'start_time' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or f->>'end_time' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception 'Invalid free food offer';
  end if;
  starts:=((f->>'start_date')||' '||(f->>'start_time'))::timestamp at time zone 'America/Toronto';
  ends:=((f->>'end_date')||' '||(f->>'end_time'))::timestamp at time zone 'America/Toronto';
  if ends<=starts or ends<=now() then raise exception 'Invalid dates'; end if;

  -- Serialize intake to enforce the cap across application instances. Identical
  -- retries within a day succeed without producing duplicate review work.
  perform pg_advisory_xact_lock(310011);
  if exists(select 1 from public.listing_submissions where origin='website' and fields=f and received_at>now()-interval '1 day') then return; end if;
  if (select count(*) from public.listing_submissions where origin='website' and received_at>now()-interval '1 hour')>=200 then
    raise exception 'Please try again later';
  end if;
  insert into public.listing_submissions(origin,submission_key,fields,original_fields,provenance)
    values('website','website:'||gen_random_uuid()::text,f,f-'private_contact',jsonb_build_object('channel','website'));
end;
$$;
revoke all on function public.submit_website_food(jsonb) from public;
grant execute on function public.submit_website_food(jsonb) to anon,authenticated;
commit;
