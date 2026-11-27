# ArabTesters architecture

ArabTesters uses Next.js App Router, TypeScript, Tailwind CSS and Supabase. The landing page contains a labeled fictional preview. Authenticated pages query Supabase under the signed-in identity and row-level security.

| Area | Location |
| --- | --- |
| Layouts, auth screens and page routes | `src/app` |
| Cookie sessions and canonical roles | `src/lib/supabase`, `src/lib/auth`, `src/proxy.ts` |
| Workflow pages, validation and server actions | `src/features/workflow` |
| Authenticated evidence upload and download | `src/app/api/evidence/[id]/route.ts` |
| Devices | `src/features/devices` |
| Shared portal navigation and public preview fixtures | `src/features/portals` |
| Schema and access policy history | `supabase/migrations` |

## Route map

| Role | Overview | Child pages |
| --- | --- | --- |
| Tester | `/tester` with real joined-cycle, report, and device counts | `cycles` discovery, `assignments` enrollment and submission, `reports` feedback, evidence and resubmission, `devices` CRUD, `settings` display name, `earnings` Planned |
| Company | `/company` with authorized project and cycle counts | `projects` creation, inline details and owner editing, `cycles` request, status and versioned editing, `reports` organization reports and reviews, `settings` memberships, `results` cycle counts and report drill-down |
| Team Leader | `/team-leader` | `cycles` assigned cycles, `reviews` scoped decisions and reports awaiting changes, `reports` completed reports and review history, `activity` Planned |
| Admin | `/admin` | `approvals` approve and assign, `organizations`, `users`, `team-leaders`, `audit-logs`, `operations` Planned |
| Account | `/sign-in`, `/sign-up` | `/auth/profile`, `/auth/access-denied` |

After password sign-in or registration with an immediate session, the server action reads the account's canonical role using its Supabase session and redirects directly to the assigned dashboard. New development accounts use the [password-only Supabase configuration](supabase-setup.md#configure-password-only-authentication-for-development). The old `/auth/workspace` and `/workspaces` URLs are redirect-only. Browsers with the old `/#portals` bookmark reach the same role check through `/workspaces`.

Each role layout and page loader verifies the current identity. A signed-in user who opens another role’s portal is redirected to their own dashboard. Server actions also verify the allowed role and validate input. The app passes the user’s Supabase session to PostgREST, so grants and RLS apply to reads and restricted table writes. Transactional workflow RPCs validate the actor and the targets in Postgres. They derive Company ownership and Tester identity from the database and session.

## Part 2 workflow

Company owners maintain projects. Creating a project requires one owned organization, so the database can derive its organization without a client-supplied ID. A cycle request requires an owned project and starts pending. Admin approval records a Team Leader assignment and audit entry in the same transaction. An out-of-window cycle retains its stored status but is excluded from new Tester discovery and submission.

Tester discovery requires an approved cycle, an assigned Team Leader, the active UTC window, and a matching category if the cycle restricts device categories. No category restriction permits any Tester to join. Duplicate joining is blocked by the participant primary key. The schema has no capacity or quota model. Joined cycles remain visible as history. Report submission requires an active eligible enrollment and a supported owned device. The device environment is stored as a text snapshot, so later device edits or deletion preserve report context.

## Phase 3 workflow

Team Leaders review only reports in their assigned cycles. A review records the decision, feedback and audit event in one transaction. Testers can revise their own changes-requested reports, including after the cycle ends, and see the existing decisions and feedback after resubmission. Revision checks prevent stale submissions and decisions. Company users see reports, review history and exact per-cycle counts through organization-scoped RLS.

Company owners can edit pending cycles, rename scheduled or active cycles, and request renewed Admin approval for material edits to scheduled cycles. Version checks protect both editing and Admin approval. Finished cycles are read-only. When approval is renewed, the previous assignment is recorded in the audit event, then removed so an Admin can select a Team Leader for the updated cycle.

Evidence upload runs with the Tester's session and reserves a report-scoped object path before storing the file in the private bucket. The app validates the file, tracks upload progress and serves an authenticated download link. Report scope and Storage RLS also apply to direct Supabase access. See the [Supabase setup](supabase-setup.md) and the [Phase 3 checklist](phase-reports/mvp-phase-3.md).

