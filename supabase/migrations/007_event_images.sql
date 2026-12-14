-- ============================================================================
-- 007_event_images.sql
-- Gambar acara disimpan di bucket publik, metadata URL ada pada events.image_url.
-- ============================================================================

alter table public.events
  add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'event-images',
  'event-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read event images" on storage.objects;
create policy "Public can read event images"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'event-images');

drop policy if exists "Admins upload event images" on storage.objects;
create policy "Admins upload event images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'event-images' and (select public.is_admin()));

drop policy if exists "Admins update event images" on storage.objects;
create policy "Admins update event images"
  on storage.objects for update to authenticated
  using (bucket_id = 'event-images' and (select public.is_admin()))
  with check (bucket_id = 'event-images' and (select public.is_admin()));

drop policy if exists "Admins delete event images" on storage.objects;
create policy "Admins delete event images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'event-images' and (select public.is_admin()));

notify pgrst, 'reload schema';
