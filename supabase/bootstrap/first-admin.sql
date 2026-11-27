-- Operator-only. Replace both placeholders after creating a confirmed user in the development Auth dashboard.
do $$
declare
  target_id uuid := 'e50b4402-0f62-4579-9a0b-00dc85d36f68';
  target_email text := 'admin@gmail.com';
begin
  perform pg_advisory_xact_lock(1189794201, 1);
  if target_id = '00000000-0000-0000-0000-000000000000'
    or target_email = 'replace-with-confirmed-admin-email.invalid' then
    raise exception 'Set the development Admin UUID and email before running this script';
  end if;
  if exists (select 1 from public.user_roles where role = 'admin') then
    raise exception 'An Admin already exists';
  end if;
  if not exists (
    select 1 from auth.users
    where id = target_id and lower(email) = lower(target_email) and email_confirmed_at is not null
  ) then
    raise exception 'Target UUID and confirmed email must match the same Auth user';
  end if;
  if exists (select 1 from public.user_roles where user_id = target_id) then
    raise exception 'Target account already has a role. Create a dedicated Auth user in the dashboard.';
  end if;
  insert into public.profiles (id, display_name)
  values (target_id, 'ArabTesters Admin') on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (target_id, 'admin');
  insert into public.audit_logs (actor_id, action, entity_id)
  values (target_id, 'development_admin_bootstrapped', target_id);
end;
$$;

