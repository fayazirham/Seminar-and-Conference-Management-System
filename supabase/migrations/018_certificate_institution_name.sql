-- ============================================================================
-- 018_certificate_institution_name.sql
-- Nama lembaga yang tampil di atas judul sertifikat.
-- ============================================================================

alter table public.certificate_templates
  add column if not exists institution_name text not null default 'FAKULTAS SAINS DAN TEKNOLOGI • SEMINARHUB';

notify pgrst, 'reload schema';
