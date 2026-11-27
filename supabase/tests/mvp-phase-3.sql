-- Run only on a disposable development database. Every fixture is rolled back.
begin;
do $$
declare
  company uuid := gen_random_uuid();
  other_company uuid := gen_random_uuid();
  admin uuid := gen_random_uuid();
  leader uuid := gen_random_uuid();
  other_leader uuid := gen_random_uuid();
  tester uuid := gen_random_uuid();
  other_tester uuid := gen_random_uuid();
  project uuid;
  cycle uuid;
  scheduled uuid;
  device uuid;
  report uuid;
  rejected_report uuid;
  evidence_path text;
  devices public.device_category[] := array['Mobile']::public.device_category[];
  starts timestamptz := now() - interval '1 hour';
  ends timestamptz := now() + interval '2 hours';
  result record;
begin
  insert into auth.users (id,email,email_confirmed_at,raw_user_meta_data) values
    (company, company || '@example.invalid', now(), '{"signup_role":"company","company_name":"Phase 3 company"}'),
    (other_company, other_company || '@example.invalid', now(), '{"signup_role":"company","company_name":"Other company"}'),
    (admin, admin || '@example.invalid', now(), '{}'),
    (leader, leader || '@example.invalid', now(), '{}'),
    (other_leader, other_leader || '@example.invalid', now(), '{}'),
    (tester, tester || '@example.invalid', now(), '{"signup_role":"tester"}'),
    (other_tester, other_tester || '@example.invalid', now(), '{"signup_role":"tester"}');
  insert into public.user_roles(user_id,role) values (admin,'admin'),(leader,'team_leader'),(other_leader,'team_leader');

  set local role authenticated;
  perform set_config('request.jwt.claim.sub', company::text, true);
  project := public.create_project('Phase 3 project', 'Regression test');
  cycle := public.request_test_cycle(project,'Active workflow','Brief','Instructions','Scope',devices,starts,ends);
  scheduled := public.request_test_cycle(project,'Scheduled','Brief','Instructions','Scope',devices,ends,ends + interval '1 hour');
  if public.edit_test_cycle(scheduled,0,'Pending edit','Brief','Instructions','Revised scope',devices,ends,ends + interval '1 hour') then
    raise exception 'Pending edit unexpectedly required renewed approval';
  end if;
  begin
    perform public.edit_test_cycle(scheduled,1,'Bad date','Brief','Instructions','Scope',devices,ends,starts);
    raise exception 'Inverted schedule accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.edit_test_cycle(scheduled,1,'Duplicate','Brief','Instructions','Scope',devices || devices,ends,ends + interval '1 hour');
    raise exception 'Duplicate device accepted';
  exception when invalid_parameter_value then null;
  end;

  perform set_config('request.jwt.claim.sub', other_company::text, true);
  begin
    perform public.edit_test_cycle(scheduled,1,'Cross-organization edit');
    raise exception 'Other company edited the cycle';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', admin::text, true);
  begin
    perform public.approve_test_cycle(scheduled,leader,0);
    raise exception 'Admin approved a stale cycle version';
  exception when sqlstate '55000' then null;
  end;
  perform public.approve_test_cycle(cycle,leader,0);
  perform public.approve_test_cycle(scheduled,leader,1);
  begin
    perform public.edit_test_cycle(cycle,1,'Admin edit');
    raise exception 'Admin used Company editing RPC';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', company::text, true);
  if public.edit_test_cycle(scheduled,2,'Safe rename') then raise exception 'Title edit revoked approval'; end if;
  if not public.edit_test_cycle(scheduled,3,'Rescheduled','Brief','Instructions','Revised scope',devices,ends,ends + interval '2 hours') then
    raise exception 'Schedule change did not require reapproval';
  end if;
  if exists (select 1 from public.cycle_assignments where cycle_id = scheduled)
    or not exists (select 1 from public.test_cycles where id = scheduled and status = 'pending_approval') then
    raise exception 'Material cycle edit left prior approval or assignment in place';
  end if;
  begin
    perform public.edit_test_cycle(cycle,1,'Unsafe edit','Brief','Instructions','Changed scope',devices,starts,ends);
    raise exception 'Active cycle accepted scope change';
  exception when sqlstate '55000' then null;
  end;

  perform set_config('request.jwt.claim.sub', tester::text, true);
  insert into public.tester_devices(tester_id,category,manufacturer,model,operating_system,os_version)
    values(tester,'Mobile','Fixture','Phone','Android','15') returning id into device;
  if not exists (select 1 from public.available_test_cycles() where id = cycle)
    or exists (select 1 from public.available_test_cycles() where id = scheduled) then
    raise exception 'Cycle discovery failed';
  end if;
  perform public.join_test_cycle(cycle);
  begin
    perform public.join_test_cycle(cycle);
    raise exception 'Duplicate enrollment succeeded';
  exception when unique_violation then null;
  end;
  report := public.submit_bug_report(cycle,device,'Checkout bug','Description','high','Steps','Expected','Actual');
  rejected_report := public.submit_bug_report(cycle,device,'Second bug','Description','low','Steps','Expected','Actual');
  begin
    perform public.reserve_bug_evidence(report,'invalid.svg','image/svg+xml',100);
    raise exception 'Evidence MIME limit bypassed';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.reserve_bug_evidence(report,'big.png','image/png',4194305);
    raise exception 'Evidence size limit bypassed';
  exception when invalid_parameter_value then null;
  end;
  evidence_path := public.reserve_bug_evidence(report,'initial.png','image/png',100);
  if exists (select 1 from public.bug_evidence where object_path = evidence_path) then
    raise exception 'Unfinished upload is visible';
  end if;
  begin
    insert into storage.objects(bucket_id,name) values ('bug-evidence', report || '/unreserved.png');
    raise exception 'Unreserved evidence inserted';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', other_tester::text, true);
  begin
    insert into storage.objects(bucket_id,name) values ('bug-evidence', evidence_path);
    raise exception 'Other Tester uploaded to reserved path';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.reserve_bug_evidence(report,'other.png','image/png',100);
    raise exception 'Other Tester reserved evidence';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', tester::text, true);
  -- A local object row exercises Storage RLS. No file bytes or Storage service are involved.
  insert into storage.objects(bucket_id,name) values ('bug-evidence', evidence_path);
  perform public.discard_evidence_reservation(evidence_path);
  if not exists (select 1 from public.bug_evidence where object_path = evidence_path) then raise exception 'Stored evidence disappeared'; end if;
  begin
    update storage.objects set name = report || '/renamed.png' where name = evidence_path;
    if found then raise exception 'Tester overwrote stored evidence'; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    delete from storage.objects where name = evidence_path;
    if found then raise exception 'Tester deleted stored evidence'; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.resubmit_bug_report(report,0,'Test','Description','high','Steps','Expected','Actual');
    raise exception 'Tester resubmitted an unreviewed report';
  exception when sqlstate '55000' then null;
  end;
  begin
    perform public.record_bug_review(report,0,'accepted','');
    raise exception 'Tester reviewed own report';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', other_leader::text, true);
  if exists (select 1 from public.bug_reports where id = report)
    or exists (select 1 from storage.objects where name = evidence_path) then
    raise exception 'Unassigned Leader could read report or evidence';
  end if;
  begin
    perform public.record_bug_review(report,0,'accepted','');
    raise exception 'Unassigned Leader reviewed';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', admin::text, true);
  begin
    perform public.record_bug_review(report,0,'accepted','');
    raise exception 'Admin used Team Leader review permissions';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', leader::text, true);
  if not exists (select 1 from storage.objects where name = evidence_path) then raise exception 'Assigned Leader cannot read evidence'; end if;
  begin
    perform public.record_bug_review(report,0,'needs_info',E' \t\n');
    raise exception 'Request for changes accepted without feedback';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.record_bug_review(rejected_report,0,'rejected','');
    raise exception 'Rejection accepted without feedback';
  exception when invalid_parameter_value then null;
  end;
  perform public.record_bug_review(report,0,'needs_info','Show the cart first');
  perform public.record_bug_review(rejected_report,0,'rejected','Already captured');
  begin
    perform public.record_bug_review(report,1,'accepted','');
    raise exception 'Accepted before requested changes were resubmitted';
  exception when sqlstate '55000' then null;
  end;

  perform set_config('request.jwt.claim.sub', company::text, true);
  select * into result from public.company_cycle_results() where cycle_id = cycle;
  if not found or result.total <> 2 or result.pending <> 0 or result.changes_requested <> 1 or result.rejected <> 1 or result.accepted <> 0 then
    raise exception 'Incorrect interim results';
  end if;
  if not exists (select 1 from storage.objects where name = evidence_path) then raise exception 'Company cannot read its report evidence'; end if;
  if public.edit_test_cycle(cycle,1,'Safe active rename') then raise exception 'Active title edit unexpectedly required approval'; end if;
  if not exists(select 1 from public.cycle_participants where cycle_id = cycle and tester_id = tester) then
    raise exception 'Active edit disrupted enrollment';
  end if;

  perform set_config('request.jwt.claim.sub', other_tester::text, true);
  begin
    perform public.resubmit_bug_report(report,1,'Test','Description','high','Steps','Expected','Actual');
    raise exception 'Other Tester resubmitted report';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', other_company::text, true);
  if exists (select 1 from public.company_cycle_results() where cycle_id = cycle)
    or exists (select 1 from public.bug_reports where id = report)
    or exists (select 1 from public.bug_reviews where report_id = report)
    or exists (select 1 from public.bug_evidence where object_path = evidence_path)
    or exists (select 1 from storage.objects where name = evidence_path) then
    raise exception 'Cross-organization data leak';
  end if;

  reset role;
  update public.test_cycles set ends_at = now() where id = cycle;
  set local role authenticated;

  perform set_config('request.jwt.claim.sub', tester::text, true);
  if not exists (select 1 from public.bug_reviews where report_id = report and note = 'Show the cart first') then
    raise exception 'Tester cannot read own feedback';
  end if;
  perform public.reserve_bug_evidence(report,'revised.png','image/png',110);
  perform public.resubmit_bug_report(report,1,'Checkout bug revised','More context','high','New steps','Expected','Actual');
  if not exists (select 1 from public.bug_reports where id = report and status = 'submitted' and revision = 2)
    or not exists (select 1 from public.bug_evidence where object_path = evidence_path) then
    raise exception 'Resubmission lost status, revision, or evidence';
  end if;
  perform set_config('request.jwt.claim.sub', leader::text, true);
  begin
    perform public.record_bug_review(report,0,'accepted','');
    raise exception 'Stale Leader review accepted';
  exception when sqlstate '55000' then null;
  end;
  perform public.record_bug_review(report,2,'accepted','Confirmed');
  begin
    perform public.record_bug_review(report,3,'rejected','Late');
    raise exception 'Final status could be overridden';
  exception when sqlstate '55000' then null;
  end;

  perform set_config('request.jwt.claim.sub', tester::text, true);
  begin
    perform public.reserve_bug_evidence(report,'final.png','image/png',100);
    raise exception 'Final report accepted an evidence reservation';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', company::text, true);
  select * into result from public.company_cycle_results() where cycle_id = cycle;
  if not found or result.total <> 2 or result.accepted <> 1 or result.rejected <> 1 or result.pending <> 0 or result.changes_requested <> 0
    or (select count(*) from public.bug_reviews where report_id = report) <> 2 then
    raise exception 'Final results or review history did not persist';
  end if;
  begin
    perform public.edit_test_cycle(cycle,2,'Expired change');
    raise exception 'Expired cycle edited';
  exception when sqlstate '55000' then null;
  end;

  perform set_config('request.jwt.claim.sub', admin::text, true);
  if (select count(*) from public.audit_logs where entity_id = report and action in ('bug_report_reviewed','bug_report_resubmitted')) <> 3 then
    raise exception 'Incomplete report audit log';
  end if;
  if not exists (select 1 from public.audit_logs where entity_id = scheduled and action = 'test_cycle_edited'
    and details->>'reapproval_required' = 'true' and details->'previous_leaders' @> jsonb_build_array(leader)) then
    raise exception 'Material cycle edit did not preserve prior assignment audit';
  end if;
  perform public.approve_test_cycle(scheduled,leader,4);

  reset role;
  set local role anon;
  if exists (select 1 from storage.objects where name = evidence_path) then raise exception 'Anonymous evidence read'; end if;
  begin
    perform public.reserve_bug_evidence(report,'anon.png','image/png',100);
    raise exception 'Anonymous evidence reservation';
  exception when insufficient_privilege then null;
  end;
  reset role;
end;
$$;
rollback;
