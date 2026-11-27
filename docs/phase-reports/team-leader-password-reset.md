# Team Leader password reset review

The latest reported Supabase response is `invalid_credentials` during the password grant. The live diagnostic confirms that the target account has an email identity, a stored password, a ready email state, and the Team Leader role, with no active suspension or deletion. These checks establish the account state. Only Auth can validate the password supplied during sign-in. The retained local Next.js logs did not contain a newer sign-in error that could be attributed to this account. To confirm the live error, match the attempt's timestamp to the Supabase Auth log for `POST /auth/v1/token?grant_type=password`. Use the Auth code and HTTP status when reporting it. [Supabase Auth error codes](https://supabase.com/docs/guides/auth/debugging/error-codes)

## Run on Windows

Use the locally installed Node.js runtime and a trusted interactive PowerShell terminal. From the repository root, review the configured project reference and target Auth UUID.

```powershell
Set-Location -LiteralPath 'C:\Users\LENOVO\Desktop\Project Gam3a'
node .\supabase\operators\reset-team-leader-password.mjs
```

Review mode reads the hosted project URL from `.env.local`. It performs no network requests and prompts for no credentials. Check that the printed project reference matches the dashboard where the diagnostic was run and the Supabase project used by the running app. The target UUID is fixed to `8d98f2b7-c5b7-446b-a8f0-ac0a97b8f7fc`.

After explicit approval and independent verification of the account owner, run the operator command from the same terminal.

```powershell
node .\supabase\operators\reset-team-leader-password.mjs --execute
```

1. Type the project reference from the Supabase Dashboard. Then enter the project's `sb_secret_` key or its legacy `service_role` key at the hidden prompt. Use **Settings → API Keys** in the matching project to obtain it. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
2. At the hidden prompts, enter the independently verified account email, then enter and repeat a new password. Passwords must be at least 12 characters and at most 72 UTF-8 bytes.
3. Type `RESET` at the final prompt. The script sends a password-only Admin update to the exact Auth UUID over HTTPS. Supabase handles hashing. No recovery email or OTP is requested. [Supabase Admin user update](https://supabase.com/docs/reference/javascript/auth-admin-updateuserbyid)
4. Deliver the password through the approved secure channel and have the account owner sign in. Confirm the Team Leader dashboard and existing assignments are accessible. Supabase can revoke the account's existing sessions when it resets a password. [Supabase password storage and session handling](https://github.com/supabase/auth/blob/master/internal/models/user.go)

If the Admin API result is uncertain, check Auth logs or verify the resulting sign-in before retrying. Avoid entering keys or passwords into the command line, chat, or files.

## Verification

The script passed syntax validation, review mode, and mocked API tests for project and account checks, cancellation, a password-only update, and sanitized errors. A Windows terminal test confirmed that entered values were hidden and cancellation sent no update. Lint, TypeScript, and the production build passed. No live Admin API request or password update was made.
