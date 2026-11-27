begin;

-- Historical rows reference the stable account. For new work, the triggers below
-- verify and lock the current role instead of tying old rows to a mutable role.
alter table public.tester_devices
  drop constraint tester_devices_tester_id_account_role_fkey,
  add constraint tester_devices_account_fkey foreign key (tester_id) references public.user_roles(user_id) on delete cascade;
alter table public.cycle_participants
  drop constraint cycle_participants_tester_id_account_role_fkey,
  add constraint cycle_participants_account_fkey foreign key (tester_id) references public.user_roles(user_id) on delete restrict;
alter table public.cycle_assignments
  drop constraint cycle_assignments_team_leader_id_account_role_fkey,
  add constraint cycle_assignments_account_fkey foreign key (team_leader_id) references public.user_roles(user_id) on delete cascade;

create function gam3a_private.require_record_role()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  perform 1 from public.user_roles
    where user_id = target and role = tg_argv[1]::public.app_role for share;
  if not found then
    raise exception 'The account no longer has the required role' using errcode = '23503';
  end if;
  return new;
end;
$$;
revoke all on function gam3a_private.require_record_role() from public, anon, authenticated;

create trigger tester_device_role_guard before insert or update on public.tester_devices
for each row execute function gam3a_private.require_record_role('tester_id', 'tester');
create trigger cycle_participant_role_guard before insert or update of tester_id, cycle_id on public.cycle_participants
for each row execute function gam3a_private.require_record_role('tester_id', 'tester');
create trigger cycle_assignment_role_guard before insert or update of team_leader_id, cycle_id on public.cycle_assignments
for each row execute function gam3a_private.require_record_role('team_leader_id', 'team_leader');
create trigger bug_report_author_role_guard before insert on public.bug_reports
for each row execute function gam3a_private.require_record_role('reporter_id', 'tester');

create or replace function gam3a_private.leads_cycle(target_cycle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select gam3a_private.has_role('team_leader') and exists (
    select 1 from public.cycle_assignments
    where cycle_id = target_cycle and team_leader_id = (select auth.uid())
  );
$$;

create or replace function gam3a_private.tester_can_join(target_cycle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select gam3a_private.has_role('tester') and exists (
    select 1 from public.test_cycles c
    where c.id = target_cycle and c.status = 'open'
      and (c.starts_at is null or c.starts_at <= now())
      and (c.ends_at is null or c.ends_at > now())
      and exists (
        select 1 from public.cycle_assignments a join public.user_roles r
          on r.user_id = a.team_leader_id and r.role = 'team_leader'
        where a.cycle_id = c.id
      )
      and (cardinality(c.supported_devices) = 0 or exists (
        select 1 from public.tester_devices d where d.tester_id = (select auth.uid())
          and d.category = any(c.supported_devices)
      ))
  );
$$;

alter policy devices_read on public.tester_devices
using (tester_id = (select auth.uid()) and (select gam3a_private.has_role('tester')));

alter policy cycle_participants_read on public.cycle_participants
using ((tester_id = (select auth.uid()) and (select gam3a_private.has_role('tester')))
  or gam3a_private.manages_cycle(cycle_id));

alter policy reports_read on public.bug_reports
using ((reporter_id = (select auth.uid()) and (select gam3a_private.has_role('tester')))
  or gam3a_private.manages_cycle(cycle_id));

create or replace function gam3a_private.can_read_report(target_report uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.bug_reports r where r.id = target_report
      and ((r.reporter_id = (select auth.uid()) and gam3a_private.has_role('tester'))
        or gam3a_private.manages_cycle(r.cycle_id))
  );
$$;

create function gam3a_private.admin_can_manage_users()
returns boolean language sql stable security definer set search_path = '' as $$
  select gam3a_private.has_role('admin') and exists (
    select 1 from auth.users u where u.id = (select auth.uid())
      and u.deleted_at is null and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;
revoke all on function gam3a_private.admin_can_manage_users() from public, anon, authenticated;

create function public.admin_list_users(p_offset integer, p_limit integer)
returns table (id uuid, display_name text, email text, role public.app_role, account_status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not gam3a_private.admin_can_manage_users() then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit not between 1 and 51 then
    raise exception 'Invalid page bounds' using errcode = '22023';
  end if;
  return query
    select u.id, p.display_name, u.email::text, r.role,
      case when u.banned_until > now() then 'suspended'
        when u.email_confirmed_at is null then 'pending_confirmation'
        else 'active' end
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.user_roles r on r.user_id = u.id
    where u.deleted_at is null
    order by lower(coalesce(p.display_name, u.email, '')), u.id
    offset p_offset limit p_limit;
end;
$$;

create function public.admin_change_team_leader_role(
  p_target uuid, p_expected_role public.app_role, p_new_role public.app_role
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  previous_role public.app_role;
begin
  if not gam3a_private.admin_can_manage_users() then
    raise exception 'Admin role required' using errcode = '42501';
  end if;
  if p_target = actor then
    raise exception 'You cannot change your own role' using errcode = '42501';
  end if;
  -- Restrict both sides of the transition. Admin and Company rows are immutable here.
  if p_target is null or p_expected_role is null or p_new_role is null or not (
    (p_expected_role = 'tester' and p_new_role = 'team_leader') or
    (p_expected_role = 'team_leader' and p_new_role = 'tester')
  ) then raise exception 'Unsupported role change' using errcode = '22023'; end if;

  select r.role into previous_role from public.user_roles r where r.user_id = p_target for update;
  if previous_role is distinct from p_expected_role then
    raise exception 'Account role changed or cannot be managed here' using errcode = '22023';
  end if;
  if not exists (
    select 1 from auth.users u where u.id = p_target and u.deleted_at is null
      and (p_new_role = 'tester' or (
        u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
      ))
  ) then raise exception 'Account is not eligible for this role change' using errcode = '22023'; end if;

  if previous_role = 'tester' and exists (
    select 1 from public.cycle_participants p join public.test_cycles c on c.id = p.cycle_id
    where p.tester_id = p_target and c.status = 'open' and (c.ends_at is null or c.ends_at > clock_timestamp())
  ) then raise exception 'Tester has an open cycle enrollment' using errcode = '55000'; end if;

  if previous_role = 'team_leader' and exists (
    select 1 from public.cycle_assignments a join public.test_cycles c on c.id = a.cycle_id
    where a.team_leader_id = p_target and c.status = 'open' and (c.ends_at is null or c.ends_at > clock_timestamp())
  ) then raise exception 'Team Leader has an open cycle assignment' using errcode = '55000'; end if;

  update public.user_roles set role = p_new_role where user_id = p_target;
  insert into public.audit_logs (actor_id, action, entity_id, details)
  values (actor, case when p_new_role = 'team_leader' then 'team_leader_promoted' else 'team_leader_demoted' end,
    p_target, jsonb_build_object('from_role', previous_role, 'to_role', p_new_role));
end;
$$;

revoke all on function public.admin_list_users(integer, integer),
  public.admin_change_team_leader_role(uuid, public.app_role, public.app_role) from public, anon, authenticated;
grant execute on function public.admin_list_users(integer, integer),
  public.admin_change_team_leader_role(uuid, public.app_role, public.app_role) to authenticated;

notify pgrst, 'reload schema';
commit;

