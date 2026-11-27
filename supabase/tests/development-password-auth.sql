-- Run only on a disposable database with Supabase Auth roles and table grants.
begin;

insert into auth.users (id, email, encrypted_password, raw_user_meta_data, raw_app_meta_data)
values
  ('00000000-0000-4000-8000-000000701001', 'legacy@example.invalid', 'fixture-password-hash',
    '{"signup_role":"tester","display_name":"Legacy fixture"}', '{"provider":"email"}'),
  ('00000000-0000-4000-8000-000000701004', 'other-legacy@example.invalid', 'other-fixture-hash',
    '{"signup_role":"tester"}', '{"provider":"email"}');

-- Clear the insert marker to simulate rows committed before this Auth request.
select set_config('arabtesters.new_auth_id', '', true);
set local role supabase_auth_admin;

do $$
declare
  legacy constant uuid := '00000000-0000-4000-8000-000000701001';
  other_legacy constant uuid := '00000000-0000-4000-8000-000000701004';
begin
  begin
    -- Public user_metadata cannot authorize confirmation.
    update auth.users set email_confirmed_at = now(),
      raw_user_meta_data = jsonb_build_object('arabtesters_confirm_legacy_account_id', id)
    where id = legacy;
    set constraints all immediate;
    raise exception 'Expected legacy confirmation without Admin metadata to fail';
  exception when check_violation then null;
  end;

  begin
    update auth.users set email_confirmed_at = now() where id = legacy;
    update auth.users
    set raw_app_meta_data = jsonb_build_object('arabtesters_confirm_legacy_account_id', other_legacy)
    where id = legacy;
    raise exception 'Expected a mismatched Admin confirmation marker to fail';
  exception when insufficient_privilege then null;
  end;

  -- Match the Admin API's order. Confirmation precedes the metadata update.
  update auth.users set email_confirmed_at = now() where id = legacy;
  update auth.users
  set raw_app_meta_data = raw_app_meta_data || jsonb_build_object('arabtesters_confirm_legacy_account_id', legacy)
  where id = legacy;
  set constraints all immediate;
  set constraints all deferred;

  begin
    update auth.users set email_confirmed_at = now() where id = other_legacy;
    set constraints all immediate;
    raise exception 'Expected the Admin marker to be restricted to one account';
  exception when check_violation then null;
  end;
end;
$$;

-- Match new signup when the INSERT is in a nested transaction.
savepoint new_company;
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-000000701002', 'new-company@example.invalid',
  '{"signup_role":"company","company_name":"Password auth fixture"}');
release savepoint new_company;
update auth.users set email_confirmed_at = now()
where id = '00000000-0000-4000-8000-000000701002';

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-000000701003', 'new-tester@example.invalid', '{"signup_role":"tester"}');
update auth.users set email_confirmed_at = now()
where id = '00000000-0000-4000-8000-000000701003';

-- Operator-created Admin accounts have no public signup role.
insert into auth.users (id, email)
values ('00000000-0000-4000-8000-000000701005', 'new-admin@example.invalid');
update auth.users set email_confirmed_at = now()
where id = '00000000-0000-4000-8000-000000701005';
set constraints all immediate;

-- A password-only Auth Admin update does not invoke a confirmation check.
update auth.users set encrypted_password = 'fixture-replacement-hash'
where id = '00000000-0000-4000-8000-000000701004';

do $$
declare
  action text;
begin
  foreach action in array array['signup', 'recovery', 'magiclink', 'invite', 'email_change', 'reauthentication', 'unknown']
  loop
    if gam3a_private.pause_development_auth_email(jsonb_build_object('email_data', jsonb_build_object('email_action_type', action)))
      #>> '{error,http_code}' is distinct from '403' then
      raise exception 'Auth hook must reject email login and verification';
    end if;
  end loop;
  if gam3a_private.pause_development_auth_email('{"email_data":{"email_action_type":"password_changed_notification"}}')
    is distinct from '{}'::jsonb then
    raise exception 'Auth hook must acknowledge the password-change notification without sending it';
  end if;
end;
$$;
reset role;

do $$
begin
  if not exists (
    select 1 from auth.users u join public.user_roles r on r.user_id = u.id
    join public.organization_members m on m.user_id = u.id
    where u.id = '00000000-0000-4000-8000-000000701002' and u.email_confirmed_at is not null
      and r.role = 'company' and m.member_role = 'owner'
  ) then
    raise exception 'New Company did not autoconfirm and retain scoped membership';
  end if;
  if not exists (
    select 1 from auth.users u join public.user_roles r on r.user_id = u.id
    where u.id = '00000000-0000-4000-8000-000000701003' and u.email_confirmed_at is not null and r.role = 'tester'
  ) then
    raise exception 'New Tester did not autoconfirm';
  end if;
  if not exists (
    select 1 from auth.users u where u.id = '00000000-0000-4000-8000-000000701005'
      and u.email_confirmed_at is not null and not exists (select 1 from public.user_roles r where r.user_id = u.id)
  ) then
    raise exception 'A new operator-created account should have no public signup role';
  end if;
  if not exists (
    select 1 from auth.users u join public.user_roles r on r.user_id = u.id
    where u.id = '00000000-0000-4000-8000-000000701001' and r.role = 'tester'
      and u.email_confirmed_at is not null and u.encrypted_password = 'fixture-password-hash'
      and u.raw_user_meta_data->>'display_name' = 'Legacy fixture' and u.raw_app_meta_data = '{"provider":"email"}'
  ) then
    raise exception 'Admin confirmation must preserve the role, password and metadata and consume the marker';
  end if;
  if not exists (
    select 1 from auth.users where id = '00000000-0000-4000-8000-000000701004'
      and email_confirmed_at is null and encrypted_password = 'fixture-replacement-hash'
  ) then
    raise exception 'A password update must not confirm the legacy account';
  end if;
  if has_function_privilege('anon', 'gam3a_private.pause_development_auth_email(jsonb)', 'execute')
    or has_function_privilege('authenticated', 'gam3a_private.pause_development_auth_email(jsonb)', 'execute')
    or has_function_privilege('service_role', 'gam3a_private.pause_development_auth_email(jsonb)', 'execute') then
    raise exception 'Auth email hook must be private';
  end if;
end;
$$;

insert into public.user_roles (user_id, role)
values ('00000000-0000-4000-8000-000000701005', 'admin');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000701005', true);
select public.admin_change_team_leader_role('00000000-0000-4000-8000-000000701003', 'tester', 'team_leader');
reset role;

do $$
begin
  if not exists (
    select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-000000701003' and role = 'team_leader'
  ) then
    raise exception 'Team Leader provisioning failed for a password-only Tester';
  end if;
end;
$$;

rollback;
