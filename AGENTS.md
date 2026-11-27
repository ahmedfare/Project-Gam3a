<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project rules

- Keep work inside the approved phase. Request approval before starting the next phase.
- Keep routes and layouts in `src/app`. Add shared UI to `src/components`, shadcn/ui primitives to `src/components/ui`, domain modules to `src/features`, and cross-cutting helpers to `src/lib` as needed.
- Use strict TypeScript, the `@/` import alias, and Server Components by default. Add client boundaries when browser APIs or interactivity require them.
- Build accessible, responsive interfaces with Tailwind CSS and shared shadcn/ui primitives when introduced.
- In a later approved phase, enforce role and organization boundaries on the server and in Supabase row-level security policies. Keep credentials out of source control.
- Run `npm.cmd run lint`, `npm.cmd run typecheck`, and `npm.cmd run build` before handing off a phase. Record results in `docs/phase-reports`.
