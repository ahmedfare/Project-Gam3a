begin;

alter table public.test_cycles
  add column supported_devices public.device_category[] not null default '{}',
  add column testing_scope text not null default '' check (char_length(testing_scope) <= 4000),
  add column testing_instructions text not null default '' check (char_length(testing_instructions) <= 8000),
  add constraint supported_devices_valid check (
    cardinality(supported_devices) <= 4 and array_position(supported_devices, null) is null
  );

alter table public.bug_reports
  add column description text not null default '' check (char_length(description) <= 4000),
  add column environment text not null default '' check (char_length(environment) <= 600);

grant update (display_name) on public.profiles to authenticated;
create policy profile_owner_update on public.profiles for update to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant insert (tester_id, category, manufacturer, model, operating_system, os_version, browser, browser_version, nickname),
  update (category, manufacturer, model, operating_system, os_version, browser, browser_version, nickname),
  delete on public.tester_devices to authenticated;
alter policy devices_read on public.tester_devices using (tester_id = (select auth.uid()));
create policy tester_devices_owner_write on public.tester_devices for all to authenticated
using (tester_id = (select auth.uid()) and (select gam3a_private.has_role('tester')))
with check (tester_id = (select auth.uid()) and (select gam3a_private.has_role('tester')));

create function gam3a_private.owns_organization(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_members
    where organization_id = org and user_id = (select auth.uid()) and member_role = 'owner');
$$;
revoke all on function gam3a_private.owns_organization(uuid) from public, anon, authenticated;
grant execute on function gam3a_private.owns_organization(uuid) to authenticated;

grant update (name, description) on public.projects to authenticated;
create policy project_owner_update on public.projects for update to authenticated
using (gam3a_private.owns_organization(organization_id))
with check (gam3a_private.owns_organization(organization_id));

