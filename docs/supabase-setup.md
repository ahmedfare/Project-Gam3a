# Supabase setup

Use a dedicated development Supabase project for this sprint. Deploy the app and Auth Site URL over HTTPS outside localhost.

## Apply the database migrations

1. In the [Supabase dashboard](https://supabase.com/dashboard), create or open the development project. Keep database passwords and secret keys in your operator environment.
2. For a fresh project, apply the files in `supabase/migrations` in filename order. For an existing project, use the migration order and apply only files the target has yet to receive. See the [Phase 3 upgrade instructions](#upgrade-an-existing-project-to-phase-3). For development, run each file in the project's SQL Editor. For migration tracking with the Supabase CLI, run `supabase init` once if the local CLI config is missing, then run `supabase link --project-ref <development-project-ref>` and `supabase db push` from this repository instead. Choose one method for a given target. [Supabase migrations](https://supabase.com/docs/guides/deployment/database-migrations)
3. Verify that Storage contains the private `bug-evidence` bucket. Phase 3 limits new uploads to 4 MiB per file and five files per report. The bucket allows PNG, JPEG, WebP, MP4 and WebM. Use the migration's bucket name.

## Configure password-only authentication for development

1. In the development project's SQL Editor, run [the reviewed password-only migration](../supabase/migrations/20261124000100_development_password_auth.sql) after the six earlier migrations and **before** changing the confirmation setting. If an earlier draft was applied to a database, it needs a separate incremental upgrade.
2. Go to **Authentication → Auth Hooks → Add hook**, choose **Send Email**, and use the **Postgres function** hook type. Select the `gam3a_private` schema and the `pause_development_auth_email` function, then enable the hook. If there is a pre-existing Send Email hook, retain its settings so it can be restored. While the development hook is active, Supabase pauses Auth email delivery for the project, including recovery, OTP, and invitations. [Supabase Send Email hook](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook)
3. Go to **Authentication → Sign In / Providers**. Set **Allow new users to sign up** to on. Under **Email**, keep **Enable Email provider** on and turn **Confirm Email** off, then save. Keep anonymous sign-in off. For a dedicated password-only project, leave the phone and unused social providers off. Supabase creates a session immediately on successful email/password registration. [Supabase Auth settings](https://supabase.com/docs/guides/auth/general-configuration)
4. If **Authentication → URL Configuration** lists an old `/auth/confirm` redirect allowlist entry, remove that entry. Keep the Site URL for the current app origin. Email templates and redirect URLs are unnecessary for password sign-in. Older links previously issued by Supabase remain subject to their original expiry.
5. In the repository, copy `.env.example` to `.env.local` if needed and set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from the project's Connect panel. A legacy **anon** JWT is also accepted. Keep `SUPABASE_EVIDENCE_BUCKET=bug-evidence`. The app uses the publishable key and each user's session.
6. Restart the app in PowerShell and open [the sign-up page](http://localhost:3126/sign-up).

   ```powershell
   npm.cmd ci
   npm.cmd run dev -- --hostname localhost --port 3126
   ```

Public sign-up provisions Tester or Company only. A Company signup creates a new organization atomically with the role and owner membership. Supabase rejects explicit unsupported signup roles. Pre-existing Auth users and accounts created without signup metadata have a profile and no portal access until an operator assigns a role. Updating Auth user metadata after signup does not modify ArabTesters roles.

Supabase marks newly registered password accounts ready to sign in. That status does not prove ownership of the email address. Operators should independently verify whom they promote to a privileged role. Existing incomplete accounts require the [operator confirmation procedure](#confirm-or-reset-an-existing-account-without-email).

## Bootstrap the first development Admin

1. In **Authentication → Users** in the development project, create a dedicated email/password user using the dashboard. Choose **Auto Confirm User** when creating the new operator-controlled account. Use a strong unique password and copy the resulting Auth UUID. Use an account with no ArabTesters role.
2. Open [the first-admin SQL template](../supabase/bootstrap/first-admin.sql). Copy the contents into the development project's SQL Editor, replacing the two placeholders with the verified Auth UUID and confirmed email. Keep the template placeholders in version control.
3. Run the block once as the project database operator. It verifies the UUID and email against the same confirmed account, refuses an existing Admin or an account already assigned a role, and adds an audit entry.
4. Sign in with that account. The app should route to `/admin`. After applying the role-management migration, register a development Tester and promote it from Admin → Users after independently verifying the account. See the [role-management setup and checklist](phase-reports/admin-role-management.md).

## Confirm or reset an existing account without email

Use a trusted server-side tool with the development project's Supabase secret key or legacy service-role key. Confirm the owner's identity independently, then match the account UUID and email with `operator.auth.admin.getUserById(accountId)`. Here `operator` is the privileged Supabase client in the operator's tool. Keep its key and any replacement password out of source, browser code, Next.js public variables, and logs.

For an independently verified legacy account, pass the following fields in one Admin API request. Use the UUID returned by the account lookup. The confirmation marker is accepted through trusted application metadata and removed before storage. The standard Dashboard confirmation request lacks this marker, so use this procedure for legacy accounts.

```ts
const { error } = await operator.auth.admin.updateUserById(accountId, {
  email_confirm: true,
  app_metadata: { arabtesters_confirm_legacy_account_id: accountId },
});
if (error) throw new Error("Operator confirmation failed");
```

For an authorized password reset, use a secure prompt or secret manager to supply `replacementPassword` to the same tool. Set only `password` to reset an account and leave its confirmation status alone. For a legacy account whose old password cannot be trusted, include the replacement password in the marked confirmation request so both changes occur together. Supabase applies its password policy and hashing. An explicit password reset can revoke the target user's existing sessions. Deliver the replacement only through an approved secure channel. [Supabase Admin user update](https://supabase.com/docs/reference/javascript/auth-admin-updateuserbyid)

```ts
const { error } = await operator.auth.admin.updateUserById(accountId, {
  password: replacementPassword,
});
if (error) throw new Error("Operator password reset failed");
```

Leave the Send Email hook active. It rejects email authentication requests and acknowledges security email notifications without sending them.

## Verify a configured instance

- Sign up a new Tester and Company. Verify both go directly to their dashboards and the Company can see only its own organization membership. Sign out and sign in again with each account. Repeat sign-in, sign-out, and re-sign-in with an existing Admin and Team Leader.
- As each role, visit another role's child URL directly and from an existing workspace tab. Verify the browser returns to the account's own dashboard. Repeat with the development Admin and Team Leader.
- With a publishable key and those signed-in sessions, verify denied role and organization membership writes and cross-organization reads against the Data API. Test a submitted unsupported signup role against a disposable development account and verify it never receives a privileged role.
- As an operator in development, seed two organizations, scoped cycles, and report/evidence rows for testing. Verify private Storage objects can only be read by report-authorized identities, and that only the owning Tester can upload to a reserved path on an eligible report. Verify client deletions and overwrites are denied. Remove the test fixtures or reset the disposable environment after testing.

For the earlier workflow, see the [Part 2 checklist](mvp-part-02-checklist.md).
See the [password-only auth report](phase-reports/development-password-auth.md) for the provider verification checklist and Team Leader diagnostics.

## Upgrade an existing project to Phase 3

1. Open the target project’s SQL Editor and confirm migrations `00100` through `00400` from this repository have already been applied. Verify the target project and its migration history before running any files. If you maintain migrations through the Supabase CLI, use its migration history and `supabase db push --dry-run` before pushing the pending files.
2. For a SQL Editor deployment, paste the complete [workflow migration](../supabase/migrations/20261123000500_mvp_phase_3_workflow.sql) in a new query and run it. After it succeeds, paste and run the complete [evidence migration](../supabase/migrations/20261123000600_mvp_phase_3_evidence.sql) in a second query. On a failure, the file’s transaction rolls back. Fix the reported issue before proceeding or deploying the app.
3. Under Storage, open `bug-evidence`. Confirm it is private, the per-file limit is 4 MiB, the allowed MIME types are PNG, JPEG, WebP, MP4 and WebM, and the project’s global Storage limit is at least 4 MiB. Retain the `SUPABASE_EVIDENCE_BUCKET=bug-evidence` setting.
4. Stop the local Next.js process with Ctrl+C and run `npm.cmd run dev -- --hostname localhost --port 3126`. For a hosted app, build and deploy the matching revision after SQL succeeds. Keep the existing Supabase URL and publishable key for that target. The app host must allow a raw request body of at least 4 MiB on the evidence route.
5. Open [sign-in](http://localhost:3126/sign-in) for a local preview and run the [Phase 3 manual checklist](phase-reports/mvp-phase-3.md#manual-verification).

