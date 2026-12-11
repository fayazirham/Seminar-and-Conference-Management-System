# Seminar Management

Aplikasi web Seminar and Conference Management System menggunakan React, TypeScript, Vite, dan Supabase.

## Persiapan

1. Gunakan Node.js versi 20.19+ atau 22.12+.
2. Pasang dependensi dengan `npm install`.
3. Salin `.env.example` menjadi `.env.local`, lalu isi URL project dan anon/publishable key dari Supabase.
4. Jalankan aplikasi dengan `npm run dev`.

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
    auth/
    dashboard/
    events/
    speakers/
    registrations/
    schedule/
    papers/
    payments/
    certificates/
    reviews/
    users/
  lib/                 # Klien Supabase dan integrasi eksternal
  shared/              # Komponen, hooks, dan utilitas lintas fitur
  styles/              # Gaya global dan token desain
```

Jangan pernah menaruh Supabase `service_role` key di aplikasi browser. Akses data harus dilindungi dengan Row Level Security (RLS).
