begin;

create function gam3a_private.provision_account()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'signup_role';
  workspace_name text := btrim(coalesce(new.raw_user_meta_data ->> 'company_name', ''));
  workspace_id uuid;
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 80), ''), 'New member'));

  if new.email is not null and requested_role = 'tester' then
    insert into public.user_roles (user_id, role) values (new.id, 'tester');
  elsif new.email is not null and requested_role = 'company' and char_length(workspace_name) between 1 and 120 then
    insert into public.user_roles (user_id, role) values (new.id, 'company');
    insert into public.organizations (name) values (workspace_name) returning id into workspace_id;
    insert into public.organization_members (organization_id, user_id, member_role)
    values (workspace_id, new.id, 'owner');
  elsif requested_role is not null then
    raise exception 'Invalid public account type or company name' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger gam3a_provision_account
after insert on auth.users for each row execute function gam3a_private.provision_account();

-- Existing Auth users receive a profile. Role assignment remains an operator decision.
insert into public.profiles (id, display_name)
select id, coalesce(nullif(left(btrim(raw_user_meta_data ->> 'display_name'), 80), ''), 'New member')
from auth.users on conflict (id) do nothing;

create function gam3a_private.has_role(required public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = required
  );
$$;

create function gam3a_private.belongs_to_organization(org_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = org_id and user_id = (select auth.uid())
  );
$$;

create function gam3a_private.leads_cycle(target_cycle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.cycle_assignments
    where cycle_id = target_cycle and team_leader_id = (select auth.uid())
  );
$$;

create function gam3a_private.manages_cycle(target_cycle uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select gam3a_private.has_role('admin')
    or gam3a_private.leads_cycle(target_cycle)
    or exists (
      select 1 from public.test_cycles c join public.projects p on p.id = c.project_id
      where c.id = target_cycle and gam3a_private.belongs_to_organization(p.organization_id)
    );
$$;

create function gam3a_private.can_read_report(target_report uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.bug_reports r where r.id = target_report
      and (r.reporter_id = (select auth.uid()) or gam3a_private.manages_cycle(r.cycle_id))
  );
$$;

create function gam3a_private.can_read_evidence(target_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.bug_evidence e
    where e.object_path = target_path and gam3a_private.can_read_report(e.report_id)
  );
$$;

revoke all on all functions in schema gam3a_private from public, anon, authenticated;
grant usage on schema gam3a_private to authenticated;
grant execute on function gam3a_private.has_role(public.app_role),
  gam3a_private.belongs_to_organization(uuid), gam3a_private.leads_cycle(uuid),
  gam3a_private.manages_cycle(uuid), gam3a_private.can_read_report(uuid),
  gam3a_private.can_read_evidence(text) to authenticated;

grant select on public.profiles, public.user_roles, public.organizations, public.organization_members,
  public.tester_devices, public.projects, public.test_cycles, public.cycle_assignments,
  public.cycle_participants, public.bug_reports, public.bug_evidence, public.bug_reviews,
  public.notifications, public.audit_logs to authenticated;

create policy profiles_read on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select gam3a_private.has_role('admin')));

create policy roles_read on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select gam3a_private.has_role('admin')));

create policy organizations_read on public.organizations for select to authenticated
using ((select gam3a_private.has_role('admin')) or gam3a_private.belongs_to_organization(id));

create policy organization_members_read on public.organization_members for select to authenticated
using ((select gam3a_private.has_role('admin')) or gam3a_private.belongs_to_organization(organization_id));

create policy devices_read on public.tester_devices for select to authenticated
using (tester_id = (select auth.uid()) or (select gam3a_private.has_role('admin')));

create policy projects_read on public.projects for select to authenticated
using ((select gam3a_private.has_role('admin')) or gam3a_private.belongs_to_organization(organization_id));

create policy cycles_read on public.test_cycles for select to authenticated
using (
  (status = 'open' and (select gam3a_private.has_role('tester')))
  or gam3a_private.manages_cycle(id)
  or exists (
    select 1 from public.cycle_participants cp
    where cp.cycle_id = test_cycles.id and cp.tester_id = (select auth.uid())
  )
);

create policy cycle_assignments_read on public.cycle_assignments for select to authenticated
using (gam3a_private.manages_cycle(cycle_id));

create policy cycle_participants_read on public.cycle_participants for select to authenticated
using (tester_id = (select auth.uid()) or gam3a_private.manages_cycle(cycle_id));

create policy reports_read on public.bug_reports for select to authenticated
using (reporter_id = (select auth.uid()) or gam3a_private.manages_cycle(cycle_id));

create policy evidence_read on public.bug_evidence for select to authenticated
using (gam3a_private.can_read_report(report_id));

create policy reviews_read on public.bug_reviews for select to authenticated
using (gam3a_private.can_read_report(report_id));

create policy notifications_read on public.notifications for select to authenticated
using (user_id = (select auth.uid()));

create policy audit_logs_read on public.audit_logs for select to authenticated
using ((select gam3a_private.has_role('admin')));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bug-evidence', 'bug-evidence', false, 26214400,
  array['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm']);

create policy gam3a_evidence_object_read on storage.objects for select to authenticated
using (bucket_id = 'bug-evidence' and gam3a_private.can_read_evidence(name));

-- Guard the evidence bucket even when another project policy permits broad Storage access.
create policy gam3a_evidence_anon_boundary on storage.objects as restrictive for select to anon
using (bucket_id <> 'bug-evidence');

create policy gam3a_evidence_read_boundary on storage.objects as restrictive for select to authenticated
using (bucket_id <> 'bug-evidence' or gam3a_private.can_read_evidence(name));

create policy gam3a_evidence_no_client_insert on storage.objects as restrictive for insert to anon, authenticated
with check (bucket_id <> 'bug-evidence');

create policy gam3a_evidence_no_client_update on storage.objects as restrictive for update to anon, authenticated
using (bucket_id <> 'bug-evidence') with check (bucket_id <> 'bug-evidence');

create policy gam3a_evidence_no_client_delete on storage.objects as restrictive for delete to anon, authenticated
using (bucket_id <> 'bug-evidence');

-- Projects, approvals, report submissions, review and Storage uploads have no client write grants/policies in Part 1.
commit;

