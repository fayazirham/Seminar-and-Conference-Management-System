-- Persist participant profile fields submitted through Supabase Auth sign-up.
-- Role is intentionally omitted so the table default always creates participants.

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
