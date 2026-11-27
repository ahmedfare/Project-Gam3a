# Navigation architecture and device management

Completed on 2026-11-23.

## Changes

- Created an explicit App Router page for each sidebar entry. The Tester, Company, Team Leader, and Admin layouts share one sidebar and one topbar implementation. The active item and breadcrumbs follow the pathname.
- Moved detailed fixtures into dedicated pages and reduced overviews to summaries and links. Planned features have real destinations with a status label and a link to related work.
- Preserved the Tester cycle filter, report details, Company release examples, Team Leader review details, and Admin sample records. The Tester follow-up opens the relevant report note on its new route.
- Built My Devices with responsive cards, accessible add and edit dialogs, confirmed removal, and an empty state. The list starts with two fictional devices. React state in the Tester layout keeps changes during Tester navigation and resets on reload.
- Added React Hook Form 7.92.0, Zod 4.6.7, and React Hook Form Resolvers 5.9.2. The form trims text, requires category, manufacturer, model, OS, and OS version, and requires a browser name if a browser version is entered. [React Hook Form resolver documentation](https://github.com/react-hook-form/resolvers#typescript)

## Changed files

- `src/app/(portals)/**/layout.tsx` and `src/app/(portals)/**/page.tsx` define the four layouts and 25 workspace pages.
- `src/features/portals/` contains the shared workspace layout, page wrapper, pathname-based navigation, overviews, and role previews. The old single-page dashboard was removed.
- `src/features/devices/` contains fixtures, temporary state, the device form, dialogs, cards, and Tester overview summary.
- `src/components/skip-link.tsx` and `src/app/layout.tsx` keep skip-link focus accessible without introducing a browser history entry.
- `package.json`, `package-lock.json`, `README.md`, `docs/architecture.md`, and `docs/design-system.md` were updated. The Hybrid visual tokens are unchanged.

## Verification

| Check | Result |
| --- | --- |
| `npm.cmd run lint -- --max-warnings=0` | Passed |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run build` | Passed. The landing page and all 25 requested workspace pages were prerendered. |
| Edge at 320, 768, and 1440 px | All 26 pages returned HTTP 200 on direct access and fit without horizontal overflow. |
| Route and keyboard interactions | Verified pathname highlighting, client-side navigation with the same sidebar and topbar instances, browser Back/Forward, refresh, skip-link focus, and mobile menu Escape. |
| Device CRUD at 320 and 1440 px | Verified validation and error focus, add, edit, cancel, confirmed removal, empty state, state across Tester routes, and reset on reload. |
| Existing demo interactions | Verified the Tester filter and exact report deep link and the Team Leader evidence and decision previews. |
| Automated accessibility | Axe reported no violations under the tested WCAG 2.0/2.1 A/AA rules on the 26 pages and validated device dialogs. |

## Limits

Device data is temporary and local to the mounted application. The remaining workspace pages use read-only fixtures or Planned labels. Authentication, Supabase, persistence, and payments remain outside the phase. Browser verification used Edge and automated accessibility checks.

