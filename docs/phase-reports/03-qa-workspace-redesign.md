# QA workspace redesign

Completed on 2026-11-23.

## Delivered

- Replaced the gradient-led landing page with a compact introduction, a fictional bug report from the same sample cycle as the Tester dashboard, a workflow summary, and a public portal directory.
- Reworked the Tester overview around assigned cycles, reports awaiting evidence, open opportunities, and the sample device list. Record disclosures show build details or reviewer notes. The environment filter operates on local fixtures and offers a clear action when it returns no matches.
- Gave each role its own navigation and operational sections. Available destinations point to in-page content. Unbuilt destinations are visible as Planned labels. The portal directory is the entry point for switching roles.
- Applied the evergreen and neutral design tokens across all five routes, added a matching app icon, and updated empty, loading, and error states.

## Changed areas

- `src/app/page.tsx`, `src/app/globals.css`, `src/app/icon.png`, and `src/app/(portals)/error.tsx`
- Shared brand, header, feedback states, and status badge under `src/components`
- Role navigation, fixtures, shell, record list, workspace sections, and Tester cycle filter under `src/features/portals`
- [Design system](../design-system.md) and [architecture](../architecture.md)

## Verification

| Check | Result |
| --- | --- |
| `npm.cmd run lint -- --max-warnings=0` | Passed |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run build` | Passed, with all five page routes prerendered |
| Production route checks | `/`, `/tester`, `/company`, `/team-leader`, and `/admin` all returned HTTP 200 |
| Edge at 320, 768, and 1440 px | No horizontal overflow. Verified role menus, valid section targets, active locations, focus outlines, keyboard skip links, and mobile Escape behavior. |
| Tester interactions | Verified keyboard disclosures, filtering, empty results, clear-filter focus, and navigation back to the portal directory |
| Automated accessibility | axe found no violations under the WCAG 2.0 and 2.1 A/AA rule tags on the five pages at the tested widths |

The production smoke tests did not deliberately trigger a loading delay or rendering failure.

## Remaining limitations

The records are fictional, and all previews are read-only. Earnings, profile settings, account management, and other Planned items have no screens. Authentication, Supabase, and real payments remain outside this frontend phase. ESLint remains on the previously documented 9.39.5 configuration.

