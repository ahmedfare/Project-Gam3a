# ArabTesters

A crowdtesting platform built on Next.js App Router, TypeScript, Tailwind CSS, and shadcn/ui.

From the project folder in PowerShell, install dependencies if needed and start the development server.

```powershell
npm.cmd ci
npm.cmd run dev -- --hostname localhost --port 3126
```

Follow [Supabase setup](docs/supabase-setup.md) to enable sign-in and protected portal access. Keep PowerShell running and open a route in your browser.

For VS Code Public Port Forwarding, follow the [dev tunnel setup](docs/phase-reports/vscode-dev-tunnel-server-actions.md#configure-vs-code-port-forwarding).

| Preview | URL |
| --- | --- |
| Landing | [localhost:3126](http://localhost:3126) |
| Sign in | [localhost:3126/sign-in](http://localhost:3126/sign-in) |
| Tester | [localhost:3126/tester](http://localhost:3126/tester) |
| My Devices | [localhost:3126/tester/devices](http://localhost:3126/tester/devices) |
| Company | [localhost:3126/company](http://localhost:3126/company) |
| Team Leader | [localhost:3126/team-leader](http://localhost:3126/team-leader) |
| Admin | [localhost:3126/admin](http://localhost:3126/admin) |

Workspaces display data authorized for the signed-in account. The labeled landing-page preview uses fictional records. See the [Phase 3 report](docs/phase-reports/mvp-phase-3.md) for the new migrations and workflow verification.

## Checks

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

See [architecture and route map](docs/architecture.md) and [phase reports](docs/phase-reports/README.md).

