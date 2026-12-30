begin;
update public.sponsor_control set enabled=true,access_approved=true,permission_note='Synthetic image test only',
 token_sha256=encode(sha256(convert_to('image-test-token','UTF8')),'hex'),next_attempt_at=null where id=1;
set local role anon;
do $$ declare claim jsonb; image jsonb; digest text; offer jsonb;
begin
 digest:=encode(sha256(decode('ffd8ff000000000000000000','hex')),'hex');
 image:=jsonb_build_object('id',digest,'content_type','image/jpeg','body_base64',encode(decode('ffd8ff000000000000000000','hex'),'base64'));
 claim:=public.sponsor_job('image-test-token','claim',null,null,'{"jobKey":"image-test"}');
 begin
  perform public.store_sponsor_image('wrong',(claim->>'runId')::uuid,(claim->>'lease')::uuid,image);
  raise exception 'Wrong token accepted';
 exception when insufficient_privilege then null; end;
 begin
  perform public.store_sponsor_image('image-test-token',(claim->>'runId')::uuid,gen_random_uuid(),image);
  raise exception 'Wrong lease accepted';
 exception when insufficient_privilege then null; end;
 perform public.store_sponsor_image('image-test-token',(claim->>'runId')::uuid,(claim->>'lease')::uuid,image);
 perform public.store_sponsor_image('image-test-token',(claim->>'runId')::uuid,(claim->>'lease')::uuid,image);
 if exists(select 1 from public.sponsor_images) then raise exception 'Unpublished asset leaked'; end if;
 offer:=jsonb_build_object('id',repeat('c',64),'title','Synthetic image deal','terms','Purchase required','conditions','Fixture only',
  'position',0,'valid_from',null,'valid_until',null,'image_id',digest,'image_alt','Synthetic photo');
 perform public.sponsor_job('image-test-token','finish',(claim->>'runId')::uuid,(claim->>'lease')::uuid,
  jsonb_build_object('snapshot',jsonb_build_object('offers',jsonb_build_array(offer))));
 if (select count(*) from public.sponsor_images)<>1 then raise exception 'Missing or duplicated published asset'; end if;
 if not exists(select 1 from public.sponsor_offers where image_id=digest and image_alt='Synthetic photo') then raise exception 'Image association lost'; end if;
 begin
  perform public.store_sponsor_image('image-test-token',(claim->>'runId')::uuid,(claim->>'lease')::uuid,image);
  raise exception 'Finished lease accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.sponsor_control set healthy=false;
set local role anon;
do $$ begin
 if exists(select 1 from public.sponsor_images) then raise exception 'Unhealthy sponsor image leaked'; end if;
end $$;
reset role;
rollback;
