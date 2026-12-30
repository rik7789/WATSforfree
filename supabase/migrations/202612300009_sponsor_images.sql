begin;

-- Original source photos are copied into the app's existing database, so no
-- service-role key or public storage write permission is needed.
create table public.sponsor_images (
 id text primary key check(id ~ '^[a-f0-9]{64}$'),
 content_type text not null check(content_type in ('image/jpeg','image/png','image/webp')),
 body_base64 text not null check(length(body_base64) between 16 and 2000000),
 created_at timestamptz not null default now()
);
alter table public.sponsor_offers add column image_id text references public.sponsor_images(id);
alter table public.sponsor_offers add column image_alt text not null default '' check(length(image_alt)<=500);
grant select(image_id,image_alt) on public.sponsor_offers to anon,authenticated;
alter table public.sponsor_images enable row level security;
revoke all on public.sponsor_images from public,anon,authenticated;
grant select(id,content_type,body_base64) on public.sponsor_images to anon,authenticated;
create policy sponsor_images_public_read on public.sponsor_images for select to anon,authenticated using(
 public.sponsor_is_current() and exists(
  select 1 from public.sponsor_offers o where o.image_id=sponsor_images.id and o.active
   and o.verified_at<=now() and o.verified_until>now()
   and (o.valid_from is null or o.valid_from<=now()) and (o.valid_until is null or o.valid_until>now())
 )
);

create function public.store_sponsor_image(p_token text,p_run uuid,p_lease uuid,p_image jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare control public.sponsor_control; body bytea; mime text; digest text;
begin
 select * into strict control from public.sponsor_control where id=1 for update;
 if control.token_sha256 is null or control.token_sha256<>encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex')
  or not control.enabled or not control.access_approved or control.mode<>'public-page'
  or p_run is null or p_lease is null or p_run is distinct from control.active_run or p_lease is distinct from control.active_lease
  or control.lease_until is null or control.lease_until<=clock_timestamp()
 then raise exception 'Sponsor image denied' using errcode='42501'; end if;
 if pg_column_size(p_image)>2100000 or length(p_image->>'body_base64')>2000000 then raise exception 'Image too large'; end if;
 body:=decode(p_image->>'body_base64','base64'); mime:=p_image->>'content_type';
 digest:=encode(sha256(body),'hex');
 if body is null or octet_length(body) not between 12 and 1500000 or digest is distinct from p_image->>'id' then raise exception 'Invalid image'; end if;
 if not ((mime='image/jpeg' and substring(body from 1 for 3)=decode('ffd8ff','hex'))
  or (mime='image/png' and substring(body from 1 for 8)=decode('89504e470d0a1a0a','hex'))
  or (mime='image/webp' and substring(body from 1 for 4)=convert_to('RIFF','UTF8') and substring(body from 9 for 4)=convert_to('WEBP','UTF8')))
 then raise exception 'Invalid image format'; end if;
 -- Content addressing deduplicates retries and changes the URL when bytes change.
 insert into public.sponsor_images(id,content_type,body_base64) values(digest,mime,replace(encode(body,'base64'),E'\n','')) on conflict(id) do nothing;
end $$;
revoke all on function public.store_sponsor_image(text,uuid,uuid,jsonb) from public;
grant execute on function public.store_sponsor_image(text,uuid,uuid,jsonb) to anon,authenticated;

create or replace function public.apply_sponsor_snapshot(p_offers jsonb,p_origin text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare offer jsonb; old public.sponsor_offers; added integer:=0; changed integer:=0; retired integer:=0;
begin
 if jsonb_typeof(p_offers) is distinct from 'array' or jsonb_array_length(p_offers)>100 or pg_column_size(p_offers)>1000000 then raise exception 'Invalid sponsor snapshot'; end if;
 if (select count(*) from jsonb_array_elements(p_offers))<>(select count(distinct v->>'id') from jsonb_array_elements(p_offers) v) then raise exception 'Duplicate sponsor identity'; end if;
 for offer in select * from jsonb_array_elements(p_offers) loop
  if offer ? 'code' or offer ? 'codes' or offer ? 'image_source' then raise exception 'Unexpected source data'; end if;
  select * into old from public.sponsor_offers where id=offer->>'id';
  if old.id is null then added:=added+1;
  elsif (old.title,old.terms,old.conditions,old.valid_from,old.valid_until,old.active,old.image_id,old.image_alt) is distinct from
   (offer->>'title',offer->>'terms',offer->>'conditions',(offer->>'valid_from')::timestamptz,(offer->>'valid_until')::timestamptz,true,offer->>'image_id',coalesce(offer->>'image_alt','')) then changed:=changed+1; end if;
  insert into public.sponsor_offers(id,title,terms,conditions,valid_from,valid_until,position,active,verified_at,verified_until,origin,image_id,image_alt)
  values(offer->>'id',offer->>'title',offer->>'terms',offer->>'conditions',(offer->>'valid_from')::timestamptz,
   (offer->>'valid_until')::timestamptz,(offer->>'position')::integer,true,now(),now()+interval '30 hours',p_origin,offer->>'image_id',coalesce(offer->>'image_alt',''))
  on conflict(id) do update set title=excluded.title,terms=excluded.terms,conditions=excluded.conditions,
   valid_from=excluded.valid_from,valid_until=excluded.valid_until,position=excluded.position,active=true,
   verified_at=excluded.verified_at,verified_until=excluded.verified_until,origin=excluded.origin,image_id=excluded.image_id,image_alt=excluded.image_alt;
 end loop;
 update public.sponsor_offers set active=false where active and
  (id not in(select v->>'id' from jsonb_array_elements(p_offers) v) or valid_until<=now());
 get diagnostics retired=row_count;
 update public.sponsor_control set healthy=true,verified_at=now(),verified_until=now()+interval '30 hours',last_error=null where id=1;
 return jsonb_build_object('added',added,'changed',changed,'retired',retired,'received',jsonb_array_length(p_offers));
end $$;

commit;
