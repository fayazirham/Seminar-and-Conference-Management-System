-- ============================================================================
-- 006_reconcile_registration_payment.sql
-- Rekonsiliasi kolom pembayaran pada tabel registration. Idempoten dan aman
-- dijalankan pada database yang 003-nya hanya terterapkan sebagian.
-- ============================================================================

alter table public.registration
  add column if not exists payment_status text,
  add column if not exists payment_proof_url text,
  add column if not exists payment_verified_at timestamptz;

-- Normalisasi nilai kosong sebelum memasang default/not null
update public.registration
set payment_status = 'pending'
where payment_status is null;

alter table public.registration
  alter column payment_status set default 'pending';

alter table public.registration
  alter column payment_status set not null;

-- Pastikan constraint status pembayaran memakai himpunan nilai yang dipakai aplikasi
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'registration_payment_status_check'
      and conrelid = 'public.registration'::regclass
  ) then
    alter table public.registration
      add constraint registration_payment_status_check
      check (payment_status in ('pending', 'verified', 'rejected'));
  end if;
end $$;

-- Segarkan schema cache PostgREST agar kolom baru langsung dikenali API
notify pgrst, 'reload schema';
