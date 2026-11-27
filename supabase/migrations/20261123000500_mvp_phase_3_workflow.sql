begin;

alter table public.bug_reports add column revision integer not null default 0;
alter table public.test_cycles add column edit_version integer not null default 0;

create function public.record_bug_review(p_report uuid, p_revision integer, p_decision public.review_decision, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.bug_reports%rowtype;
begin
  if not gam3a_private.has_role('team_leader') then
    raise exception 'Team Leader role required' using errcode = '42501';
  end if;
  perform 1 from public.user_roles where user_id = (select auth.uid()) and role = 'team_leader' for share;
  if not found then raise exception 'Team Leader role required' using errcode = '42501'; end if;
  select * into r from public.bug_reports where id = p_report for update;
  if not found or not gam3a_private.leads_cycle(r.cycle_id) then
    raise exception 'Assigned Team Leader required' using errcode = '42501';
  end if;
  if r.status not in ('submitted','in_review') or r.revision is distinct from p_revision then
    raise exception 'Report changed or cannot be reviewed' using errcode = '55000';
  end if;
  if p_decision is null or p_note is null or char_length(btrim(p_note)) > 4000
    or (p_decision <> 'accepted' and p_note !~ '[^[:space:]]') then
    raise exception 'Feedback is required for this decision' using errcode = '22023';
  end if;
  insert into public.bug_reviews(report_id, reviewer_id, decision, note)
    values (r.id, auth.uid(), p_decision, btrim(p_note));
  update public.bug_reports set status = p_decision::text::public.report_status, revision = revision + 1
    where id = r.id;
  insert into public.audit_logs(actor_id, organization_id, action, entity_id, details)
    select auth.uid(), p.organization_id, 'bug_report_reviewed', r.id,
      jsonb_build_object('previous_status', r.status, 'decision', p_decision, 'revision', r.revision + 1)
    from public.test_cycles c join public.projects p on c.project_id = p.id where c.id = r.cycle_id;
end;
$$;

create function public.resubmit_bug_report(p_report uuid, p_revision integer, p_title text, p_description text,
  p_severity public.report_severity, p_steps text, p_expected text, p_actual text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.bug_reports%rowtype;
begin
  perform 1 from public.user_roles where user_id = (select auth.uid()) and role = 'tester' for share;
  if not found then raise exception 'Tester role required' using errcode = '42501'; end if;
  select * into r from public.bug_reports where id = p_report and reporter_id = (select auth.uid()) for update;
  if not found then raise exception 'Own report required' using errcode = '42501'; end if;
  if r.status <> 'needs_info' or r.revision is distinct from p_revision then
    raise exception 'Report changed or is not awaiting changes' using errcode = '55000';
  end if;
  if coalesce(p_title,'') !~ '[^[:space:]]' or coalesce(p_description,'') !~ '[^[:space:]]'
    or coalesce(p_steps,'') !~ '[^[:space:]]' or coalesce(p_expected,'') !~ '[^[:space:]]'
    or coalesce(p_actual,'') !~ '[^[:space:]]' then
    raise exception 'Report fields are required' using errcode = '22023';
  end if;
  update public.bug_reports set title = btrim(p_title), description = btrim(p_description), severity = p_severity,
    reproduction_steps = btrim(p_steps), expected_result = btrim(p_expected), actual_result = btrim(p_actual),
    status = 'submitted', revision = revision + 1 where id = r.id;
  insert into public.audit_logs(actor_id, organization_id, action, entity_id, details)
    select auth.uid(), p.organization_id, 'bug_report_resubmitted', r.id,
      jsonb_build_object('revision', r.revision + 1)
    from public.test_cycles c join public.projects p on c.project_id = p.id where c.id = r.cycle_id;
end;
$$;

create function gam3a_private.cycle_edit_mode(status public.cycle_status, starts_at timestamptz, ends_at timestamptz, instant timestamptz)
returns text language sql immutable set search_path = '' as $$
  select case
    when ends_at <= instant then 'readonly'
    when status = 'pending_approval' then 'pending'
    when status = 'open' and starts_at > instant then 'scheduled'
    when status = 'open' then 'active'
    else 'readonly'
  end;
$$;
revoke all on function gam3a_private.cycle_edit_mode(public.cycle_status,timestamptz,timestamptz,timestamptz) from public, anon, authenticated;
grant execute on function gam3a_private.cycle_edit_mode(public.cycle_status,timestamptz,timestamptz,timestamptz) to authenticated;

create function public.company_cycle_edit_modes()
returns table (id uuid, mode text) language sql stable security invoker set search_path = '' as $$
  select c.id, gam3a_private.cycle_edit_mode(c.status, c.starts_at, c.ends_at, now())
  from public.test_cycles c join public.projects p on c.project_id = p.id
  where gam3a_private.has_role('company') and gam3a_private.owns_organization(p.organization_id);
$$;

create function public.edit_test_cycle(p_cycle uuid, p_version integer, p_title text,
  p_brief text default null, p_instructions text default null, p_scope text default null,
  p_devices public.device_category[] default null, p_start timestamptz default null, p_end timestamptz default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  c public.test_cycles%rowtype;
  org uuid;
  mode text;
  reapproval boolean := false;
  previous_leaders uuid[];
begin
  perform 1 from public.user_roles where user_id = (select auth.uid()) and role = 'company' for share;
  if not found then raise exception 'Company role required' using errcode = '42501'; end if;
  select t.* into c from public.test_cycles t join public.projects p on p.id = t.project_id
    join public.organization_members m on m.organization_id = p.organization_id
    where t.id = p_cycle and m.user_id = (select auth.uid()) and m.member_role = 'owner'
    for update of t for share of m;
  if not found then raise exception 'Owned cycle required' using errcode = '42501'; end if;
  select organization_id into org from public.projects where id = c.project_id;
  mode := gam3a_private.cycle_edit_mode(c.status, c.starts_at, c.ends_at, clock_timestamp());
  if mode = 'readonly' or c.edit_version is distinct from p_version then
    raise exception 'Cycle changed or is read-only' using errcode = '55000';
  end if;
  if coalesce(p_title,'') !~ '[^[:space:]]' then
    raise exception 'A cycle title is required' using errcode = '22023';
  end if;
  if mode = 'active' and num_nonnulls(p_brief,p_instructions,p_scope,p_devices,p_start,p_end) <> 0 then
    raise exception 'Only the title may change during active testing' using errcode = '55000';
  end if;
  if num_nonnulls(p_brief,p_instructions,p_scope,p_devices,p_start,p_end) <> 0 then
    if num_nonnulls(p_brief,p_instructions,p_scope,p_devices,p_start,p_end) <> 6
      or p_start >= p_end or p_end <= clock_timestamp() or not isfinite(p_start) or not isfinite(p_end)
      or cardinality(p_devices) <> (select count(distinct category) from unnest(p_devices) as device(category))
      or p_brief !~ '[^[:space:]]' or p_instructions !~ '[^[:space:]]' or p_scope !~ '[^[:space:]]' then
      raise exception 'Provide valid cycle details and dates' using errcode = '22023';
    end if;
    reapproval := mode = 'scheduled' and (
      c.brief is distinct from btrim(p_brief) or c.testing_instructions is distinct from btrim(p_instructions)
      or c.testing_scope is distinct from btrim(p_scope) or not (c.supported_devices @> p_devices and p_devices @> c.supported_devices)
      or c.starts_at is distinct from p_start or c.ends_at is distinct from p_end
    );
  end if;
  if reapproval then
    if exists (select 1 from public.cycle_participants where cycle_id = c.id) then
      raise exception 'Cannot change requirements for an enrolled cycle' using errcode = '55000';
    end if;
    select array_agg(team_leader_id) into previous_leaders from public.cycle_assignments where cycle_id = c.id;
    delete from public.cycle_assignments where cycle_id = c.id;
  end if;
  update public.test_cycles set title = btrim(p_title), brief = coalesce(btrim(p_brief), c.brief),
    testing_instructions = coalesce(btrim(p_instructions), c.testing_instructions),
    testing_scope = coalesce(btrim(p_scope), c.testing_scope), supported_devices = coalesce(p_devices, c.supported_devices),
    starts_at = coalesce(p_start, c.starts_at), ends_at = coalesce(p_end, c.ends_at),
    status = case when reapproval then 'pending_approval'::public.cycle_status else c.status end,
    edit_version = edit_version + 1 where id = c.id;
  insert into public.audit_logs(actor_id, organization_id, action, entity_id, details)
    values (auth.uid(), org, 'test_cycle_edited', c.id, jsonb_build_object(
      'previous_status', c.status, 'reapproval_required', reapproval, 'previous_leaders', previous_leaders,
      'previous_title', c.title, 'previous_start', c.starts_at, 'previous_end', c.ends_at
    ));
  return reapproval;
end;
$$;

-- Keep the old call usable for unchanged pending cycles while requiring a current
-- version for edited requests. Updating the version also invalidates open Company edit forms.
create function public.approve_test_cycle(p_cycle uuid, p_leader uuid, p_version integer)
returns void language plpgsql security definer set search_path = '' as $$
declare approved_project uuid;
begin
  if not gam3a_private.has_role('admin') then raise exception 'Admin role required' using errcode = '42501'; end if;
  update public.test_cycles set status = 'open', edit_version = edit_version + 1
    where id = p_cycle and status = 'pending_approval' and edit_version = p_version
      and (ends_at is null or ends_at > clock_timestamp())
    returning project_id into approved_project;
  if not found then raise exception 'Request changed, is no longer pending, or has ended' using errcode = '55000'; end if;
  insert into public.cycle_assignments(cycle_id, team_leader_id) values (p_cycle, p_leader) on conflict do nothing;
  insert into public.audit_logs(actor_id, organization_id, action, entity_id, details)
    select auth.uid(), organization_id, 'test_cycle_approved', p_cycle,
      jsonb_build_object('team_leader_id', p_leader, 'approved_version', p_version)
    from public.projects where id = approved_project;
end;
$$;

create or replace function public.approve_test_cycle(p_cycle uuid, p_leader uuid)
returns void language sql security invoker set search_path = '' as $$
  select public.approve_test_cycle(p_cycle, p_leader, 0);
$$;
revoke all on function public.approve_test_cycle(uuid,uuid,integer) from public, anon, authenticated;
grant execute on function public.approve_test_cycle(uuid,uuid,integer) to authenticated;

create function public.company_cycle_results()
returns table (cycle_id uuid, title text, project_name text, total bigint, pending bigint,
  accepted bigint, rejected bigint, changes_requested bigint)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.title, p.name, count(r.id),
    count(r.id) filter (where r.status in ('submitted','in_review')),
    count(r.id) filter (where r.status = 'accepted'),
    count(r.id) filter (where r.status = 'rejected'),
    count(r.id) filter (where r.status = 'needs_info')
  from public.test_cycles c join public.projects p on c.project_id = p.id
  left join public.bug_reports r on r.cycle_id = c.id
  where gam3a_private.has_role('company') and gam3a_private.belongs_to_organization(p.organization_id)
  group by c.id, c.title, p.name order by c.title, c.id;
$$;

revoke all on function public.record_bug_review(uuid,integer,public.review_decision,text),
  public.resubmit_bug_report(uuid,integer,text,text,public.report_severity,text,text,text),
  public.company_cycle_edit_modes(), public.edit_test_cycle(uuid,integer,text,text,text,text,public.device_category[],timestamptz,timestamptz),
  public.company_cycle_results() from public, anon, authenticated;
grant execute on function public.record_bug_review(uuid,integer,public.review_decision,text),
  public.resubmit_bug_report(uuid,integer,text,text,public.report_severity,text,text,text),
  public.company_cycle_edit_modes(), public.edit_test_cycle(uuid,integer,text,text,text,text,public.device_category[],timestamptz,timestamptz),
  public.company_cycle_results() to authenticated;

notify pgrst, 'reload schema';
commit;

