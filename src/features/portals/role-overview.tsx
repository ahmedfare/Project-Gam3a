import { requirePortalRole } from "@/lib/auth/portal-access";
import { count } from "@/features/workflow/records";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { portalPath, portals, type PortalKey } from "./content";
import { WorkspacePage } from "./workspace-page";

export async function RoleOverview({ role }: { role: Exclude<PortalKey, "tester"> }) {
  const { client, name } = await requirePortalRole(role);
  const stats = role === "company" ? await Promise.all([
    count(client.from("projects").select("id", { count: "exact", head: true })),
    count(client.from("test_cycles").select("id", { count: "exact", head: true })),
  ]) : null;
  const portal = portals[role];
  const pages = portal.navigation.flatMap(({ items }) => items).filter(({ segment }) => segment);

  return (
    <WorkspacePage title={portal.name + " overview"} description={"Welcome, " + name + ". " + portal.description} action={{ label: portal.action.label, href: portalPath(portal, portal.action.segment) }}>
      {stats && <dl className="grid grid-cols-2 gap-4">
        <Card className="p-4"><dt className="text-sm text-muted-foreground">Projects</dt><dd className="mt-2 text-2xl font-semibold">{stats[0]}</dd></Card>
        <Card className="p-4"><dt className="text-sm text-muted-foreground">Test cycles</dt><dd className="mt-2 text-2xl font-semibold">{stats[1]}</dd></Card>
      </dl>}
      <section aria-labelledby="pages-heading" className="space-y-4">
        <h2 id="pages-heading" className="text-lg font-semibold tracking-tight">Your workspace</h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pages.map(({ label, segment, icon: Icon }) => (
            <li key={segment}>
              <Link href={portalPath(portal, segment)} className="block h-full rounded-panel">
                <Card className="flex h-full items-center gap-3 p-4 transition-colors hover:border-primary/40 hover:bg-accent">
                  <span className="grid size-9 shrink-0 place-items-center rounded-controls bg-accent text-primary"><Icon aria-hidden="true" className="size-4" /></span>
                  <span className="font-medium">{label}</span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </WorkspacePage>
  );
}

