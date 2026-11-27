import { z } from "zod";
import { Card } from "@/components/ui/card";
import { WorkspacePage } from "@/features/portals/workspace-page";
import { requirePortalRole } from "@/lib/auth/portal-access";
import { ActionForm } from "./action-form";
import { approveCycle } from "./actions";
import { cycleFields, reportFields, roleFields, rows, type Cycle, type Report, type RoleRecord } from "./records";
import { CycleCard, dateLabel, input, NoRecords, Reports } from "./sections";

export async function AdminApprovals({ searchParams }: { searchParams: Promise<{ approved?: string | string[] }> }) {
  const { client } = await requirePortalRole("admin");
  const { approved } = await searchParams;
  const selected = z.uuid().safeParse(approved);
  const [cycles, leaders, confirmed] = await Promise.all([
    rows<Cycle & { projects: { name: string } | null }>(client.from("test_cycles").select(cycleFields + ",projects(name)").eq("status", "pending_approval").order("created_at")),
    rows<RoleRecord>(client.from("user_roles").select(roleFields).eq("role", "team_leader")),
    selected.success ? rows<Cycle>(client.from("test_cycles").select(cycleFields + ",cycle_assignments!inner(team_leader_id)").eq("id", selected.data).eq("status", "open").limit(1)) : [],
  ]);
  return <WorkspacePage title="Cycle approvals" description="Review a request, select a Team Leader, and approve it for the scheduled testing window." action={{ label: "Team Leaders", href: "/admin/team-leaders" }}>
    {confirmed[0] && <p role="status" className="break-words text-sm text-success-foreground">Approved {confirmed[0].title} and assigned a Team Leader.</p>}
    {!cycles.length && <NoRecords title="No pending approvals" description="New company requests will appear here." />}
    {cycles.map((cycle) => <CycleCard key={cycle.id} cycle={cycle}>
      {cycle.projects && <p className="text-sm text-muted-foreground">Project · {cycle.projects.name}</p>}
      {leaders.length ? <ActionForm action={approveCycle} label="Approve and assign">
        <input type="hidden" name="cycle" value={cycle.id} />
        <input type="hidden" name="version" value={cycle.edit_version} />
        <label className="block space-y-2 text-sm font-medium"><span>Team Leader</span>
          <select className={input} name="leader" aria-label="Team Leader" required defaultValue=""><option value="">Choose a Team Leader</option>
            {leaders.map(({ user_id, profiles }) => <option key={user_id} value={user_id}>{profiles?.display_name ?? "Team Leader"} · {user_id.slice(0, 8)}</option>)}
          </select>
        </label>
      </ActionForm> : <p className="text-sm text-muted-foreground">Provision a Team Leader account before approving this cycle.</p>}
    </CycleCard>)}
  </WorkspacePage>;
}

export async function LeaderCycles() {
  const { client, id } = await requirePortalRole("team-leader");
  const cycles = await rows<Cycle>(client.from("test_cycles").select(cycleFields + ",cycle_assignments!inner(team_leader_id)").eq("cycle_assignments.team_leader_id", id).order("ends_at"));
  return <WorkspacePage title="Assigned cycles" description="Cycles an Admin assigned to you." action={{ label: "View reports", href: "/team-leader/reviews" }}>
    {!cycles.length && <NoRecords title="No assigned cycles" description="Approved cycles appear here when an Admin assigns you." />}
    {cycles.map((cycle) => <CycleCard key={cycle.id} cycle={cycle} />)}
  </WorkspacePage>;
}

export async function LeaderReports({ reviewed = false, searchParams }: {
  reviewed?: boolean;
  searchParams: Promise<{ saved?: string | string[] }>;
}) {
  const { client } = await requirePortalRole("team-leader");
  const reports = await rows<Report>(client.from("bug_reports").select(reportFields)
    .in("status", reviewed ? ["accepted", "rejected"] : ["submitted", "in_review", "needs_info"]).order("created_at", { ascending: false }));
  const { saved } = await searchParams;
  const confirmed = reports.find((report) => report.id === saved && ["accepted", "rejected", "needs_info"].includes(report.status));
  return <WorkspacePage title={reviewed ? "Reviewed reports" : "Review queue"} description="Review reports and evidence for cycles assigned to you." action={{ label: "Assigned cycles", href: "/team-leader/cycles" }}>
    {confirmed && <p role="status" className="text-sm text-success-foreground">Review decision saved.</p>}
    <Reports data={reports} role="team-leader" />
  </WorkspacePage>;
}

export async function AdminDirectory({ page }: { page: "organizations" | "team-leaders" | "audit-logs" }) {
  const { client } = await requirePortalRole("admin");
  const title = { organizations: "Organizations", "team-leaders": "Team Leaders", "audit-logs": "Audit activity" }[page];
  let entries: { id: string; title: string; detail?: string }[];
  if (page === "organizations") {
    const organizations = await rows<{ id: string; name: string }>(client.from("organizations").select("id,name").order("name"));
    entries = organizations.map(({ id, name }) => ({ id, title: name }));
  } else if (page === "audit-logs") {
    const events = await rows<{ id: string; action: string; created_at: string; entity_id: string | null }>(client.from("audit_logs").select("id,action,created_at,entity_id").order("created_at", { ascending: false }).limit(100));
    entries = events.map(({ id, action, created_at, entity_id }) => ({ id, title: action.replaceAll("_", " "), detail: dateLabel(created_at) + (entity_id ? " · " + entity_id : "") }));
  } else {
    const users = await rows<RoleRecord>(client.from("user_roles").select(roleFields).eq("role", "team_leader"));
    entries = users.map(({ user_id, role, profiles }) => ({ id: user_id, title: profiles?.display_name ?? "Member", detail: role.replaceAll("_", " ") + " · " + user_id.slice(0, 8) }));
  }
  return <WorkspacePage title={title} description={page === "audit-logs" ? "Latest recorded administrative actions." : "Records available to Admin accounts."} action={{ label: "Cycle approvals", href: "/admin/approvals" }}>
    {entries.length ? <Card><ul className="divide-y divide-border">{entries.map((entry) => <li key={entry.id} className="break-words p-4"><p className="font-medium">{entry.title}</p>{entry.detail && <p className="text-sm text-muted-foreground">{entry.detail}</p>}</li>)}</ul></Card>
      : <NoRecords title="No records yet" description="Authorized records will appear here when available." />}
  </WorkspacePage>;
}

