# MVP Part 2 development checklist

## Supabase operator setup

- For a project where both Part 1 migrations were already run in the SQL Editor, run **only** [the Part 2 migration](../supabase/migrations/20261123000300_mvp_workflow.sql) once, in that same project. For a CLI-managed project with Part 1 already tracked, push the pending migration using the CLI. The existing migrations remain unchanged.
- Keep the current `.env.local`. The existing URL, publishable or legacy anon key, and private evidence bucket configuration are sufficient.
- If needed, provision a confirmed development Admin and Team Leader following [Supabase setup](supabase-setup.md). Auth metadata cannot assign those roles.
- In Supabase Auth email settings, set the subject to “Confirm your ArabTesters account” and use “Confirm your email to open your ArabTesters workspace” in the body. Keep the link destination `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}`. Hosted email templates and sender display names are operator-managed.

## Verify the workflow

1. Sign in as a fresh Tester. Confirm the overview uses the profile name and shows zero joined cycles, submitted reports, and saved devices. Update your display name in Profile & settings and refresh.
2. Add a Mobile device, edit its nickname, refresh, then sign out and back in. Verify the edit persists. Use a separate disposable device to verify removal confirmation and persistence.
3. Sign in as a fresh Company. Confirm zero projects and cycles. Create and edit a project, refresh, and confirm the values persist. A second Company should see neither the project nor its cycle.
4. Request a Mobile test cycle with a start before the current UTC time and an end in the future. Confirm an end before the start is rejected. Confirm the valid request is Pending approval and invisible to Testers until approval.
5. Sign in as Admin and approve the request with a provisioned Team Leader. Confirm the audit entry and that the assigned Team Leader sees the cycle. Other leaders must not see it.
6. Sign in as the Tester with a Mobile device. Join the approved cycle and verify it moves to My assignments. A Tester with only a Desktop device should not be able to join. Replaying a join must not add another assignment.
7. In My assignments, submit a report with description, severity, steps, results and the saved Mobile environment. Verify the Submitted status after refresh and sign-out/sign-in. Confirm the Company and assigned Team Leader can view it, and a different Company, leader, or Tester cannot.
8. Confirm evidence uploads, review decisions, earnings, and results aggregation are labeled as deferred or Planned. Use an approved development window and disposable accounts for tests that create records.

