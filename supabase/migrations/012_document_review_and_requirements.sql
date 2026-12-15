-- ============================================================================
-- 012_document_review_and_requirements.sql
-- Batch 2: status review dokumen, requirement aktif/nonaktif, sinkronisasi
-- flag kartu mahasiswa, dan kategori pada verifikasi sertifikat.
-- ============================================================================

-- 1. Requirement: status aktif + cegah duplikasi tipe khusus per kategori
alter table public.registration_requirements
  add column if not exists is_active boolean not null default true;

create unique index if not exists registration_requirements_one_student_card_idx
  on public.registration_requirements (registration_category_id)
  where requirement_type = 'student_card';

create unique index if not exists registration_requirements_one_paper_idx
  on public.registration_requirements (registration_category_id)
  where requirement_type = 'paper';

-- 2. Dokumen: hasil review admin
alter table public.registration_documents
  add column if not exists review_status text not null default 'pending'
    check (review_status in ('pending', 'verified', 'rejected')),
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewer_notes text;

-- 3. Sinkronisasi flag kartu mahasiswa <-> requirement
create or replace function public.sync_student_card_requirement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.requires_student_card then
    insert into public.registration_requirements (
      registration_category_id, label, requirement_type, is_required,
      allowed_mime_types, max_file_size, sort_order, is_active
    )
    values (
      new.id, 'Kartu Mahasiswa', 'student_card', true,
      array['application/pdf', 'image/jpeg', 'image/png']::text[], 5242880, 0, true
    )
    on conflict (registration_category_id) where requirement_type = 'student_card'
    do update set is_active = true, is_required = true;
  else
    update public.registration_requirements
    set is_active = false
    where registration_category_id = new.id
      and requirement_type = 'student_card';
  end if;

  return new;
end;
$$;

drop trigger if exists on_registration_category_student_card on public.event_registration_categories;
create trigger on_registration_category_student_card
  after insert or update of requires_student_card on public.event_registration_categories
  for each row execute function public.sync_student_card_requirement();

create or replace function public.unsync_student_card_flag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.requirement_type = 'student_card' then
    update public.event_registration_categories c
    set requires_student_card = false
    where c.id = old.registration_category_id
      and not exists (
        select 1 from public.registration_requirements rr
        where rr.registration_category_id = c.id
          and rr.requirement_type = 'student_card'
      );
  end if;

  return old;
end;
$$;

drop trigger if exists on_requirement_deleted on public.registration_requirements;
create trigger on_requirement_deleted
  after delete on public.registration_requirements
  for each row execute function public.unsync_student_card_flag();

-- 4. Peserta hanya melihat requirement aktif
drop policy if exists "Active requirements are publicly readable" on public.registration_requirements;
create policy "Active requirements are publicly readable"
  on public.registration_requirements for select to anon, authenticated
  using (
    is_active
    and exists (
      select 1
      from public.event_registration_categories c
      join public.events e on e.id = c.event_id
      where c.id = registration_category_id
        and c.is_active
        and e.status = 'published'
    )
    or (select public.is_admin())
  );

