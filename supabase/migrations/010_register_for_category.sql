-- ============================================================================
-- 010_register_for_category.sql
-- Pendaftaran kategori dengan validasi kuota atomik.
-- ============================================================================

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
  if v_category.requires_student_card and not exists (
    select 1 from public.registration_requirements rr
    where rr.registration_category_id = v_category.id
      and rr.requirement_type = 'student_card'
      and rr.is_required
  ) then
    raise exception 'Konfigurasi kategori belum memiliki persyaratan kartu mahasiswa';
  end if;
  if v_category.price > 0 and nullif(btrim(p_payment_proof_url), '') is null then
    raise exception 'Bukti pembayaran wajib untuk kategori berbayar';
  end if;

  if jsonb_typeof(coalesce(p_documents, '[]'::jsonb)) <> 'array' then
    raise exception 'Daftar dokumen tidak valid';
  end if;

  for v_requirement in
    select * from public.registration_requirements rr
    where rr.registration_category_id = v_category.id and rr.is_required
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
      and rr.requirement_type <> 'paper';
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
