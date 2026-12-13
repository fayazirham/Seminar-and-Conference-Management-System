-- ============================================================================
-- 005_seed_categories.sql
-- Seed kategori kegiatan. Idempoten (aman dijalankan berulang).
-- Catatan: slug berawalan "konferensi" dibutuhkan policy upload makalah.
-- ============================================================================

insert into public.categories (name, slug, description) values
  ('Seminar Nasional', 'seminar-nasional', 'Seminar skala nasional dengan pembicara dari dalam negeri.'),
  ('Seminar Internasional', 'seminar-internasional', 'Seminar skala internasional dengan pembicara lintas negara.'),
  ('Konferensi', 'konferensi', 'Konferensi akademik/ilmiah dengan sesi paper dan presentasi.'),
  ('Workshop', 'workshop', 'Pelatihan praktis dengan sesi hands-on dan pembimbing.'),
  ('Webinar', 'webinar', 'Seminar daring yang diselenggarakan secara virtual.')
on conflict (slug) do nothing;
