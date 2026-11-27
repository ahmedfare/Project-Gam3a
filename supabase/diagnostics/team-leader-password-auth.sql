-- Run as a project operator in the SQL Editor. Replace the UUID with the
-- existing Auth account's ID. This query returns flags, never emails or hashes.
begin read only;

select
  u.email is not null as has_email,
  exists (
    select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email'
  ) as has_email_identity,
  nullif(u.encrypted_password, '') is not null as has_password,
  u.email_confirmed_at is not null as auth_email_ready,
  coalesce(u.banned_until > now(), false) as suspended,
  u.deleted_at is not null as deleted,
  r.role as app_role
from auth.users u
left join public.user_roles r on r.user_id = u.id
where u.id = '00000000-0000-0000-0000-000000000000'::uuid;

rollback;
