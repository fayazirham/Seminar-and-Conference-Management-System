-- ============================================================================
-- 016_role_notifications.sql
-- Pisahkan notifikasi admin dan peserta berdasarkan user_id penerima.
-- ============================================================================

create or replace function public.notify_admins_for_registration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_title text;
  v_participant_name text;
begin
  if tg_op = 'INSERT' then
    select e.title, p.full_name
    into v_event_title, v_participant_name
    from public.events e
    join public.profiles p on p.id = new.participant_id
    where e.id = new.event_id;

    insert into public.notifications (user_id, title, message)
    select
      admin_profile.id,
      'Pendaftaran Baru',
      format(
        '%s mendaftar pada kegiatan "%s" sebagai %s.',
        coalesce(v_participant_name, 'Peserta'),
        coalesce(v_event_title, 'Kegiatan'),
        coalesce(new.registration_category_name, 'Peserta Umum')
      )
    from public.profiles admin_profile
    where admin_profile.role = 'admin';
  elsif tg_op = 'UPDATE'
    and old.status is distinct from new.status
    and new.status = 'cancelled' then
    select e.title, p.full_name
    into v_event_title, v_participant_name
    from public.events e
    join public.profiles p on p.id = new.participant_id
    where e.id = new.event_id;

    insert into public.notifications (user_id, title, message)
    select
      admin_profile.id,
      'Pendaftaran Dibatalkan',
      format(
        '%s membatalkan pendaftaran pada kegiatan "%s".',
        coalesce(v_participant_name, 'Peserta'),
        coalesce(v_event_title, 'Kegiatan')
      )
    from public.profiles admin_profile
    where admin_profile.role = 'admin';
  end if;

  return new;
end;
$$;

drop trigger if exists on_registration_notify_admins on public.registration;
create trigger on_registration_notify_admins
  after insert or update of status on public.registration
  for each row execute function public.notify_admins_for_registration();

notify pgrst, 'reload schema';