create function public.create_project(p_name text, p_description text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  orgs uuid[];
  result uuid;
begin
  if not gam3a_private.has_role('company') then raise exception 'Company role required' using errcode = '42501'; end if;
  select array_agg(organization_id) into orgs from public.organization_members
    where user_id = (select auth.uid()) and member_role = 'owner';
  if coalesce(cardinality(orgs), 0) <> 1 then
    raise exception 'A single owned organization is required' using errcode = '42501';
  end if;
  insert into public.projects (organization_id, name, description)
    values (orgs[1], btrim(p_name), btrim(p_description)) returning id into result;
  return result;
end;
$$;

create function public.request_test_cycle(p_project uuid, p_title text, p_brief text,
  p_instructions text, p_scope text, p_devices public.device_category[],
  p_start timestamptz, p_end timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  result uuid;
begin
  if not gam3a_private.has_role('company') or not exists (
    select 1 from public.projects p where p.id = p_project and gam3a_private.owns_organization(p.organization_id)
  ) then raise exception 'An owned project is required' using errcode = '42501'; end if;
  if p_start is null or p_end is null or p_start >= p_end or p_end <= now()
    or not isfinite(p_start) or not isfinite(p_end)
    or nullif(btrim(p_brief), '') is null or nullif(btrim(p_instructions), '') is null or nullif(btrim(p_scope), '') is null
  then raise exception 'Provide valid dates, description, instructions and scope' using errcode = '22023'; end if;
  insert into public.test_cycles (project_id,title,brief,testing_instructions,testing_scope,supported_devices,starts_at,ends_at,status)
    values (p_project,btrim(p_title),btrim(p_brief),btrim(p_instructions),btrim(p_scope),p_devices,p_start,p_end,'pending_approval')
    returning id into result;
  return result;
end;
$$;

create function public.approve_test_cycle(p_cycle uuid, p_leader uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  approved_project uuid;
begin
  if not gam3a_private.has_role('admin') then raise exception 'Admin role required' using errcode = '42501'; end if;
  update public.test_cycles set status = 'open'
    where id = p_cycle and status = 'pending_approval' and (ends_at is null or ends_at > now())
    returning project_id into approved_project;
  if not found then raise exception 'This cycle is no longer pending or has ended' using errcode = '22023'; end if;
  -- The role-specific foreign key rejects unqualified leaders and rolls back approval.
  insert into public.cycle_assignments (cycle_id, team_leader_id) values (p_cycle,p_leader)
    on conflict do nothing;
  insert into public.audit_logs (actor_id, organization_id, action, entity_id, details)
    select auth.uid(), organization_id, 'test_cycle_approved', p_cycle, jsonb_build_object('team_leader_id', p_leader)
    from public.projects where id = approved_project;
end;
$$;

create function gam3a_private.tester_can_join(target_cycle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select gam3a_private.has_role('tester') and exists (
    select 1 from public.test_cycles c
    where c.id = target_cycle and c.status = 'open'
      and (c.starts_at is null or c.starts_at <= now())
      and (c.ends_at is null or c.ends_at > now())
      and exists (select 1 from public.cycle_assignments ca where ca.cycle_id = c.id)
      and (cardinality(c.supported_devices) = 0 or exists (
        select 1 from public.tester_devices d where d.tester_id = (select auth.uid())
          and d.category = any(c.supported_devices)
      ))
  );
$$;
revoke all on function gam3a_private.tester_can_join(uuid) from public, anon, authenticated;
grant execute on function gam3a_private.tester_can_join(uuid) to authenticated;

alter policy cycles_read on public.test_cycles using (
  gam3a_private.tester_can_join(id) or gam3a_private.manages_cycle(id)
  or exists (
    select 1 from public.cycle_participants cp
    where cp.cycle_id = test_cycles.id and cp.tester_id = (select auth.uid())
  )
);

create function public.available_test_cycles()
returns setof public.test_cycles language sql stable security invoker set search_path = '' as $$
  select c.* from public.test_cycles c where gam3a_private.tester_can_join(c.id)
    and not exists (select 1 from public.cycle_participants cp
      where cp.cycle_id = c.id and cp.tester_id = (select auth.uid()));
$$;

create function public.reportable_test_cycles()
returns table (cycle_id uuid) language sql stable security invoker set search_path = '' as $$
  select cp.cycle_id from public.cycle_participants cp
    where cp.tester_id = (select auth.uid()) and gam3a_private.tester_can_join(cp.cycle_id);
$$;

create function public.join_test_cycle(p_cycle uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.test_cycles where id = p_cycle for share;
  if not gam3a_private.tester_can_join(p_cycle) then
    raise exception 'This cycle is not available for your devices or current schedule' using errcode = '42501';
  end if;
  if exists (select 1 from public.test_cycles where id = p_cycle and cardinality(supported_devices) > 0) then
    perform 1 from public.tester_devices d join public.test_cycles c on c.id = p_cycle
      where d.tester_id = (select auth.uid()) and d.category = any(c.supported_devices)
      limit 1 for share of d;
    if not found then raise exception 'Save a supported device before joining' using errcode = '42501'; end if;
  end if;
  insert into public.cycle_participants (cycle_id, tester_id) values (p_cycle, auth.uid())
    on conflict do nothing;
  if not found then raise exception 'You have already joined this cycle' using errcode = '23505'; end if;
end;
$$;

create function public.submit_bug_report(p_cycle uuid, p_device uuid, p_title text, p_description text,
  p_severity public.report_severity, p_steps text, p_expected text, p_actual text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  selected_device public.tester_devices%rowtype;
  result uuid;
begin
  perform 1 from public.test_cycles where id = p_cycle for share;
  if not gam3a_private.tester_can_join(p_cycle) or not exists (
    select 1 from public.cycle_participants where cycle_id = p_cycle and tester_id = (select auth.uid())
  ) then raise exception 'Join an eligible open cycle before submitting' using errcode = '42501'; end if;
  select d.* into selected_device from public.tester_devices d
    join public.test_cycles c on c.id = p_cycle
    where d.id = p_device and d.tester_id = (select auth.uid())
      and (cardinality(c.supported_devices) = 0 or d.category = any(c.supported_devices))
    for share of d;
  if not found then raise exception 'Choose one of your supported devices' using errcode = '42501'; end if;
  if nullif(btrim(p_description), '') is null then raise exception 'Description is required' using errcode = '22023'; end if;
  insert into public.bug_reports (cycle_id,reporter_id,title,description,severity,reproduction_steps,
    expected_result,actual_result,environment)
  values (p_cycle, auth.uid(), btrim(p_title), btrim(p_description), p_severity, btrim(p_steps),
    btrim(p_expected), btrim(p_actual),
    concat_ws(' · ', selected_device.category, selected_device.manufacturer || ' ' || selected_device.model,
      selected_device.operating_system || ' ' || selected_device.os_version,
      nullif(concat_ws(' ',selected_device.browser,selected_device.browser_version), '')))
  returning id into result;
  return result;
end;
$$;

revoke all on function public.create_project(text,text),
  public.request_test_cycle(uuid,text,text,text,text,public.device_category[],timestamptz,timestamptz),
  public.approve_test_cycle(uuid,uuid), public.available_test_cycles(), public.reportable_test_cycles(), public.join_test_cycle(uuid),
  public.submit_bug_report(uuid,uuid,text,text,public.report_severity,text,text,text) from public, anon, authenticated;
grant execute on function public.create_project(text,text),
  public.request_test_cycle(uuid,text,text,text,text,public.device_category[],timestamptz,timestamptz),
  public.approve_test_cycle(uuid,uuid), public.available_test_cycles(), public.reportable_test_cycles(), public.join_test_cycle(uuid),
  public.submit_bug_report(uuid,uuid,text,text,public.report_severity,text,text,text) to authenticated;

notify pgrst, 'reload schema';
commit;

