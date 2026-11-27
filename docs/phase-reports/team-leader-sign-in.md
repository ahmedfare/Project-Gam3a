# Team Leader sign-in investigation

## Findings

The reported HTTP 400 comes from the Supabase password-token request. The Auth client returns that rejection before saving a session. ArabTesters reaches `/auth/workspace` and reads `public.user_roles` only after the password grant succeeds. The observed attempt therefore failed during authentication. The exact upstream reason remains undetermined because the reported log entry includes the HTTP status but no Auth error code. A confirmed email and a valid Team Leader role do not establish that the account can complete a fresh email/password grant. [Supabase Auth error codes](https://supabase.com/docs/guides/auth/debugging/error-codes)

The current sign-out uses local scope. The Supabase SDK removes the browser's local session and sends a request to revoke the current session's refresh token. The proxy refreshes or checks cookies for protected routes. Neither code path changes the account's email, password, or role. The canonical `team_leader` role maps to `/team-leader`.

The password grant sends email and password directly to Auth without a redirect URL. Site URL and redirect allowlist settings apply to email links and callback flows. The current app implements email confirmation at `/auth/confirm` and has no password-recovery callback or password-update page. Altering the redirect allowlist would not address the reported password grant. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) and [password recovery flow](https://supabase.com/docs/guides/auth/passwords)

## Change

`src/features/auth/actions.ts` now maps stable Auth error codes to actionable messages for credential rejection, email confirmation, rate limiting, verification, and service availability. Missing, restricted, and credential-rejected accounts receive the same public guidance. Server logs record the event name, an allowlisted Auth code or fallback category, and a numeric HTTP status. The action excludes provider messages, account identifiers, credentials, request bodies, and tokens from these diagnostics.

## Live follow-up

1. Deploy the updated app and reproduce the failure once. Note the attempt time. In the app server log, find `Supabase password sign-in failed`. In the Supabase dashboard's Auth logs, match the same time and inspect the password-token request for the provider's error code. Share only the code and status if escalating.
2. For `invalid_credentials`, verify the attempted email matches the account in the same Supabase project and confirm the account was provisioned for email/password sign-in. Supabase can return this code when an account has no password or when credentials do not match. For an account restriction or service code, inspect the corresponding Auth account or project setting before changing anything. [Supabase password-grant implementation](https://github.com/supabase/auth/blob/master/internal/api/token.go)
3. No Supabase setting change was identified for the reported failure. If password recovery is commissioned separately, configure the Site URL and allowlist only the URL of an implemented recovery callback. The existing signup confirmation route is for email confirmation.

## Verification

- Passed `npm.cmd run lint -- --max-warnings=0`, `npm.cmd run typecheck`, and `npm.cmd run build`.
- Playwright with a local Supabase test double verified all four roles can sign in and out, the Team Leader can sign in again, and rejected password grants skip role reads and session writes. Simulated invalid credentials, restrictions, unconfirmed email, rate limiting, service failure, and unknown errors produced safe messages and sanitized server diagnostics.
- Live account verification remains pending. No live settings or account records were changed.
