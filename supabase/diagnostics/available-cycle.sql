-- Run in the Supabase SQL Editor. Replace both UUID values before running.
-- The transaction is read-only. The final diagnostic contains no account IDs or emails.
begin read only;
set local timezone = 'UTC';

select set_config('arabtesters.diagnostic_cycle', '00000000-0000-0000-0000-000000000000', true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000000', true);
select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated',
  'sub', current_setting('request.jwt.claim.sub'))::text, true);

select set_config('arabtesters.diagnostic_result', coalesce((
  select jsonb_build_object(
    'cycle_found', true,
    'stored_status', c.status,
    'database_time_utc', now(),
    'starts_at_utc', c.starts_at,
    'ends_at_utc', c.ends_at,
    'start_reached', c.starts_at is null or c.starts_at <= now(),
    'end_not_reached', c.ends_at is null or c.ends_at > now(),
    'still_assigned_to_team_leader', exists (
      select 1 from public.cycle_assignments a
      join public.user_roles r on r.user_id = a.team_leader_id and r.role = 'team_leader'
      where a.cycle_id = c.id
    ),
    'current_account_role', (select role from public.user_roles where user_id = auth.uid()),
    'cycle_device_categories', c.supported_devices,
    'tester_device_categories', (select coalesce(jsonb_agg(distinct d.category), '[]'::jsonb)
      from public.tester_devices d where d.tester_id = auth.uid()),
    'device_eligible', cardinality(c.supported_devices) = 0 or exists (
      select 1 from public.tester_devices d where d.tester_id = auth.uid() and d.category = any(c.supported_devices)
    ),
    'already_joined', exists (select 1 from public.cycle_participants p where p.cycle_id = c.id and p.tester_id = auth.uid())
  )
  from public.test_cycles c where c.id = current_setting('arabtesters.diagnostic_cycle')::uuid
), '{"cycle_found":false}'::jsonb)::text, true);

set local role authenticated;
select current_setting('arabtesters.diagnostic_result')::jsonb || jsonb_build_object(
  'visible_under_cycle_rls', exists (select 1 from public.test_cycles c where c.id = current_setting('arabtesters.diagnostic_cycle')::uuid),
  'listed_by_discovery_rpc', exists (select 1 from public.available_test_cycles() c where c.id = current_setting('arabtesters.diagnostic_cycle')::uuid)
) as diagnosis;
rollback;

