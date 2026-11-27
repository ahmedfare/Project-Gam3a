# Role dashboard navigation

## Root cause

Phase 3 removed the Workspaces breadcrumb but left the landing page's four-role directory at `/#portals` and left links that opened role-specific portals from the landing page. Sign-in, sign-up with a session, and email confirmation still routed through the rendered `/auth/workspace` handoff.

## Changes

- Removed the landing directory and portal links. The landing page keeps its public sign-in and account creation actions, tester and company descriptions, and product preview.
- Successful authentication resolves the role from `public.user_roles` with the user's server-side Supabase session and redirects straight to the assigned dashboard. Accounts without a role reach the existing access-denied screen.
- Portal topbars show the current page label. The sidebar, brand link, and profile return link lead to destinations for the authorized role.
- `/auth/workspace` and `/workspaces` return temporary redirects using the server's identity check. The former landing bookmark, `/#portals`, forwards browsers to that same check. Signed-out visitors go to sign-in. Requested destinations in query parameters are ignored.
- Role protection, the organization model, RLS policies, and database records are unchanged.

## Modified files

| Area | Files |
| --- | --- |
| Landing and portal navigation | `src/app/page.tsx`, `src/components/brand.tsx`, `src/features/portals/sidebar.tsx`, `src/features/portals/topbar.tsx`, `src/features/portals/legacy-workspace-bookmark.tsx` |
| Sign-in and role routing | `src/features/auth/actions.ts`, `src/features/auth/auth-screen.tsx`, `src/lib/auth/portal-access.ts`, `src/proxy.ts` |
| Legacy endpoints | Replaced `src/app/auth/workspace/page.tsx` with `src/app/auth/workspace/route.ts` and added `src/app/workspaces/route.ts` |
| Profile and fallback navigation | `src/app/auth/profile/page.tsx`, `src/features/workflow/profile.tsx`, `src/app/auth/access-denied/page.tsx`, `src/app/(portals)/error.tsx` |
| Documentation | `docs/architecture.md` and this report |

## Verification

- Passed `npm.cmd run lint -- --max-warnings=0`, `npm.cmd run typecheck`, and `npm.cmd run build`.
- Playwright against the production build and a local Supabase test double verified direct sign-in, sign-out, and a second direct sign-in for Tester, Company, Team Leader, and Admin. It also checked account creation with an immediate session, email confirmation, cross-role redirects, both legacy URLs, the former landing bookmark, and the unassigned-account path.
- Local PostgreSQL regressions passed, including cross-organization isolation, role boundaries, and existing Phase 3 workflows.
- The live Supabase project was left untouched. The app update requires no SQL migration.
