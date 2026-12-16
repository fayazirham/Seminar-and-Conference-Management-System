-- ============================================================================
-- 014_event_delete_cascade.sql
-- Menghapus event beserta seluruh data terkait secara berantai.
-- ============================================================================

-- Pendaftaran ikut terhapus saat event dihapus
alter table public.registration
  drop constraint if exists registration_event_id_fkey;
alter table public.registration
  add constraint registration_event_id_fkey
  foreign key (event_id) references public.events (id) on delete cascade;

-- Sertifikat ikut terhapus saat pendaftaran/event dihapus
alter table public.certificates
  drop constraint if exists certificates_registration_id_fkey;
alter table public.certificates
  add constraint certificates_registration_id_fkey
  foreign key (registration_id) references public.registration (id) on delete cascade;

-- Kategori pendaftaran ikut terhapus; registrasi yang tersisa tidak memblokir
alter table public.registration
  drop constraint if exists registration_registration_category_id_fkey;
alter table public.registration
  add constraint registration_registration_category_id_fkey
  foreign key (registration_category_id)
  references public.event_registration_categories (id)
  on delete set null;

-- Dokumen ikut terhapus saat persyaratan dihapus
alter table public.registration_documents
  drop constraint if exists registration_documents_requirement_id_fkey;
alter table public.registration_documents
  add constraint registration_documents_requirement_id_fkey
  foreign key (requirement_id)
  references public.registration_requirements (id)
  on delete cascade;

notify pgrst, 'reload schema';
