# ArabTesters Admin role management

Admin → Users now lists names, Auth emails, canonical roles, and account status. The directory includes unassigned accounts and excludes soft-deleted accounts. The page offers promotion for confirmed, unsuspended Testers and demotion for Team Leaders, with confirmation, pending, success, and error feedback.

The role-change action checks the Admin session and validates inputs. The database RPC independently requires a confirmed, unsuspended Admin, locks the target role, checks the expected current role, and permits only Tester → Team Leader or Team Leader → Tester. It updates `public.user_roles` and records the actor, target, previous role, and new role in `audit_logs` in one transaction. The operation leaves the Auth account and its credentials intact. Admin and Company roles are outside the supported transitions, so this workflow cannot change the last Admin or the caller's own role. Public signup continues to support Tester and Company only. [Supabase function privilege guidance](https://supabase.com/docs/guides/database/functions)

## Work history and conflicts

A Tester enrolled in an approved, unended cycle cannot be promoted. A Team Leader assigned to an approved, unended cycle cannot be demoted. Both rules include approved cycles scheduled for a future start and open cycles with no end time. Close the relevant cycle through an authorized operator procedure or wait for its end time. This feature does not add cycle reassignment or closure.

Devices, participations, assignments, and reports keep their record IDs and account references. New devices, participation, assignments, and report creation still require the corresponding current role. The database coordinates role changes and new work through locks on the account role row. RLS uses the current role for Tester history and assigned Team Leader access. After demotion, the former leader loses assigned-cycle access and can again see their own retained Tester history.

The app reads roles from Postgres on server-verified navigation. If a signed-in Tester or Team Leader visits the other role's portal after a change, the server redirects them to their current dashboard. An already rendered screen can remain visible until the next server request.

## Apply to live Supabase

1. Verify the existing project has all three MVP migrations. If they were applied through the SQL Editor, open that same project's SQL Editor and run only [`20261123000400_admin_role_management.sql`](../../supabase/migrations/20261123000400_admin_role_management.sql). If prior migrations are tracked by the Supabase CLI, confirm the linked project, check `supabase migration list`, then run `supabase db push` for the pending migration.
2. Wait for a successful result before deploying or restarting the updated app. The migration reloads the PostgREST schema. The existing environment variables are sufficient.
3. Sign in as an Admin and open `/admin/users`. Use a confirmed Tester with no unended enrollment to verify promotion. Keep a second browser session signed in as that Tester and navigate within the Tester workspace. It should switch to the Team Leader dashboard. Demote the same account, confirm the second session returns to Tester, and check both entries at `/admin/audit-logs`.
4. Verify blocked cases with development accounts. Company and Admin rows should offer no role changes. A Tester with an open enrollment, a Team Leader with an open assignment, and a non-Admin request must all be denied.

The migration was tested locally and has not been applied to live Supabase by this work.

## Verification

- Lint with zero warnings, TypeScript, and production build passed.
- A local Postgres engine with Supabase Auth and Storage schema stubs applied all four migrations. It verified directory privacy and statuses, non-Admin and invalid role denial, suspended Admin denial, open-cycle conflicts, audit records, retained account and history, and immediate RLS changes after promotion and demotion.

- Browser tests with a simulated Supabase API backed by local Postgres verified the directory, restricted controls, confirmation and cancellation, both audit entries, and dashboard switching in an existing Tester session on sidebar navigation, including a previously visited Tester route.
