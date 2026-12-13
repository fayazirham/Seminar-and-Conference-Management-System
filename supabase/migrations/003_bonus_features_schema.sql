-- ============================================================================
-- 003_bonus_features_schema.sql
-- Penambahan Skema Fitur Bonus: Pembayaran, Rating/Ulasan, Notifikasi & QR Publik
-- ============================================================================

-- 1. Tambah kolom pembayaran pada tabel registration
ALTER TABLE public.registration
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'verified', 'rejected')),
  ADD COLUMN IF NOT EXISTS payment_proof_url text;

-- 2. Buat tabel event_reviews (Rating & Komentar Peserta)
CREATE TABLE IF NOT EXISTS public.event_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  participant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, participant_id)
);

-- 3. Buat tabel notifications (Notifikasi Sistem & Log Aktivitas)
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Aktifkan Row-Level Security (RLS)
ALTER TABLE public.event_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Kebijakan RLS untuk event_reviews
DROP POLICY IF EXISTS "Public can view event reviews" ON public.event_reviews;
CREATE POLICY "Public can view event reviews"
  ON public.event_reviews FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Participants can insert own review" ON public.event_reviews;
CREATE POLICY "Participants can insert own review"
  ON public.event_reviews FOR INSERT
  WITH CHECK (auth.uid() = participant_id);

DROP POLICY IF EXISTS "Participants can update own review" ON public.event_reviews;
CREATE POLICY "Participants can update own review"
  ON public.event_reviews FOR UPDATE
  USING (auth.uid() = participant_id);

-- Kebijakan RLS untuk notifications
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can insert notifications" ON public.notifications;
CREATE POLICY "Authenticated users can insert notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- 5. Akses Publik untuk Validasi Keaslian Sertifikat via Kode Unik / QR Code
DROP POLICY IF EXISTS "Public can verify certificates by code" ON public.certificates;
CREATE POLICY "Public can verify certificates by code"
  ON public.certificates FOR SELECT
  USING (true);