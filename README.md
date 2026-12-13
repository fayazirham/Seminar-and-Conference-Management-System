# Seminar Management

Aplikasi web Seminar and Conference Management System menggunakan React, TypeScript, Vite, dan Supabase.

## Persiapan Lokal

1. Gunakan Node.js versi 20.19+ atau 22.12+.
2. Pasang dependensi dengan `npm install`.
3. Salin `.env.example` menjadi `.env.local`, lalu isi URL project dan publishable/anon key dari Supabase.
4. Jalankan aplikasi dengan `npm run dev`.

## Setup Supabase Auth

### 1. Siapkan kredensial project

Di Supabase Dashboard, buka **Project Settings → API Keys** (pada sebagian dashboard ada di **Settings → API**). Salin **Project URL** dan **Publishable key**. Key lama yang bernama `anon` juga dapat digunakan. Isi `.env.local` seperti berikut:

```env
VITE_SUPABASE_URL=https://project-id.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_key_anda
```

Ganti contoh dengan nilai project Anda, lalu restart server Vite jika sedang berjalan. Jangan gunakan `service_role` atau secret key di frontend.

### 2. Siapkan database dan trigger profil

Migration database berada di `supabase/migrations/`.

- Untuk database baru, jalankan `001_initial_schema.sql`, lalu `002_signup_profile_metadata.sql`.
- Jika skema awal sudah dibuat sebelumnya, **jangan jalankan ulang migration 001**. Jalankan hanya `002_signup_profile_metadata.sql` agar nama, NIM/NIP, telepon, dan institusi yang dikirim saat signup disimpan ke `public.profiles`.

Cara menjalankan: buka **Supabase Dashboard → SQL Editor → New query**, salin isi file migration yang diperlukan, lalu klik **Run**. Migration 001 membuat trigger `on_auth_user_created` yang menambahkan satu baris profil untuk user baru. Role profil selalu dimulai sebagai `participant`.

### 3. Atur signup tanpa konfirmasi email (opsional untuk uji coba)

Jika ingin langsung mencoba tanpa SMTP:

1. Buka **Authentication → Sign In / Providers → Email**.
2. Pastikan provider Email dan pendaftaran user baru aktif.
3. Matikan **Confirm email**.
4. Simpan perubahan.

Jika muncul `email signups are disabled`, cek bahwa pendaftaran user baru tidak dinonaktifkan di pengaturan Authentication. Untuk aplikasi sungguhan, aktifkan kembali konfirmasi email dan atur SMTP.

### 4. Daftar sebagai peserta

1. Jalankan aplikasi dengan `npm run dev` dan buka `http://localhost:5173/signup`.
2. Isi nama lengkap, email, dan kata sandi minimal 8 karakter. NIM/NIP, nomor telepon, dan institusi bersifat opsional.
3. Klik **Buat akun peserta**.
4. Jika konfirmasi email aktif, konfirmasikan email sebelum login. Jika konfirmasi dimatikan, akun biasanya langsung mendapat sesi.
5. Pastikan akun muncul di **Authentication → Users** dan profilnya tersimpan di **Table Editor → profiles**.

Role tidak dipilih di formulir signup. Semua pendaftaran publik dibuat sebagai `participant`.

### 5. Login dan dashboard peserta

1. Buka `http://localhost:5173/login`.
2. Masukkan email dan kata sandi akun.
3. Peserta diarahkan ke `/participant`; admin diarahkan ke `/admin`.
4. Gunakan tombol **Keluar** untuk mengakhiri sesi.

### 6. Jadikan akun sebagai admin

Signup tidak boleh digunakan untuk membuat admin. Buat akun melalui formulir signup terlebih dahulu, lalu ubah role satu akun yang dipercaya melalui SQL Editor. Ganti alamat email dengan email persis milik akun tersebut:

```sql
update public.profiles
set role = 'admin'
where lower(trim(email)) = lower(trim('admin@example.com'))
returning id, email, role;
```

