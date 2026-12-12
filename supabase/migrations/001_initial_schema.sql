-- Initial schema for Seminar and Conference Management System.
-- Run once in Supabase SQL Editor or through the Supabase CLI.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  student_or_employee_number text,
  email text not null default '',
  phone text,
  institution text,
  role text not null default 'participant'
    check (role in ('admin', 'participant')),
  preferred_language text not null default 'id'
    check (preferred_language in ('id', 'en')),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  created_by uuid not null references public.profiles (id) on delete restrict,
  title text not null,
  theme text,
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text not null default '',
  registration_fee numeric(12, 2) not null default 0 check (registration_fee >= 0),
  capacity integer check (capacity is null or capacity > 0),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  constraint events_valid_time check (ends_at > starts_at)
);

create table public.speaker (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  photo_path text,
  institution text,
  position text,
  bio text
);

create table public.event_speaker (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  speaker_id uuid not null references public.speaker (id) on delete restrict,
  event_role text not null check (event_role in ('speaker', 'moderator')),
  constraint event_speaker_unique_role unique (event_id, speaker_id, event_role)
);

create table public.schedule (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  speaker_id uuid references public.speaker (id) on delete set null,
  moderator_id uuid references public.profiles (id) on delete set null,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text,
  sort_order integer not null default 0,
  constraint schedule_valid_time check (ends_at > starts_at)
);

create table public.registration (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete restrict,
  participant_id uuid not null references public.profiles (id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'attended')),
  registered_at timestamptz not null default now(),
  attended_at timestamptz,
  constraint registration_one_per_event unique (event_id, participant_id),
  constraint registration_attendance_status check (
    (status = 'attended' and attended_at is not null)
    or (status <> 'attended' and attended_at is null)
  )
);

create table public.papers (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.registration (id) on delete cascade,
  title text not null,
  abstract text,
  file_path text not null,
  review_status text not null default 'submitted'
    check (review_status in ('submitted', 'under_review', 'accepted', 'rejected')),
  reviewer_notes text,
  uploaded_at timestamptz not null default now()
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.registration (id) on delete restrict,
  certificate_number text not null unique,
  pdf_path text not null,
  verification_code text not null unique,
  issued_at timestamptz not null default now()
);

create index events_category_id_idx on public.events (category_id);
create index events_created_by_idx on public.events (created_by);
create index events_status_starts_at_idx on public.events (status, starts_at);
create index event_speaker_speaker_id_idx on public.event_speaker (speaker_id);
create index schedule_event_time_idx on public.schedule (event_id, starts_at, sort_order);
create index registration_participant_id_idx on public.registration (participant_id);
create index registration_event_status_idx on public.registration (event_id, status);

-- New Auth users receive a participant profile. Promote the first/admin account
-- explicitly from the SQL Editor; role is never accepted from signup metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id,
    full_name,
    student_or_employee_number,
    email,
    phone,
    institution
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'student_or_employee_number', ''),
    coalesce(new.email, ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'institution', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.events enable row level security;
alter table public.speaker enable row level security;
alter table public.event_speaker enable row level security;
alter table public.schedule enable row level security;
alter table public.registration enable row level security;
alter table public.papers enable row level security;
alter table public.certificates enable row level security;

create policy "Profiles are visible to owner and admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "Users can create their participant profile"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and role = 'participant');

create policy "Users can update their profile without changing role"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = 'participant');

create policy "Admins can manage profiles"
  on public.profiles for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Categories are publicly readable"
  on public.categories for select to anon, authenticated
  using (true);

create policy "Admins can manage categories"
  on public.categories for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Published events are publicly readable"
  on public.events for select to anon, authenticated
  using (status = 'published' or (select public.is_admin()));

create policy "Admins can manage events"
  on public.events for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Speakers are publicly readable"
  on public.speaker for select to anon, authenticated
  using (true);

create policy "Admins can manage speakers"
  on public.speaker for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Published event speakers are publicly readable"
  on public.event_speaker for select to anon, authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    )
    or (select public.is_admin())
  );

create policy "Admins can manage event speakers"
  on public.event_speaker for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Published event schedules are publicly readable"
  on public.schedule for select to anon, authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    )
    or (select public.is_admin())
  );

create policy "Admins can manage schedules"
  on public.schedule for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Participants can read their registrations"
  on public.registration for select to authenticated
  using (participant_id = (select auth.uid()) or (select public.is_admin()));

create policy "Participants can register for published events"
  on public.registration for insert to authenticated
  with check (
    participant_id = (select auth.uid())
    and status = 'pending'
    and attended_at is null
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    )
  );

create policy "Admins can manage registrations"
  on public.registration for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Participants can read their papers"
  on public.papers for select to authenticated
  using (
    exists (
      select 1 from public.registration r
      where r.id = registration_id
        and (r.participant_id = (select auth.uid()) or (select public.is_admin()))
    )
  );

create policy "Participants can upload papers for accepted registrations"
  on public.papers for insert to authenticated
  with check (
    review_status = 'submitted'
    and exists (
      select 1 from public.registration r
      join public.events e on e.id = r.event_id
      join public.categories c on c.id = e.category_id
      where r.id = registration_id
        and r.participant_id = (select auth.uid())
        and r.status in ('pending', 'accepted')
        and c.slug like 'konferensi%'
    )
  );

create policy "Admins can manage papers"
  on public.papers for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Participants can read their certificates"
  on public.certificates for select to authenticated
  using (
    exists (
      select 1 from public.registration r
      where r.id = registration_id
        and (r.participant_id = (select auth.uid()) or (select public.is_admin()))
    )
  );

create policy "Admins can issue certificates for attendees"
  on public.certificates for insert to authenticated
  with check (
    (select public.is_admin())
    and exists (
      select 1 from public.registration r
      where r.id = registration_id and r.status = 'attended'
    )
  );

create policy "Admins can manage certificates"
  on public.certificates for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Promote the administrator account manually after signing up:
-- update public.profiles set role = 'admin' where email = 'admin@example.com';