-- 5. RPC pendaftaran: hanya requirement aktif, tanpa hard-failure flag kartu
create or replace function public.register_for_category(
  p_event_id uuid,
  p_category_id uuid,
  p_participant_id uuid,
  p_payment_proof_url text default null,
  p_student_number text default null,
  p_paper_title text default null,
  p_paper_file_path text default null,
  p_documents jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events%rowtype;
  v_category public.event_registration_categories%rowtype;
  v_registration_id uuid;
  v_active_count integer;
  v_category_count integer;
  v_profile_number text;
  v_document jsonb;
  v_requirement public.registration_requirements%rowtype;
begin
  if (select auth.uid()) is null or (select auth.uid()) <> p_participant_id then
    raise exception 'Peserta tidak valid';
  end if;

  select * into v_event
  from public.events
  where id = p_event_id and status = 'published'
  for update;
  if not found then raise exception 'Event tidak tersedia atau belum dipublikasikan'; end if;

  select * into v_category
  from public.event_registration_categories
  where id = p_category_id and event_id = p_event_id and is_active = true
  for update;
  if not found then raise exception 'Kategori pendaftaran tidak tersedia'; end if;

  select p.student_or_employee_number into v_profile_number
  from public.profiles p
  where p.id = p_participant_id;
  v_profile_number := coalesce(nullif(btrim(p_student_number), ''), nullif(btrim(v_profile_number), ''));
  if v_category.requires_student_number and v_profile_number is null then
    raise exception 'NIM/NIP wajib diisi untuk kategori ini';
  end if;
  if v_category.price > 0 and nullif(btrim(p_payment_proof_url), '') is null then
    raise exception 'Bukti pembayaran wajib untuk kategori berbayar';
  end if;

  if jsonb_typeof(coalesce(p_documents, '[]'::jsonb)) <> 'array' then
    raise exception 'Daftar dokumen tidak valid';
  end if;

  for v_requirement in
    select * from public.registration_requirements rr
    where rr.registration_category_id = v_category.id
      and rr.is_required
      and rr.is_active
  loop
    if v_requirement.requirement_type = 'paper' then
      if nullif(btrim(p_paper_title), '') is null or nullif(btrim(p_paper_file_path), '') is null then
        raise exception 'Judul dan berkas makalah wajib diunggah';
      end if;
    elsif not exists (
      select 1 from jsonb_array_elements(coalesce(p_documents, '[]'::jsonb)) d
      where d->>'requirement_id' = v_requirement.id::text
    ) then
      raise exception 'Dokumen wajib belum diunggah: %', v_requirement.label;
    end if;
  end loop;

  if exists (select 1 from public.registration where event_id = p_event_id and participant_id = p_participant_id) then
    raise exception 'Peserta sudah terdaftar pada event ini';
  end if;

  select count(*) into v_active_count
  from public.registration
  where event_id = p_event_id and status <> 'rejected';
  if v_event.capacity is not null and v_active_count >= v_event.capacity then
    raise exception 'Kuota event sudah penuh';
  end if;

  select count(*) into v_category_count
  from public.registration
  where registration_category_id = p_category_id and status <> 'rejected';
  if v_category.capacity is not null and v_category_count >= v_category.capacity then
    raise exception 'Kuota kategori sudah penuh';
  end if;

  insert into public.registration (
    event_id, participant_id, status, payment_status, payment_proof_url,
    registration_category_id, registration_price, registration_category_name,
    student_or_employee_number_snapshot
  ) values (
    p_event_id, p_participant_id, 'pending',
    case when v_category.price = 0 then 'verified' else 'pending' end,
    p_payment_proof_url, p_category_id, v_category.price, v_category.name,
    v_profile_number
  ) returning id into v_registration_id;

  if nullif(btrim(p_paper_file_path), '') is not null then
    if not exists (
      select 1 from public.registration_requirements rr
      where rr.registration_category_id = v_category.id
        and rr.requirement_type = 'paper'
        and rr.is_active
    ) then
      raise exception 'Kategori ini tidak menerima unggahan makalah';
    end if;
    insert into public.papers (registration_id, title, file_path)
    values (v_registration_id, btrim(p_paper_title), btrim(p_paper_file_path));
  end if;

  for v_document in select * from jsonb_array_elements(coalesce(p_documents, '[]'::jsonb))
  loop
    select * into v_requirement
    from public.registration_requirements rr
    where rr.id = (v_document->>'requirement_id')::uuid
      and rr.registration_category_id = v_category.id
      and rr.requirement_type <> 'paper'
      and rr.is_active;
    if not found then raise exception 'Persyaratan dokumen tidak valid'; end if;
    if not ((v_requirement.allowed_mime_types) @> array[v_document->>'mime_type']::text[]) then
      raise exception 'Format dokumen tidak diizinkan: %', v_requirement.label;
    end if;
    if (v_document->>'file_size')::integer > v_requirement.max_file_size then
      raise exception 'Ukuran dokumen melebihi batas: %', v_requirement.label;
    end if;
    if split_part(v_document->>'file_path', '/', 1) <> p_participant_id::text then
      raise exception 'Path dokumen tidak valid';
    end if;

    insert into public.registration_documents (
      registration_id, requirement_id, label_snapshot, file_path,
      original_name, mime_type, file_size
    ) values (
      v_registration_id,
      v_requirement.id,
      v_requirement.label,
      v_document->>'file_path',
      v_document->>'original_name',
      v_document->>'mime_type',
      (v_document->>'file_size')::integer
    );
  end loop;

  return v_registration_id;
end;
$$;

revoke all on function public.register_for_category(uuid, uuid, uuid, text, text, text, text, jsonb) from public;
grant execute on function public.register_for_category(uuid, uuid, uuid, text, text, text, text, jsonb) to authenticated;

-- 6. Verifikasi sertifikat publik menyertakan kategori
drop function if exists public.verify_certificate(text);

create function public.verify_certificate(cert_code text)
returns table (
  certificate_number text,
  issued_at timestamptz,
  participant_name text,
  event_title text,
  category_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.certificate_number,
    c.issued_at,
    p.full_name as participant_name,
    e.title as event_title,
    coalesce(r.registration_category_name, 'Peserta Umum') as category_name
  from public.certificates c
  join public.registration r on r.id = c.registration_id
  join public.profiles p on p.id = r.participant_id
  join public.events e on e.id = r.event_id
  where c.verification_code = cert_code
  limit 1;
$$;

revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

notify pgrst, 'reload schema';
