begin;

create schema gam3a_private;
revoke all on schema gam3a_private from public, anon, authenticated;

create type public.app_role as enum ('tester', 'company', 'team_leader', 'admin');
create type public.device_category as enum ('Mobile', 'Tablet', 'Desktop', 'Laptop');
create type public.cycle_status as enum ('draft', 'pending_approval', 'open', 'closed', 'cancelled');
create type public.report_status as enum ('submitted', 'in_review', 'needs_info', 'accepted', 'rejected');
create type public.report_severity as enum ('low', 'medium', 'high', 'critical');
create type public.review_decision as enum ('needs_info', 'accepted', 'rejected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null,
  account_role public.app_role generated always as ('company'::public.app_role) stored,
  member_role text not null default 'member' check (member_role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  foreign key (user_id, account_role) references public.user_roles(user_id, role) on delete cascade
);

create table public.tester_devices (
  id uuid primary key default gen_random_uuid(),
  tester_id uuid not null,
  account_role public.app_role generated always as ('tester'::public.app_role) stored,
  category public.device_category not null,
  manufacturer text not null check (char_length(btrim(manufacturer)) between 1 and 80),
  model text not null check (char_length(btrim(model)) between 1 and 80),
  operating_system text not null check (char_length(btrim(operating_system)) between 1 and 80),
  os_version text not null check (char_length(btrim(os_version)) between 1 and 40),
  browser text check (char_length(btrim(browser)) between 1 and 80),
  browser_version text check (char_length(btrim(browser_version)) between 1 and 40),
  nickname text check (char_length(btrim(nickname)) between 1 and 80),
  created_at timestamptz not null default now(),
  check (browser_version is null or browser is not null),
  foreign key (tester_id, account_role) references public.user_roles(user_id, role) on delete cascade
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 4000),
  created_at timestamptz not null default now()
);

create table public.test_cycles (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  brief text not null default '' check (char_length(brief) <= 20000),
  status public.cycle_status not null default 'draft',
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or starts_at < ends_at)
);

create table public.cycle_assignments (
  cycle_id uuid not null references public.test_cycles(id) on delete cascade,
  team_leader_id uuid not null,
  account_role public.app_role generated always as ('team_leader'::public.app_role) stored,
  assigned_at timestamptz not null default now(),
  primary key (cycle_id, team_leader_id),
  foreign key (team_leader_id, account_role) references public.user_roles(user_id, role) on delete cascade
);

create table public.cycle_participants (
  cycle_id uuid not null references public.test_cycles(id) on delete cascade,
  tester_id uuid not null,
  account_role public.app_role generated always as ('tester'::public.app_role) stored,
  joined_at timestamptz not null default now(),
  primary key (cycle_id, tester_id),
  foreign key (tester_id, account_role) references public.user_roles(user_id, role) on delete restrict
);

create table public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null,
  reporter_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  reproduction_steps text not null check (char_length(btrim(reproduction_steps)) between 1 and 12000),
  expected_result text not null check (char_length(btrim(expected_result)) between 1 and 4000),
  actual_result text not null check (char_length(btrim(actual_result)) between 1 and 4000),
  severity public.report_severity not null,
  status public.report_status not null default 'submitted',
  created_at timestamptz not null default now(),
  foreign key (cycle_id, reporter_id) references public.cycle_participants(cycle_id, tester_id) on delete restrict
);

create table public.bug_evidence (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.bug_reports(id) on delete restrict,
  object_path text not null unique,
  created_at timestamptz not null default now(),
  check (split_part(object_path, '/', 1) = report_id::text
    and split_part(object_path, '/', 2) ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,159}$'
    and char_length(object_path) = 37 + char_length(split_part(object_path, '/', 2)))
);

create table public.bug_reviews (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.bug_reports(id) on delete restrict,
  reviewer_id uuid references public.profiles(id) on delete set null,
  decision public.review_decision not null,
  note text not null default '' check (char_length(note) <= 4000),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(btrim(message)) between 1 and 500),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (read_at is null or read_at >= created_at)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  action text not null check (char_length(btrim(action)) between 1 and 120),
  entity_id uuid,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create index user_roles_role_idx on public.user_roles (role);
create index organization_members_user_idx on public.organization_members (user_id, organization_id);
create index tester_devices_tester_idx on public.tester_devices (tester_id);
create index projects_organization_idx on public.projects (organization_id);
create index test_cycles_project_idx on public.test_cycles (project_id);
create index test_cycles_status_idx on public.test_cycles (status, starts_at);
create index cycle_assignments_leader_idx on public.cycle_assignments (team_leader_id, cycle_id);
create index cycle_participants_tester_idx on public.cycle_participants (tester_id, cycle_id);
create index bug_reports_participant_idx on public.bug_reports (cycle_id, reporter_id);
create index bug_reports_reporter_idx on public.bug_reports (reporter_id, created_at desc);
create index bug_evidence_report_idx on public.bug_evidence (report_id);
create index bug_reviews_report_idx on public.bug_reviews (report_id);
create index bug_reviews_reviewer_idx on public.bug_reviews (reviewer_id);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id);
create index audit_logs_organization_idx on public.audit_logs (organization_id);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'user_roles', 'organizations', 'organization_members', 'tester_devices',
    'projects', 'test_cycles', 'cycle_assignments', 'cycle_participants', 'bug_reports',
    'bug_evidence', 'bug_reviews', 'notifications', 'audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on table public.%I from public, anon, authenticated', tbl);
  end loop;
end;
$$;

commit;

