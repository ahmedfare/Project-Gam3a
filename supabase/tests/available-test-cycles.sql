-- Run against a disposable local development database after applying all migrations.
-- Fixtures are rolled back. Assertions raise an error on failure.
begin;

do $$
declare
  company_id uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  leader_id uuid := gen_random_uuid();
  tester_id uuid := gen_random_uuid();
  other_tester_id uuid := gen_random_uuid();
  project_id uuid;
  eligible_id uuid;
  pending_id uuid;
  expired_id uuid;
  future_id uuid;
  unrestricted_id uuid;
  targets uuid[];
  discovered uuid[];
  non_tester uuid;
begin
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
    (company_id, company_id || '@example.invalid', now(), '{"signup_role":"company","company_name":"Discovery tests"}'),
    (admin_id, admin_id || '@example.invalid', now(), '{}'),
    (leader_id, leader_id || '@example.invalid', now(), '{}'),
    (tester_id, tester_id || '@example.invalid', now(), '{"signup_role":"tester"}'),
    (other_tester_id, other_tester_id || '@example.invalid', now(), '{"signup_role":"tester"}');
  insert into public.user_roles (user_id, role) values (admin_id, 'admin'), (leader_id, 'team_leader');
  insert into public.tester_devices (tester_id, category, manufacturer, model, operating_system, os_version)
    values (tester_id, 'Mobile', 'Test', 'Phone', 'Android', '15'),
      (other_tester_id, 'Desktop', 'Test', 'Desktop', 'Linux', '1');

  set local role authenticated;
  perform set_config('request.jwt.claim.sub', company_id::text, true);
  project_id := public.create_project('Cycle discovery', 'Regression fixture');
  eligible_id := public.request_test_cycle(project_id, 'Eligible', 'Brief', 'Instructions', 'Scope',
    array['Mobile']::public.device_category[], now(), now() + interval '1 hour');
  pending_id := public.request_test_cycle(project_id, 'Pending', 'Brief', 'Instructions', 'Scope',
    array['Mobile']::public.device_category[], now(), now() + interval '1 hour');
  expired_id := public.request_test_cycle(project_id, 'Expired', 'Brief', 'Instructions', 'Scope',
    array['Mobile']::public.device_category[], now() - interval '1 hour', now() + interval '1 hour');
  future_id := public.request_test_cycle(project_id, 'Future', 'Brief', 'Instructions', 'Scope',
    array['Mobile']::public.device_category[], now() + interval '1 hour', now() + interval '2 hours');
  unrestricted_id := public.request_test_cycle(project_id, 'Unrestricted', 'Brief', 'Instructions', 'Scope',
    '{}'::public.device_category[], now(), now() + interval '1 hour');

  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  perform public.approve_test_cycle(eligible_id, leader_id);
  perform public.approve_test_cycle(expired_id, leader_id);
  perform public.approve_test_cycle(future_id, leader_id);
  perform public.approve_test_cycle(unrestricted_id, leader_id);

  reset role;
  -- Set the approved fixture's deadline to the exact end boundary.
  update public.test_cycles set ends_at = now() where id = expired_id;

  set local role authenticated;
  targets := array[eligible_id, pending_id, expired_id, future_id, unrestricted_id];
  perform set_config('request.jwt.claim.sub', tester_id::text, true);
  select array_agg(id) into discovered from public.available_test_cycles() where id = any(targets);
  if discovered is null or cardinality(discovered) <> 2
    or not (eligible_id = any(discovered) and unrestricted_id = any(discovered)) then
    raise exception 'Discovery must include only active eligible approvals for this Tester';
  end if;
  if exists (select 1 from public.test_cycles where id in (pending_id, expired_id, future_id)) then
    raise exception 'Cycle table RLS exposed an unavailable cycle';
  end if;

  perform public.join_test_cycle(eligible_id);
  if exists (select 1 from public.available_test_cycles() where id = eligible_id)
    or not exists (select 1 from public.test_cycles where id = eligible_id) then
    raise exception 'A joined cycle belongs in assignments, not discovery';
  end if;

  perform set_config('request.jwt.claim.sub', other_tester_id::text, true);
  if exists (select 1 from public.available_test_cycles() where id in (eligible_id, pending_id, expired_id, future_id))
    or not exists (select 1 from public.available_test_cycles() where id = unrestricted_id)
    or exists (select 1 from public.test_cycles where id = eligible_id) then
    raise exception 'Device eligibility did not constrain discovery and direct reads';
  end if;

  foreach non_tester in array array[company_id, admin_id, leader_id] loop
    perform set_config('request.jwt.claim.sub', non_tester::text, true);
    if exists (select 1 from public.available_test_cycles() where id = any(targets)) then
      raise exception 'A non-Tester account could discover Tester cycles';
    end if;
  end loop;

  reset role;
  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform 1 from public.available_test_cycles();
    raise exception 'Anonymous discovery should be denied';
  exception when insufficient_privilege then
    null;
  end;
  reset role;
end;
$$;

rollback;

