# Supabase Database

Database schema migrations are stored in `migrations/`.

## Apply the schema (in order)

1. Open your Supabase project and go to **SQL Editor**.
2. Run the migrations in numeric order:
   - `001_initial_schema.sql` — tabel inti, fungsi `is_admin()`, RLS, dan trigger profil.
   - `002_signup_profile_metadata.sql` — trigger Auth menyimpan NIM/NIP, telepon, dan institusi dari form signup.
   - `003_bonus_features_schema.sql` — kolom pembayaran, tabel `event_reviews` dan `notifications`, policy publik sertifikat.
   - `004_alignment_fixes.sql` — kolom `payment_verified_at`, bucket Storage publik (`payment-proofs`, `conference-papers`), pengetatan policy notifikasi, RPC `verify_certificate`, dan policy update makalah peserta.
   - `005_seed_categories.sql` — seed kategori kegiatan (idempoten).
   - `006_reconcile_registration_payment.sql` — memastikan kolom pembayaran pada `registration` lengkap (idempoten) dan menyegarkan schema cache PostgREST.
   - `007_event_images.sql` — kolom `events.image_url` dan bucket publik `event-images`; upload/hapus dibatasi untuk admin, file JPEG/PNG/WebP maksimal 5 MB.
   - `008_registration_categories.sql` — kategori pendaftaran per event, kuota kategori, aturan NIM/NIP/kartu mahasiswa, dan snapshot kategori pada `registration`.
   - `009_registration_documents.sql` — persyaratan dokumen berlabel, tabel dokumen pendaftaran, bucket privat `registration-documents`, dan RLS peserta/admin.
   - `010_register_for_category.sql` — RPC transactional untuk validasi event/kategori, duplikasi, kuota total/kategori, pembayaran, NIM/NIP, paper, dan dokumen.
   - `011_batch1_alignment.sql` — trigger kategori default `Peserta Umum` untuk event baru (plus backfill), RPC agregat `event_registration_counts()`, dan policy insert makalah yang mendukung kategori pendaftaran berbasis requirement.
   - `012_document_review_and_requirements.sql` — `is_active` dan unique index requirement, status review dokumen, sinkronisasi flag kartu mahasiswa, RPC pendaftaran berbasis requirement aktif, serta kategori pada `verify_certificate`.
   - `013_registration_cancellation.sql` — status `cancelled`, `cancelled_at`, unique index pendaftaran aktif, RPC `cancel_registration`, kuota mengabaikan baris batal, dan cooldown daftar ulang 1 jam.
   - `014_event_delete_cascade.sql` — foreign key cascade agar event dapat dihapus bersama pendaftaran, makalah, dokumen, sertifikat, kategori pendaftaran, rundown, dan review.
   - `015_event_delivery_mode.sql` — moda `offline/online/hybrid`, tabel link meeting privat, RLS peserta accepted/attended, dan RPC e-ticket.
   - `016_role_notifications.sql` — notifikasi pendaftaran baru/pembatalan khusus admin melalui trigger; notifikasi peserta tetap ditujukan ke user peserta.
   - `017_certificate_templates.sql` — template sertifikat default, snapshot desain pada sertifikat, dan bucket publik asset logo/tanda tangan.
   - `018_certificate_institution_name.sql` — nama lembaga yang dapat diubah dan tampil di atas judul sertifikat.
   - `019_event_review_attended_rls.sql` — rating hanya dapat dibuat/diubah oleh peserta yang berstatus `attended` pada event yang sama.
   - `020_profile_avatar.sql` — kolom `profiles.avatar_url` dan bucket publik `profile-avatars` untuk foto profil JPEG/PNG/WebP maksimal 5 MB.
   Do not rerun `001` on a database that already has these tables.
3. Register the administrator account through the app/Auth first. The auth trigger creates its profile with the `participant` role.
4. In SQL Editor, promote that account explicitly:

   ```sql
   update public.profiles
   set role = 'admin'
   where lower(trim(email)) = lower(trim('admin@example.com'));
   ```

5. Replace the example email with the administrator's registered email.

The migrations create the schema, initial row-level security policies, and public Storage buckets for payment proofs and conference papers. Conference categories must use a slug starting with `konferensi` (for example, `konferensi` or `konferensi-internasional`) for paper uploads to be allowed by RLS.

Migration 008 creates a default `Peserta Umum` category for every existing event and backfills existing registrations with that category. Migration 009 does not yet change the participant registration UI; that is implemented in the next application phase.

Public certificate verification uses the security-definer RPC `public.verify_certificate(code)` so certificate PDF paths are not exposed publicly.

Do not put a Supabase `service_role` or secret key in the frontend. Use only the project's publishable/anon key in `.env.local` and keep RLS enabled.
