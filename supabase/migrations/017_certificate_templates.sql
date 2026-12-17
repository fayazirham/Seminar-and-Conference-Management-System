-- ============================================================================
-- 017_certificate_templates.sql
-- Template sertifikat konfiguratif global dan snapshot saat penerbitan.
-- ============================================================================

create table if not exists public.certificate_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  background_color text not null default '#FCFDFB',
  primary_color text not null default '#263A30',
  secondary_color text not null default '#6F8B21',
  text_color text not null default '#182321',
  border_style text not null default 'double'
    check (border_style in ('none', 'simple', 'double')),
  title_text text not null default 'SERTIFIKAT PENGHARGAAN',
  subtitle_text text not null default 'Diberikan kepada:',
  issuer_name text not null default 'Dekanat Fakultas Sains & Teknologi',
  logo_url text,
  signature_url text,
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists certificate_templates_one_default_idx
  on public.certificate_templates (is_default)
  where is_default = true;

alter table public.certificates
  add column if not exists template_snapshot jsonb;

insert into public.certificate_templates (
  name, description, background_color, primary_color, secondary_color,
  text_color, border_style, title_text, subtitle_text, issuer_name,
  is_default, is_active
)
select
  'Sertifikat Hijau FST',
  'Template default SeminarHub.',
  '#FCFDFB',
  '#263A30',
  '#6F8B21',
  '#182321',
  'double',
  'SERTIFIKAT PENGHARGAAN',
  'Diberikan kepada:',
  'Dekanat Fakultas Sains & Teknologi',
  true,
  true
where not exists (select 1 from public.certificate_templates);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'certificate-assets',
  'certificate-assets',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

alter table public.certificate_templates enable row level security;

drop policy if exists "Admins manage certificate templates" on public.certificate_templates;
create policy "Admins manage certificate templates"
  on public.certificate_templates for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Public can read active certificate templates" on public.certificate_templates;
create policy "Public can read active certificate templates"
  on public.certificate_templates for select to anon, authenticated
  using (is_active = true);

drop policy if exists "Public can read certificate assets" on storage.objects;
create policy "Public can read certificate assets"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'certificate-assets');

drop policy if exists "Admins upload certificate assets" on storage.objects;
create policy "Admins upload certificate assets"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'certificate-assets' and (select public.is_admin()));

drop policy if exists "Admins update certificate assets" on storage.objects;
create policy "Admins update certificate assets"
  on storage.objects for update to authenticated
  using (bucket_id = 'certificate-assets' and (select public.is_admin()))
  with check (bucket_id = 'certificate-assets' and (select public.is_admin()));

drop policy if exists "Admins delete certificate assets" on storage.objects;
create policy "Admins delete certificate assets"
  on storage.objects for delete to authenticated
  using (bucket_id = 'certificate-assets' and (select public.is_admin()));

notify pgrst, 'reload schema';
