# MVP Part 1 — Supabase foundation and portal access

Implemented on 2026-11-23.

## Delivered

- Supabase SSR with server-only configuration, HttpOnly session cookies, Proxy refresh, email/password sign-up and sign-in, email confirmation, and sign-out.
- Public Tester and Company registration. A database trigger provisions the profile and canonical role. Company registration also creates a new organization and its owner membership in the same transaction. Explicit unsupported signup roles are rejected in SQL as well as in the app.
- Server-side authorization on all four role layouts and 25 portal pages. The server verifies the Supabase Auth identity and looks up its current role in Postgres. The existing Next.js sidebar routes, UI, and demo content remain available to the appropriate role.
- Two migrations for the 14 requested tables and a private `bug-evidence` bucket. Constraints enforce cycle participation for reports and role-specific memberships, devices, and assignments. RLS restricts authenticated reads by account, organization, cycle assignment, or report scope. Client writes to workspace and evidence data remain disabled in this part.
- `.env.example`, an operator-only first-Admin SQL template, and [Supabase setup](../supabase-setup.md) covering configuration, role bootstrap, and live verification.

## Verification

| Check | Result |
| --- | --- |
| ESLint with zero warnings, TypeScript, production build | Passed. The build also passed with placeholder Supabase configuration pointing to an unreachable loopback endpoint. |
| Application with Supabase unconfigured | All 25 portal routes returned a sign-in redirect without portal content. Edge rendered the public and auth states at 320, 768, and 1440 px. Axe reported no violations under the tested A/AA rules. |
| App-side auth integration with a local HTTP test double | Exercised four role destinations, wrong-role and unassigned denial, cookie flags, sign-out, rejection of a tampered role, Company signup payload, and explicit email confirmation. |
| SQL engine checks with local Auth and Storage schema stubs | Applied both migrations. Verified 14 RLS-enabled tables, provisioning, the first-Admin bootstrap guard, relationship constraints, cross-organization and assigned-leader isolation, denied privilege writes, and private evidence boundaries. |

No Supabase environment was configured in this workspace. The local checks used a test double and a Postgres engine with Supabase schema stubs. Live email delivery, Auth token behavior, migration application against a real Supabase project, PostgREST, and private Storage access remain unverified. The setup guide includes a checklist for a configured development instance.

## Scope and limitations

The existing portal datasets and device-management UI still use clearly labeled fictional fixtures. Account and organization provisioning are the only app data writes in this part. Project creation, cycle management and enrollment, bug submission, uploads, reviews, notifications, and device persistence remain deferred. Protected paths continue to use the approved Hybrid visual design.

