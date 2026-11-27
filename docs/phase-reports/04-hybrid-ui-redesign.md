# Hybrid UI redesign

## Design audit

- The previous Tester overview presented assignments, available cycles, and bug reports in nearly identical rows. Required devices were tucked inside cycle disclosures, making it hard to judge eligibility at a glance.
- The overview exposed deadlines but did not surface assignment progress. The attention request linked to a general report list, adding a step before the tester could see the request.
- The shell had role-specific links, but its flat navigation and minimal topbar gave little orientation. Company, Team Leader, and Admin shared a list structure even when their main work differed.
- The public page had a useful report example. Its workflow section explained process, but it did not give companies and testers separate reasons to explore the product.



Completed on 2026-11-23.

The workflow decisions drew on public descriptions of device-based cycle eligibility, reproducible reports, and evidence review. The UI, copy, fixtures, and brand mark were produced for ArabTesters. [Test IO test process](https://academy.test.io/en/articles/2541890-test-process) · [Test IO bug report requirements](https://academy.test.io/en/articles/2541949-bug-report-requirements)

## Changes delivered

- Established the blue-and-slate light theme, self-hosted Inter, 12 px cards, shared status badges, and native labeled progress bars. No npm dependencies were added. [Inter](https://rsms.me/inter/)
- Rebuilt Tester around the Browse cycles action. Added three workload cards, assignment progress, a direct link to the voucher-evidence request, device-aware cycle cards, recent report tables, and the sample device summary.
- Preserved the cycle environment filter, result announcements, clear action, and focus return. Cycle and report notes use native keyboard-operable disclosures.
- Added grouped role navigation, breadcrumbs, a demo avatar, and a labeled notifications placeholder to the shared shell.
- Added Company release progress, projects, results, and read-only organization settings. Added Team Leader evidence and decision previews and Admin user, assignment, and audit views.
- Rebuilt the public page with a fictional release preview, a workflow explanation, separate company and tester value propositions, and links to all four portals.

Updated `src/app`, `src/components`, `src/features/portals`, [the design system](../design-system.md), and [architecture](../architecture.md).

## Verification

| Check | Result |
| --- | --- |
| `npm.cmd run lint -- --max-warnings=0` | Passed |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run build` | Passed. All five page routes were prerendered. |
| Edge at 320, 768, and 1440 px | All five routes returned HTTP 200. No horizontal overflow or browser console errors were observed. |
| Keyboard and focus | Verified skip links and focus outlines, role menu navigation, mobile Escape focus return, primary action targets, and notification disclosures. |
| Tester interactions | Verified assignment progress, direct attention-to-report navigation, cycle details, filter results, and focus return after clearing. |
| Team Leader interactions | Verified the evidence placeholder and decision preview on the expanded report at 320 px. |
| Automated accessibility | No violations in the tested axe WCAG 2.0 and 2.1 A/AA rules across the five routes and tested widths. |

## Remaining limitations

All previews use local fixtures. Notifications and evidence files are placeholders. Decisions and settings are read-only. Earnings and profile settings remain Planned, and the sample cycles contain no reward amounts. Authentication, Supabase, persistence, and payments are outside this phase. Browser verification used Edge and automated accessibility checks rather than an assistive-technology or cross-browser audit. Loading and error states were retained and intentional failures were outside the smoke test.