Pastikan hasil `returning` menunjukkan satu baris dengan `role = admin`. Setelah perubahan role, **keluar lalu login kembali** agar aplikasi memuat role terbaru.

Jika hasilnya 0 baris, periksa akun dan profil yang benar:

```sql
select
  u.id,
  u.email as auth_email,
  p.id as profile_id,
  p.email as profile_email,
  p.role
from auth.users as u
left join public.profiles as p on p.id = u.id
order by u.created_at desc;
```

Jika akun tidak muncul, pastikan aplikasi dan dashboard mengarah ke project Supabase yang sama. Jika `profile_id` kosong, periksa trigger `on_auth_user_created` dan log Auth/database.

## Fitur Bahasa (ID/EN)

Tersedia tombol `ID | EN` di header publik dan topbar area admin/peserta.

- Pilihan bahasa disimpan di `localStorage` browser (`seminarhub.language`) dan bertahan setelah refresh.
- Implementasi tanpa dependensi tambahan: kamus di `src/shared/i18n/dictionaries/` dan provider di `src/shared/i18n/LanguageContext.tsx`.
- Menambah teks baru: tambahkan key di `id.ts`, lalu isi terjemahan dengan key yang sama di `en.ts`. TypeScript akan menolak jika ada key yang hilang.

## Perilaku Akses

- Halaman `/` diarahkan ke landing page statis `public/landing.html`. Aplikasi React berjalan pada `/events`, `/login`, `/signup`, `/admin`, dan `/participant`.
- Tombol **Masuk** dan **Daftar** di landing menuju `/login` dan `/signup`; setelah berhasil, pengguna diarahkan ke dashboard sesuai role-nya (`/admin` atau `/participant`).
- Route `/admin/*` memerlukan sesi login dan role `admin` pada `public.profiles`.
- Route `/participant/*` memerlukan sesi login dan role `participant`.
- Peserta yang membuka `/admin` akan diarahkan kembali ke area peserta.
- Proteksi route di React menjaga navigasi UI; Row Level Security (RLS) Supabase tetap menjadi batas keamanan data yang utama.
- Pengunjung dapat mengakses `/events` tanpa login.
- Landing page memuat Tailwind dari CDN dan gambar eksternal, serta memiliki kamus bahasa sendiri di dalam `landing.html` (belum tersinkron dengan `seminarhub.language` milik aplikasi React).

## Troubleshooting Auth

- **`Email rate limit exceeded`**: jangan meminta email berulang kali. Untuk pengembangan, konfirmasi email dapat dimatikan; untuk penggunaan nyata, atur SMTP khusus di Authentication.
- **`Email signups are disabled`**: pastikan provider Email dan signup user baru aktif di pengaturan Authentication.
- **Login berhasil tetapi halaman profil tidak tersedia**: pastikan migration profil sudah dijalankan dan baris di `public.profiles` memiliki `id` yang sama dengan `auth.users.id`.
- **Role baru belum terbaca**: logout lalu login kembali.
- **Tidak bisa membuka dashboard admin**: verifikasi `public.profiles.role` bernilai `admin`, bukan `participant`.

## Perintah

- `npm run dev`: server pengembangan.
- `npm run build`: pemeriksaan TypeScript dan build produksi.
- `npm run lint`: pemeriksaan lint.
- `npm run preview`: pratinjau build produksi.

## Struktur source

```text
src/
  app/                 # Router dan layout aplikasi
  features/            # Modul berdasarkan domain/fitur
    auth/               # Signup, login, session, dan proteksi route
    admin/              # Dashboard dan halaman admin
    participant/        # Dashboard dan halaman peserta
    events/             # Katalog kegiatan publik
  lib/                 # Klien Supabase dan integrasi eksternal
  shared/              # Komponen, hooks, dan utilitas lintas fitur
  styles/              # Gaya global dan token desain
```

Jangan pernah menaruh Supabase `service_role` key di aplikasi browser. Akses data harus dilindungi dengan Row Level Security (RLS). Detail setup database tambahan ada di `supabase/README.md`.
