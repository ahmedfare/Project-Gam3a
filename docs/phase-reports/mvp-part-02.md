# ArabTesters MVP Part 2

Implemented on 2026-11-23.

## Delivered

- Rebranded the app, browser metadata, auth copy and documentation to ArabTesters. Preserved the approved Hybrid styling, local folder name and all 25 protected workspace routes.
- Replaced portal fixtures with authorized Supabase reads, real display names and empty states. The labeled public landing preview is the only source of fictional records. Added display-name editing for all roles and real Tester and Company dashboard counts.
- Company owners can create projects, view project details inline, edit projects and request pending test cycles. Admin approval assigns a Team Leader and writes an audit event in the same transaction.
- Testers can save, edit and remove owned devices, discover eligible cycles, join once, view assignments and submit reports. Reports include an owned-device environment snapshot. The reporter, Company organization and assigned Team Leader can see the report under RLS.
- Added [one incremental migration](../../supabase/migrations/20261123000300_mvp_workflow.sql). Existing migration files remain unchanged. The app uses the user session and existing publishable or legacy anon key.

## Verification

| Check | Result |
| --- | --- |
| ESLint with zero warnings, TypeScript, production build | Passed. |
| Local Postgres engine with Auth and Storage schema stubs | Applied all three migrations. Verified new account emptiness, profile and device persistence, cross-tenant denial, rejected invalid dates, transactional approval and rollback, assigned-leader scope, device and time eligibility, duplicate join protection, report visibility and private Storage write denial. |
| Browser workflow at 320 px and 1440 px | Passed against a simulated Supabase Auth/Data API backed by local Postgres. Exercised profile updates, device CRUD, project creation and editing, invalid cycle dates, approval, joining, report submission, scoped reads, refresh, and sign-out/sign-in. The mobile run also checked page overflow and wrong-role denial. |

The Part 2 migration was exercised locally. It was not run against the configured live Supabase project. The Part 1 live authentication confirmation was reported by the project owner. See the [operator and end-to-end checklist](../mvp-part-02-checklist.md) to apply Part 2 and verify the configured environment.

## Boundaries

Capacity and tester quotas are outside the existing schema. Eligibility uses the stored cycle window, approved status, an assigned Team Leader, and device category where configured. Reports preserve historical environment text after device edits or removal. Screenshot uploads, review decisions, earnings and results aggregation are deferred. Hosted email branding requires the Supabase Auth template update described in the checklist.

