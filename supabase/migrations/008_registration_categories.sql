-- ============================================================================
-- 008_registration_categories.sql
-- Kategori pendaftaran dinamis per event dan snapshot pada registration.
-- ============================================================================

create table if not exists public.event_registration_categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  price numeric(12, 2) not null default 0 check (price >= 0),
  capacity integer check (capacity is null or capacity > 0),
  requires_student_number boolean not null default false,
  requires_student_card boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (event_id, slug)
);

alter table public.registration
  add column if not exists registration_category_id uuid,
  add column if not exists registration_price numeric(12, 2),
  add column if not exists registration_category_name text,
  add column if not exists student_or_employee_number_snapshot text;

alter table public.registration
  drop constraint if exists registration_registration_category_id_fkey;

alter table public.registration
  add constraint registration_registration_category_id_fkey
  foreign key (registration_category_id)
  references public.event_registration_categories (id)
  on delete restrict;

-- Preserve existing registrations by assigning one default category per event.
insert into public.event_registration_categories (
  event_id,
  name,
  slug,
  description,
  price,
  capacity,
  sort_order
)
select
  e.id,
  'Peserta Umum',
  'peserta-umum',
  'Kategori pendaftaran bawaan untuk data dan pendaftaran umum.',
  e.registration_fee,
  e.capacity,
  0
from public.events e
where not exists (
  select 1
  from public.event_registration_categories c
  where c.event_id = e.id
);

update public.registration r
set
  registration_category_id = c.id,
  registration_price = coalesce(r.registration_price, c.price),
  registration_category_name = coalesce(r.registration_category_name, c.name)
from public.event_registration_categories c
where c.event_id = r.event_id
  and r.registration_category_id is null;

alter table public.event_registration_categories enable row level security;

drop policy if exists "Active registration categories are publicly readable" on public.event_registration_categories;
create policy "Active registration categories are publicly readable"
  on public.event_registration_categories for select to anon, authenticated
  using (
    (is_active and exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    ))
    or (select public.is_admin())
  );

drop policy if exists "Admins manage registration categories" on public.event_registration_categories;
create policy "Admins manage registration categories"
  on public.event_registration_categories for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create index if not exists event_registration_categories_event_idx
  on public.event_registration_categories (event_id, is_active, sort_order);

create index if not exists registration_category_idx
  on public.registration (registration_category_id);

notify pgrst, 'reload schema';
