-- ============================================================================
-- 011_batch1_alignment.sql
-- Penyelarasan Batch 1: kategori default otomatis untuk event baru, RPC
-- agregat kuota, dan policy insert makalah berbasis kategori pendaftaran.
-- ============================================================================

-- 1. Setiap event baru otomatis mendapat kategori default "Peserta Umum"
create or replace function public.handle_new_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.event_registration_categories (
    event_id, name, slug, description, price, capacity, sort_order
  )
  values (
    new.id,
    'Peserta Umum',
    'peserta-umum',
    'Kategori pendaftaran bawaan.',
    new.registration_fee,
    null,
    0
  )
  on conflict (event_id, slug) do nothing;

  return new;
end;
$$;

drop trigger if exists on_event_created on public.events;
create trigger on_event_created
  after insert on public.events
  for each row execute function public.handle_new_event();

-- 2. Backfill event yang belum memiliki kategori pendaftaran
insert into public.event_registration_categories (
  event_id, name, slug, description, price, capacity, sort_order
)
select
  e.id,
  'Peserta Umum',
  'peserta-umum',
  'Kategori pendaftaran bawaan.',
  e.registration_fee,
  null,
  0
from public.events e
where not exists (
  select 1
  from public.event_registration_categories c
  where c.event_id = e.id
);

-- 3. RPC agregat jumlah pendaftaran aktif (tanpa PII) untuk tampilan kuota
create or replace function public.event_registration_counts()
returns table (
  event_id uuid,
  registration_category_id uuid,
  active_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    event_id,
    registration_category_id,
    count(*)::bigint as active_count
  from public.registration
  where status <> 'rejected'
  group by event_id, registration_category_id;
$$;

revoke all on function public.event_registration_counts() from public;
grant execute on function public.event_registration_counts() to anon, authenticated;

-- 4. Policy insert makalah: mendukung model kategori pendaftaran baru
--    (requirement_type = 'paper') tanpa memutus jalur lama berbasis slug.
drop policy if exists "Participants can upload papers for accepted registrations" on public.papers;
create policy "Participants can upload papers for their registration"
  on public.papers for insert to authenticated
  with check (
    review_status = 'submitted'
    and exists (
      select 1
      from public.registration r
      join public.events e on e.id = r.event_id
      join public.categories c on c.id = e.category_id
      where r.id = registration_id
        and r.participant_id = (select auth.uid())
        and r.status in ('pending', 'accepted')
        and (
          c.slug like 'konferensi%'
          or exists (
            select 1 from public.registration_requirements rr
            where rr.registration_category_id = r.registration_category_id
              and rr.requirement_type = 'paper'
          )
        )
    )
  );

notify pgrst, 'reload schema';
