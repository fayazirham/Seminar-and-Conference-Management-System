-- ============================================================================
-- 015_event_delivery_mode.sql
-- Moda acara dan satu link meeting privat per event.
-- ============================================================================

alter table public.events
  add column if not exists delivery_mode text not null default 'offline';

alter table public.events
  drop constraint if exists events_delivery_mode_check;

alter table public.events
  add constraint events_delivery_mode_check
  check (delivery_mode in ('offline', 'online', 'hybrid'));

create table if not exists public.event_meeting_links (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.events (id) on delete cascade,
  meeting_url text not null check (meeting_url ~* '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.event_meeting_links enable row level security;

drop policy if exists "Admins manage event meeting links" on public.event_meeting_links;
create policy "Admins manage event meeting links"
  on public.event_meeting_links for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Accepted participants read event meeting links" on public.event_meeting_links;
create policy "Accepted participants read event meeting links"
  on public.event_meeting_links for select to authenticated
  using (
    exists (
      select 1
      from public.registration r
      where r.event_id = event_meeting_links.event_id
        and r.participant_id = (select auth.uid())
        and r.status in ('accepted', 'attended')
    )
  );

create or replace function public.get_my_event_meeting_url(p_event_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select l.meeting_url
  from public.event_meeting_links l
  where l.event_id = p_event_id
    and exists (
      select 1
      from public.registration r
      where r.event_id = l.event_id
        and r.participant_id = (select auth.uid())
        and r.status in ('accepted', 'attended')
    )
  limit 1;
$$;

revoke all on function public.get_my_event_meeting_url(uuid) from public;
grant execute on function public.get_my_event_meeting_url(uuid) to authenticated;

create index if not exists events_delivery_mode_idx
  on public.events (delivery_mode);

notify pgrst, 'reload schema';
