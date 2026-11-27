begin;

alter table public.bug_evidence
  add column file_name text not null default 'Evidence file' check (char_length(file_name) between 1 and 160),
  add column media_type text check (media_type in ('image/png','image/jpeg','image/webp','video/mp4','video/webm')),
  add column size_bytes integer check (size_bytes between 1 and 4194304);

create function gam3a_private.owns_editable_report(p_report uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select gam3a_private.has_role('tester') and exists (
    select 1 from public.bug_reports r where r.id = p_report and r.reporter_id = (select auth.uid())
      and (r.status = 'needs_info' or (r.status = 'submitted' and gam3a_private.tester_can_join(r.cycle_id)))
  );
$$;

create function gam3a_private.can_upload_evidence(p_path text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  select e.report_id into target from public.bug_evidence e
    where e.object_path = p_path and e.size_bytes is not null
      and e.created_at > clock_timestamp() - interval '15 minutes'
      and gam3a_private.owns_editable_report(e.report_id)
    for share;
  return found and gam3a_private.owns_editable_report(target);
end;
$$;

create function gam3a_private.evidence_is_uploaded(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from storage.objects where bucket_id = 'bug-evidence' and name = p_path);
$$;

revoke all on function gam3a_private.owns_editable_report(uuid), gam3a_private.can_upload_evidence(text),
  gam3a_private.evidence_is_uploaded(text) from public, anon, authenticated;
grant execute on function gam3a_private.can_upload_evidence(text), gam3a_private.evidence_is_uploaded(text) to authenticated;

create function public.reserve_bug_evidence(p_report uuid, p_name text, p_type text, p_size integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  object_key text;
  suffix text;
begin
  if not gam3a_private.has_role('tester') then raise exception 'Tester role required' using errcode = '42501'; end if;
  perform 1 from public.bug_reports where id = p_report and reporter_id = (select auth.uid()) for update;
  if not found or not gam3a_private.owns_editable_report(p_report) then
    raise exception 'Own editable report required' using errcode = '42501';
  end if;
  suffix := case p_type when 'image/png' then '.png' when 'image/jpeg' then '.jpg'
    when 'image/webp' then '.webp' when 'video/mp4' then '.mp4' when 'video/webm' then '.webm' end;
  if suffix is null or p_size is null or p_size not between 1 and 4194304
    or p_name is null or char_length(btrim(p_name)) not between 1 and 160
    or p_name ~ '[[:cntrl:]]' then
    raise exception 'Invalid evidence metadata' using errcode = '22023';
  end if;
  -- Lock expired reservations before checking for an object committed by a concurrent upload.
  perform 1 from public.bug_evidence e where e.report_id = p_report and e.size_bytes is not null
    and e.created_at <= clock_timestamp() - interval '15 minutes' for update;
  delete from public.bug_evidence e where e.report_id = p_report and e.size_bytes is not null
    and e.created_at <= now() - interval '15 minutes' and not gam3a_private.evidence_is_uploaded(e.object_path);
  if (select count(*) from public.bug_evidence e where e.report_id = p_report) >= 5 then
    raise exception 'Maximum of five files per report' using errcode = '55000';
  end if;
  object_key := p_report::text || '/' || gen_random_uuid()::text || suffix;
  insert into public.bug_evidence(report_id, object_path, file_name, media_type, size_bytes)
    values (p_report, object_key, btrim(p_name), p_type, p_size);
  return object_key;
end;
$$;

create function public.discard_evidence_reservation(p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare reservation uuid;
begin
  select e.id into reservation from public.bug_evidence e
  where e.object_path = p_path and e.size_bytes is not null
    and gam3a_private.has_role('tester')
    and exists (select 1 from public.bug_reports r where r.id = e.report_id and r.reporter_id = (select auth.uid()))
  for update;
  if found and not gam3a_private.evidence_is_uploaded(p_path) then
    delete from public.bug_evidence where id = reservation;
  end if;
end;
$$;
revoke all on function public.reserve_bug_evidence(uuid,text,text,integer),
  public.discard_evidence_reservation(text) from public, anon, authenticated;
grant execute on function public.reserve_bug_evidence(uuid,text,text,integer),
  public.discard_evidence_reservation(text) to authenticated;

alter policy evidence_read on public.bug_evidence
using (gam3a_private.can_read_report(report_id) and gam3a_private.evidence_is_uploaded(object_path));

update storage.buckets set public = false, file_size_limit = 4194304,
  allowed_mime_types = array['image/png','image/jpeg','image/webp','video/mp4','video/webm']
  where id = 'bug-evidence';

alter policy gam3a_evidence_no_client_insert on storage.objects to anon
with check (bucket_id <> 'bug-evidence');
create policy gam3a_evidence_insert_boundary on storage.objects as restrictive for insert to authenticated
with check (bucket_id <> 'bug-evidence' or gam3a_private.can_upload_evidence(name));
create policy gam3a_evidence_upload on storage.objects for insert to authenticated
with check (bucket_id = 'bug-evidence' and gam3a_private.can_upload_evidence(name));

notify pgrst, 'reload schema';
commit;

