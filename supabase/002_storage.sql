-- public-media: anyone with the URL. private-media: guest/... for signed-in roles, everything else admin only.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
select b,b,b='public-media',52428800,array['image/jpeg','image/png','image/webp','image/gif','audio/mpeg','video/mp4','application/pdf']
from unnest(array['public-media','private-media']) b;
create policy media_admin on storage.objects for all to authenticated
  using (bucket_id in ('public-media','private-media') and public.is_admin())
  with check (bucket_id in ('public-media','private-media') and public.is_admin());
create policy media_guest on storage.objects for select to authenticated
  using (bucket_id='private-media' and name like 'guest/%' and public.can_see('guest'));
