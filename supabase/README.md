# Supabase Database

Database schema migrations are stored in `migrations/`.

## Apply the initial schema

1. Open your Supabase project and go to **SQL Editor**.
2. If you already ran `001_initial_schema.sql`, run `migrations/002_signup_profile_metadata.sql` now. It updates the Auth trigger to store NIM/NIP, phone, and institution from the sign-up form. Do not rerun the initial schema on a database that already has these tables.
3. For a fresh database, run `migrations/001_initial_schema.sql` first, then `migrations/002_signup_profile_metadata.sql`.
4. Register the administrator account through the app/Auth first. The auth trigger creates its profile with the `participant` role.
5. In SQL Editor, promote that account explicitly:

   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'admin@example.com';
   ```

6. Replace the example email with the administrator's registered email.

The migration creates the schema and initial row-level security policies. Conference categories must use a slug starting with `konferensi` (for example, `konferensi` or `konferensi-internasional`) for paper uploads to be allowed by RLS. It does not create Storage buckets or Storage object policies; configure those separately before uploading speaker photos, papers, or certificate PDFs.

Do not put a Supabase `service_role` or secret key in the frontend. Use only the project's publishable/anon key in `.env.local` and keep RLS enabled.
