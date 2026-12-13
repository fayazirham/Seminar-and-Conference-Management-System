-- ============================================================================
-- 004_alignment_fixes.sql
-- Rekonsiliasi skema setelah 003 (sudah diterapkan): kolom audit pembayaran,
-- bucket storage publik, pengetatan policy notifikasi, dan verifikasi
-- sertifikat publik via RPC tanpa mengekspos berkas PDF.
-- ============================================================================

-- 1. Kolom audit verifikasi pembayaran (dipakai UI admin)
alter table public.registration
  add column if not exists payment_verified_at timestamptz;

-- 2. Bucket storage publik untuk bukti pembayaran & makalah konferensi
insert into storage.buckets (id, name, public)
values
  ('payment-proofs', 'payment-proofs', true),
  ('conference-papers', 'conference-papers', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "Payment and paper files are publicly readable" on storage.objects;
create policy "Payment and paper files are publicly readable"
  on storage.objects for select to anon, authenticated
  using (bucket_id in ('payment-proofs', 'conference-papers'));

drop policy if exists "Participants upload own payment and paper files" on storage.objects;
create policy "Participants upload own payment and paper files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('payment-proofs', 'conference-papers')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Participants update own payment and paper files" on storage.objects;
create policy "Participants update own payment and paper files"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('payment-proofs', 'conference-papers')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('payment-proofs', 'conference-papers')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 3. Notifikasi: pengguna hanya boleh menulis notifikasi miliknya, admin boleh semua
drop policy if exists "Authenticated users can insert notifications" on public.notifications;
drop policy if exists "Users can insert own notifications" on public.notifications;
create policy "Users can insert own notifications"
  on public.notifications for insert to authenticated
  with check (user_id = (select auth.uid()) or (select public.is_admin()));

-- 4. Verifikasi sertifikat publik memakai RPC, bukan policy SELECT terbuka
drop policy if exists "Public can verify certificates by code" on public.certificates;

create or replace function public.verify_certificate(cert_code text)
returns table (
  certificate_number text,
  issued_at timestamptz,
  participant_name text,
  event_title text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.certificate_number,
    c.issued_at,
    p.full_name as participant_name,
    e.title as event_title
  from public.certificates c
  join public.registration r on r.id = c.registration_id
  join public.profiles p on p.id = r.participant_id
  join public.events e on e.id = r.event_id
  where c.verification_code = cert_code
  limit 1;
$$;

revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- 5. Peserta boleh memperbarui makalahnya sendiri selama belum direview
drop policy if exists "Participants can update own papers before review" on public.papers;
create policy "Participants can update own papers before review"
  on public.papers for update to authenticated
  using (
    review_status = 'submitted'
    and exists (
      select 1 from public.registration r
      where r.id = registration_id
        and r.participant_id = (select auth.uid())
    )
  )
  with check (
    review_status = 'submitted'
    and exists (
      select 1 from public.registration r
      where r.id = registration_id
        and r.participant_id = (select auth.uid())
    )
  );
