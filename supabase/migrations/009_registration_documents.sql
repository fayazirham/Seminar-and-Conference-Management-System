-- ============================================================================
-- 009_registration_documents.sql
-- Persyaratan dokumen berlabel dan penyimpanan privat dokumen pendaftaran.
-- ============================================================================

create table if not exists public.registration_requirements (
  id uuid primary key default gen_random_uuid(),
  registration_category_id uuid not null references public.event_registration_categories (id) on delete cascade,
  label text not null,
  requirement_type text not null default 'custom'
    check (requirement_type in ('student_card', 'paper', 'custom')),
  is_required boolean not null default true,
  allowed_mime_types text[] not null default array['application/pdf']::text[],
  max_file_size integer not null default 10485760 check (max_file_size > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.registration_documents (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registration (id) on delete cascade,
  requirement_id uuid not null references public.registration_requirements (id) on delete restrict,
  label_snapshot text not null,
  file_path text not null,
  original_name text not null,
  mime_type text not null,
  file_size integer not null check (file_size > 0),
  uploaded_at timestamptz not null default now(),
  unique (registration_id, requirement_id)
);

insert into storage.buckets (id, name, public, file_size_limit)
values ('registration-documents', 'registration-documents', false, 10485760)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit;

alter table public.registration_requirements enable row level security;
alter table public.registration_documents enable row level security;

drop policy if exists "Active requirements are publicly readable" on public.registration_requirements;
create policy "Active requirements are publicly readable"
  on public.registration_requirements for select to anon, authenticated
  using (
    exists (
      select 1
      from public.event_registration_categories c
      join public.events e on e.id = c.event_id
      where c.id = registration_category_id
        and c.is_active
        and e.status = 'published'
    )
    or (select public.is_admin())
  );

drop policy if exists "Admins manage registration requirements" on public.registration_requirements;
create policy "Admins manage registration requirements"
  on public.registration_requirements for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Participants read own registration documents" on public.registration_documents;
create policy "Participants read own registration documents"
  on public.registration_documents for select to authenticated
  using (
    exists (
      select 1 from public.registration r
      where r.id = registration_id and r.participant_id = (select auth.uid())
    )
    or (select public.is_admin())
  );

drop policy if exists "Participants upload own registration documents" on public.registration_documents;
create policy "Participants upload own registration documents"
  on public.registration_documents for insert to authenticated
  with check (
    exists (
      select 1 from public.registration r
      where r.id = registration_id and r.participant_id = (select auth.uid())
    )
  );

drop policy if exists "Participants update own registration documents" on public.registration_documents;
create policy "Participants update own registration documents"
  on public.registration_documents for update to authenticated
  using (
    exists (
      select 1 from public.registration r
      where r.id = registration_id and r.participant_id = (select auth.uid())
    )
    or (select public.is_admin())
  )
  with check (
    exists (
      select 1 from public.registration r
      where r.id = registration_id and r.participant_id = (select auth.uid())
    )
    or (select public.is_admin())
  );

drop policy if exists "Participants delete own registration documents" on public.registration_documents;
create policy "Participants delete own registration documents"
  on public.registration_documents for delete to authenticated
  using (
    exists (
      select 1 from public.registration r
      where r.id = registration_id and r.participant_id = (select auth.uid())
    )
    or (select public.is_admin())
  );

drop policy if exists "Users read own registration document files" on storage.objects;
create policy "Users read own registration document files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'registration-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
    )
  );

drop policy if exists "Participants upload registration document files" on storage.objects;
create policy "Participants upload registration document files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'registration-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users update own registration document files" on storage.objects;
create policy "Users update own registration document files"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'registration-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
    )
  )
  with check (
    bucket_id = 'registration-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
    )
  );

drop policy if exists "Users delete own registration document files" on storage.objects;
create policy "Users delete own registration document files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'registration-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
    )
  );

create index if not exists registration_requirements_category_idx
  on public.registration_requirements (registration_category_id, sort_order);

create index if not exists registration_documents_registration_idx
  on public.registration_documents (registration_id);

notify pgrst, 'reload schema';
