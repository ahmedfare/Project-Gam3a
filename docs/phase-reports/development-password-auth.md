# Development password-only authentication

## Changes

New Tester and Company registrations use Supabase's direct password sign-up response. The server validates the returned session, stores it with the existing Supabase SSR cookie handling, and reads the canonical role before redirecting to the dashboard. If Supabase returns no session, registration shows an error with an administrator contact action. Public registration still accepts only Tester and Company. Existing Admin and Team Leader accounts continue to sign in with their provisioned email and password.

The email-confirmation route, its OTP action, and confirmation messages were removed. The project already had no Forgot Password page or recovery endpoint. The production route list contains no email callback or password-update page. Supabase still handles password hashing and token issuance.

The reviewed migration allows automatic confirmation during account creation and protects incomplete accounts created before the rollout. It also adds the development Send Email hook. Existing account rows, credentials, sessions, earlier migrations, roles, and RLS policies are preserved by installation. Previously issued Supabase links retain their normal expiry.

## Pre-deployment review

The original trigger rejected all confirmations of existing accounts, including legitimate Auth Admin API calls. GoTrue uses the same database role and confirmation write for both public signup and administrative confirmation. The updated migration checks legacy confirmation at transaction end. An operator's Admin API request supplies the target UUID in a server-only `app_metadata` field in that transaction. The trigger strips the field before storage. The public signup payload uses user metadata and cannot set this marker. Supabase still handles confirmation, token cleanup, and the Admin API audit event when Auth audit logging is enabled. [Supabase Auth Admin implementation](https://github.com/supabase/auth/blob/master/internal/api/admin.go)

The hook returns an error for OTP, signup verification, recovery, invitations, and other email authentication requests. It acknowledges the documented security notifications without delivery so that an account operation can complete if Supabase tries to send one. Password sign-in and new password signup with Confirm Email off use Supabase's password flow. Use the [operator procedure](../supabase-setup.md#confirm-or-reset-an-existing-account-without-email) for legacy confirmation and direct password reset. [Supabase Send Email hook](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook)

## Modified files

| Area | Files |
| --- | --- |
| Password-only registration and sign-in | `src/features/auth/actions.ts`, `src/features/auth/auth-form.tsx`, `src/lib/supabase/server.ts` |
| Email UI removal | Deleted `src/app/auth/confirm/page.tsx`. Updated `src/app/auth/access-denied/page.tsx` and `src/features/workflow/admin-users.tsx`. |
| Database guard and email hook | [`20261124000100_development_password_auth.sql`](../../supabase/migrations/20261124000100_development_password_auth.sql) |
| Regression and diagnostics | [`development-password-auth.sql`](../../supabase/tests/development-password-auth.sql) and [`team-leader-password-auth.sql`](../../supabase/diagnostics/team-leader-password-auth.sql) |
| Documentation | `docs/supabase-setup.md`, `docs/architecture.md`, and this report |

## Team Leader sign-in investigation

The reported `invalid_credentials` belongs to Supabase's password grant, before any session is created or Team Leader role is read. Supabase returns separate codes for an unconfirmed email and an active ban. A password mismatch, a missing password, or a mismatch between the submitted account and the configured Auth project can produce `invalid_credentials`. The exact cause for the live account remains unverified. [Supabase Auth error codes](https://supabase.com/docs/guides/auth/debugging/error-codes)

1. Match the app server's `Supabase password sign-in failed` entry to the password-grant event in Auth logs. Verify the running app uses the same Supabase project where the Team Leader account exists.
2. Run the [read-only diagnostic](../../supabase/diagnostics/team-leader-password-auth.sql) in that project's SQL Editor with the Team Leader's **Auth UUID**. It returns whether the account has an email identity, a stored password, an incomplete Auth state, or an active restriction. It returns no email addresses, tokens, or password hashes.
3. If the account has an email identity and stored password, verify the owner is using the correct account and authentication method. A stored-password flag cannot establish that a supplied password matches. Share only the Auth code and diagnostic flags if escalating.

## Verification

- Passed `npm.cmd run lint -- --max-warnings=0`, `npm.cmd run typecheck`, and `npm.cmd run build`.
- Local PostgreSQL passed new Tester and Company signup, default rejection of legacy confirmation, the marked Admin flow, marker scope and cleanup, password-only account writes, Admin and Team Leader provisioning, hook permissions, and organization isolation. Existing Phase 3 regressions also passed.
- Playwright against a local Supabase test double backed by PostgreSQL verified immediate public signup and password sessions for all four roles. It covered confirmation with the Admin SDK against the test double, preservation of the original password after confirmation, and sign-in with a replacement password following an explicit operator reset. The test double checks the hook decision and records outbound email endpoint calls.
- The migration was reviewed against the Supabase Auth implementation. Live Supabase settings and accounts were left untouched.

## Development rollout

Follow [Configure password-only authentication for development](../supabase-setup.md#configure-password-only-authentication-for-development). Apply the migration first, enable the Send Email SQL hook, leave the Email provider and public sign-up enabled, and turn Confirm Email off. Restart or redeploy the app.

In a disposable Supabase development project, register a new Tester and Company and verify direct dashboard access, sign-out, and sign-in. Check existing password sign-in for Admin and Team Leader. Exercise operator confirmation and password reset against dedicated legacy fixtures and confirm the resulting password sign-in. Verify that a new password recovery request is rejected and no recovery message arrives while the hook is enabled.
