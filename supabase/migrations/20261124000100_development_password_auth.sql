begin;

-- Autoconfirm is for new accounts. A pre-existing incomplete Auth record must
-- retain its state when a public sign-up request is made for the same address.
create function gam3a_private.mark_development_auth_user_created()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform set_config('arabtesters.new_auth_id', new.id::text, true);
  return new;
end;
$$;

create trigger gam3a_mark_auth_user_created
after insert on auth.users
for each row execute function gam3a_private.mark_development_auth_user_created();

revoke all on function gam3a_private.mark_development_auth_user_created()
  from public, anon, authenticated, service_role, supabase_auth_admin;

-- The Admin API accepts app_metadata; public signup accepts user_metadata.
-- Consume the reserved key so no persistent confirmation flag is left behind.
create function gam3a_private.mark_development_admin_confirmation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user <> 'supabase_auth_admin'
    or new.raw_app_meta_data ->> 'arabtesters_confirm_legacy_account_id' is distinct from new.id::text then
    raise exception 'Invalid development confirmation marker' using errcode = '42501';
  end if;

  perform set_config('arabtesters.admin_confirm_auth_id', new.id::text, true);
  new.raw_app_meta_data := new.raw_app_meta_data - 'arabtesters_confirm_legacy_account_id';
  return new;
end;
$$;

create trigger gam3a_mark_development_admin_confirmation
before update of raw_app_meta_data on auth.users
for each row
when (new.raw_app_meta_data ? 'arabtesters_confirm_legacy_account_id')
execute function gam3a_private.mark_development_admin_confirmation();

-- GoTrue confirms before it applies Admin API metadata in the same transaction.
-- The row predicate is evaluated immediately, so new users never queue this check.
create function gam3a_private.check_development_legacy_confirmation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user <> 'supabase_auth_admin'
    or current_setting('arabtesters.admin_confirm_auth_id', true) is distinct from new.id::text then
    raise exception 'Existing account setup requires authorized operator confirmation' using errcode = '23514';
  end if;

  return null;
end;
$$;

create constraint trigger gam3a_guard_email_autoconfirm
after update of email_confirmed_at on auth.users
deferrable initially deferred
for each row
when (old.email_confirmed_at is null and new.email_confirmed_at is not null
  and current_setting('arabtesters.new_auth_id', true) is distinct from new.id::text)
execute function gam3a_private.check_development_legacy_confirmation();

revoke all on function gam3a_private.mark_development_admin_confirmation(),
  gam3a_private.check_development_legacy_confirmation()
  from public, anon, authenticated, service_role, supabase_auth_admin;

-- Install as the development project's Send Email Auth Hook to stop delivery
-- from the Auth API as well as from ArabTesters. Never retain the hook payload.
create function gam3a_private.pause_development_auth_email(event jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  -- Acknowledge security notifications without delivery so they cannot abort
  -- the underlying account change. Reject requests whose purpose is email auth.
  select case when event #>> '{email_data,email_action_type}' in (
    'password_changed_notification', 'email_changed_notification', 'phone_changed_notification',
    'identity_linked_notification', 'identity_unlinked_notification',
    'mfa_factor_enrolled_notification', 'mfa_factor_unenrolled_notification'
  ) then '{}'::jsonb
  else '{"error":{"http_code":403,"message":"Email-based authentication is unavailable."}}'::jsonb end;
$$;

revoke all on function gam3a_private.pause_development_auth_email(jsonb) from public, anon, authenticated, service_role;
grant usage on schema gam3a_private to supabase_auth_admin;
grant execute on function gam3a_private.pause_development_auth_email(jsonb) to supabase_auth_admin;

commit;
