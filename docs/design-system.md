# ArabTesters design system

ArabTesters is a light-mode workspace for running and reviewing crowdtests. The blue test-matrix mark, slate typography, and white surfaces carry the same identity from the homepage into each portal.

## Color

| Token | Value | Usage |
| --- | --- | --- |
| Background | `#F7F9FC` | Page and workspace canvas |
| Card | `#FFFFFF` | Panels, sidebar, and topbar |
| Primary | `#2563EB` | Primary buttons, focus ring, and progress |
| Primary text | `#0F172A` | Headings and body |
| Secondary text | `#64748B` | Secondary labels on white |
| Muted foreground | `#475569` | Secondary copy on tinted surfaces |
| Border | `#E2E8F0` | Panel borders and row separators |
| Success | `#10B981` | Available, accepted, and active status accents |
| Warning | `#F59E0B` | Follow-ups, pending approvals, and attention accents |
| Error | `#EF4444` | Error and destructive accents |

Use darker success, warning, and error text (`#047857`, `#92400E`, and `#B91C1C`) on their tinted backgrounds. Labels are always present alongside status color. Use a stronger border (`#7B8AA0`) for input controls that need a distinct boundary.

## Typography and spacing

- Use self-hosted Inter, weights 400–700, with the system fallback. The font and license are stored under `src/app/fonts`. Use monospace sparingly for record IDs.
- Use 36–48 px for the public headline, 24–30 px for workspace titles, 18 px for sections, 14–16 px for body text, and 12 px for secondary metadata.
- Use an 8 px spacing rhythm for cards and layout, with 4 px half-steps for related labels. Use 16–32 px horizontal gutters, 16–24 px card padding, and 12 px card corners.
- Keep shadows subtle. The product preview may use one slightly deeper shadow to distinguish its nested surfaces. Use flat color fills.

## Components and page patterns

- Use one primary action in the hero or welcome header. Group sidebar links by responsibility and identify the current page by pathname. On narrow screens, expose the sidebar as a collapsible menu.
- Use the topbar for portal breadcrumbs, the authenticated profile name and avatar, and the notifications placeholder. Place account or payout concepts without an implemented destination under Planned.
- Use cards for projects, assignments, and cycle discovery. Put project, scope, requirements, status, and deadlines in the card itself. Put longer notes in the View details disclosure. Show rewards only when the record supplies them.
- Use labeled native progress bars with a visible numerator and denominator for assignment and testing coverage.
- Use semantic tables for reports, queues, users, organizations, and audit records. On compact screens, move context into the record cell so status and the record remain visible.
- Start the Tester overview with the browse action, a compact workload summary, and a follow-up that links directly to the relevant report. Keep the recent reports table below cycle discovery.
- Keep sample data in a labeled public preview and explicitly identify evidence, decision, and settings previews. Keep read-only review outcomes and settings visually distinct from actionable controls.

## Access and feedback

- Provide a skip link, visible keyboard focus, and accessible names for icon-only controls. On mobile, Escape closes the workspace menu and returns focus to its toggle.
- Keep touch-sized targets for primary actions, navigation, filters, and card disclosures. Use native controls for keyboard handling and let anchor destinations receive focus.
- Announce filter counts, offer a clear filter action when no results match, and return focus to the filter after clearing it. Preserve the reduced-motion-aware loading state and retryable route error.
- Use the approved controls, panel spacing, and focus token for modal forms. Label optional fields, associate validation errors with their controls, and return focus after dismissal. Confirm destructive changes in a separate dialog.
