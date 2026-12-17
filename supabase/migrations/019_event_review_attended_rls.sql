-- ============================================================================
-- 019_event_review_attended_rls.sql
-- Rating hanya boleh dibuat/diubah oleh peserta yang benar-benar attended.
-- ============================================================================

drop policy if exists "Participants can insert own review" on public.event_reviews;
create policy "Attended participants can insert own review"
  on public.event_reviews for insert to authenticated
  with check (
    auth.uid() = participant_id
    and exists (
      select 1
      from public.registration r
      where r.event_id = event_id
        and r.participant_id = auth.uid()
        and r.status = 'attended'
    )
  );

drop policy if exists "Participants can update own review" on public.event_reviews;
create policy "Attended participants can update own review"
  on public.event_reviews for update to authenticated
  using (
    auth.uid() = participant_id
    and exists (
      select 1
      from public.registration r
      where r.event_id = event_id
        and r.participant_id = auth.uid()
        and r.status = 'attended'
    )
  )
  with check (
    auth.uid() = participant_id
    and exists (
      select 1
      from public.registration r
      where r.event_id = event_id
        and r.participant_id = auth.uid()
        and r.status = 'attended'
    )
  );

notify pgrst, 'reload schema';
