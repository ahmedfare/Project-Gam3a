# ArabTesters MVP Phase 3

## Completed workflow

- Company owners can edit pending cycles and rename approved cycles. Before the start, changes to the description, instructions, scope, device categories, or dates return an approved cycle to the Admin queue. The audit event records the previous Team Leader assignment. Admins review the latest saved version and assign a Team Leader again. During active testing, only the title can change. Ended, closed, and cancelled cycles are read-only.
- Testers still discover eligible, approved cycles after their scheduled start, join once, and submit findings against an owned supported device. They can attach private evidence immediately after creating a report and when the report is open to evidence or awaiting changes. Uploads show progress and failures.
- Assigned Team Leaders can accept, reject, or request changes. Rejecting or requesting changes requires feedback. Testers can read feedback and resubmit a corrected report even after the testing window ends. Final decisions, prior feedback and evidence remain visible to authorized users.
- Company results show exact counts by cycle for total, pending, accepted, rejected, and changes requested. Pending includes both Submitted and In review. Selecting a cycle drills down to its reports and decisions.
- Authenticated breadcrumbs start at the current role. Direct cross-role URLs redirect signed-in users to their own dashboard. Role layouts, server actions, and the evidence route check authenticated identity. Canonical roles come from `user_roles`. Portal names use the stored profile first, then available Auth display metadata, then “Member.” Admin user management retains its existing permissions.

## Implementation

| Area | Files and behavior |
| --- | --- |
| Workflow transactions | [Migration 00500](../../supabase/migrations/20261123000500_mvp_phase_3_workflow.sql) adds report revisions, versioned cycle edits and approval, review/resubmission RPCs, scoped results and audit events. |
| Private evidence | [Migration 00600](../../supabase/migrations/20261123000600_mvp_phase_3_evidence.sql) adds metadata, bounded upload reservations and Storage policies. The evidence API validates authenticated upload and download requests. |
| Portals | The existing workflow pages and actions in `src/features/workflow` share report fields, review history, evidence controls and cycle fields. Role enforcement remains in `src/lib/auth/portal-access.ts`. The Hybrid design and role navigation patterns are unchanged. |
| Regression tests | [Phase 3 SQL](../../supabase/tests/mvp-phase-3.sql) exercises the workflow under Tester, Company, Team Leader, Admin and anonymous permissions. Fixtures are rolled back. |

## Evidence and versioning limits

- Files are optional. The report is saved first, then the Tester can upload up to five files of 4 MiB each. A finalized review closes the initial upload window. Evidence can be added while addressing requested changes, including after the cycle end. Files are served as authenticated attachments.
- The private bucket accepts PNG, JPEG, WebP, MP4 and WebM. The application route checks the supplied type against the payload signature. Storage enforces the bucket limits and an authorized, unexpired report reservation.
- Review history stores decisions and feedback. Earlier report text is replaced by the Tester’s revision. Report device/environment snapshots and attached evidence are preserved.
- Payments, tester levels, disputes and notification delivery remain outside this phase.

## Verification

- `npm.cmd run lint -- --max-warnings=0`, `npm.cmd run typecheck` and `npm.cmd run build` passed.
- Applied all six migrations to disposable local PostgreSQL using PGlite with Auth and Storage schema fixtures. Phase 3 SQL and the previous migration, role-management and discovery checks passed. The new tests exercise tenant isolation, upload reservations, file metadata limits, evidence visibility and write boundaries, invalid review/resubmission transitions, preserved history, audit entries, active and expired cycle restrictions, stale approval, and renewed approval.
- Microsoft Edge with Playwright passed against the production Next.js build and a local Supabase HTTP test double backed by PGlite. The scenarios covered Company request and Admin approval, Tester discovery and enrollment, PNG upload/download and invalid file handling, assigned Leader feedback and acceptance, Tester resubmission and refresh, scoped Company results, an active cycle rename, direct cross-role redirects, and keyboard operation at 320 px.
- Live migration deployment and verification of Supabase Auth, the Data API and the Storage service remain pending.

## Deployment

Follow [Upgrade an existing project to Phase 3](../supabase-setup.md#upgrade-an-existing-project-to-phase-3). On the target project, run the complete `20261123000500_mvp_phase_3_workflow.sql` file, then `20261123000600_mvp_phase_3_evidence.sql`. Verify the private bucket settings, then restart or redeploy the app using the matching code revision. Existing migrations are kept intact.

## Manual verification

Use dedicated accounts in a development Supabase project. The [SQL regression](../../supabase/tests/mvp-phase-3.sql) runs in a transaction against a disposable local database after the migrations. It exercises Storage RLS by simulating object writes in the fixture schema. Use the following browser checks to verify actual Storage uploads and downloads.

1. Sign in as Company. Create a project and request a cycle with an end time in the future and a start time that will be reached during testing. Edit the pending scope. Confirm an unrelated Company cannot see or edit the cycle.
2. As Admin, open `/admin/approvals`, review the current version, and approve with a Team Leader. For a separate scheduled cycle, change the start time as Company and confirm it requires fresh approval and assignment.
3. As a Tester with a matching device, open `/tester/cycles` after the start. Join the cycle and confirm it moves to `/tester/assignments`. A second join should be rejected.
4. Submit a report and upload a small PNG through the new upload panel. Refresh and sign out and back in. In `/tester/reports`, check that the evidence downloads and remains private. Try an unsupported or oversized file. A signed-out browser and an unrelated Tester, Company or Team Leader should fail to download the authorized evidence URL.
5. As the assigned Team Leader, open the report in `/team-leader/reviews`. Try Request changes with blank feedback, then add feedback and save. Confirm it is visible to the Tester. Have the Tester revise and resubmit, then accept from the Team Leader account. On a second report, test Reject with feedback.
6. Open `/company/results` as the owning Company. Compare the status counts with the selected cycle’s reports, and confirm the previous decision and feedback are visible. Verify the active cycle can only be renamed and an ended cycle is read-only.
7. While signed in to each role, enter another role’s URL directly. Confirm the browser returns to the correct role dashboard and the topbar shows the account’s profile name. Verify the Admin can still manage users. Check `/admin/audit-logs` for review, resubmission, and cycle-edit events.
