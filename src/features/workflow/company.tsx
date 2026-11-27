import Link from "next/link";
import { Card } from "@/components/ui/card";
import { requirePortalRole } from "@/lib/auth/portal-access";
import { WorkspacePage } from "@/features/portals/workspace-page";
import { deviceCategories } from "@/features/devices/device-data";
import { ActionForm } from "./action-form";
import { editCycle, requestCycle, saveProject } from "./actions";
import { rows, cycleFields, reportFields, type Project, type Cycle, type Report, type Database } from "./records";
import { CycleCard, Field, input, NoRecords, Reports } from "./sections";

function ProjectFields({ project }: { project?: Project }) {
  return (
    <>
      {project && <input type="hidden" name="id" value={project.id} />}
      <Field label="Project name" name="name" max={120} initial={project?.name} />
      <Field label="Description" name="description" max={4000} initial={project?.description} required={false} multiline />
    </>
  );
}

function ownedOrganizations(client: Database, userId: string) {
  return rows<{ organization_id: string }>(client.from("organization_members").select("organization_id").eq("user_id", userId).eq("member_role", "owner"));
}

export async function CompanyProjects() {
  const { client, id } = await requirePortalRole("company");
  const [projects, owners] = await Promise.all([
    rows<Project & { organization_id: string }>(client.from("projects").select("id,name,description,organization_id").order("created_at", { ascending: false })),
    ownedOrganizations(client, id),
  ]);
  const owned = new Set(owners.map(({ organization_id }) => organization_id));
  return (
    <WorkspacePage title="Projects" description="Create and maintain the projects your organization uses for testing." action={{ label: "Test cycles", href: "/company/cycles" }}>
      {owned.size === 1 ? <Card className="space-y-4 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Create a project</h2>
        <ActionForm action={saveProject} label="Create project" resetOnSuccess><ProjectFields /></ActionForm>
      </Card> : <NoRecords title="Project creation unavailable" description="Creating projects requires exactly one owned organization." />}
      {!projects.length && <NoRecords title="No projects yet" description="Create your first project to request a test cycle." />}
      {projects.map((project) => (
        <Card key={project.id} className="space-y-3 break-words p-4 sm:p-6">
          <h2 className="text-lg font-semibold">{project.name}</h2>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{project.description || "No project description."}</p>
          {owned.has(project.organization_id) && <details className="space-y-3">
            <summary className="min-h-11 cursor-pointer text-sm font-semibold text-accent-foreground">Edit project</summary>
            <ActionForm action={saveProject} label="Save project"><ProjectFields project={project} /></ActionForm>
          </details>}
        </Card>
      ))}
    </WorkspacePage>
  );
}

function CycleFields({ cycle, titleOnly = false }: { cycle?: Cycle; titleOnly?: boolean }) {
  return <>
    <Field label="Title" name="title" max={160} initial={cycle?.title} />
    {!titleOnly && <>
      <Field label="Description" name="brief" max={20000} initial={cycle?.brief} multiline />
      <Field label="Testing instructions" name="instructions" max={8000} initial={cycle?.testing_instructions} multiline />
      <Field label="Testing scope" name="scope" max={4000} initial={cycle?.testing_scope} multiline />
      <fieldset className="flex flex-wrap gap-4 text-sm">
        <legend className="mb-2 font-medium">Supported devices (leave blank for any category)</legend>
        {deviceCategories.map((device) => <label key={device} className="flex items-center gap-2">
          <input type="checkbox" name="devices" value={device} defaultChecked={cycle?.supported_devices.includes(device)} />{device}
        </label>)}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        {([{ label: "Start (UTC)", name: "start", value: cycle?.starts_at }, { label: "End (UTC)", name: "end", value: cycle?.ends_at }]).map(({ label, name, value }) =>
          <label key={name} className="block space-y-2 text-sm font-medium">
            <span>{label}</span><input type="datetime-local" name={name} required className={input}
              defaultValue={value ? new Date(value).toISOString().slice(0, 16) : undefined} />
          </label>
        )}
      </div>
    </>}
  </>;
}

function EditCycleForm({ cycle, mode }: { cycle: Cycle; mode: "active" | "pending" | "scheduled" }) {
  return <details className="space-y-3 border-t border-border pt-3">
    <summary className="min-h-11 cursor-pointer text-sm font-semibold text-accent-foreground">Edit cycle</summary>
    {mode === "active" && <p className="text-sm text-muted-foreground">Only the title can change during active testing.</p>}
    {mode === "scheduled" && <p className="text-sm text-muted-foreground">Changes to description, instructions, scope, devices, or dates require Admin approval and a new Team Leader assignment. Title changes keep the current approval.</p>}
    <ActionForm action={editCycle} label="Save cycle">
      <input type="hidden" name="cycle" value={cycle.id} />
      <input type="hidden" name="version" value={cycle.edit_version} />
      <CycleFields key={cycle.edit_version} cycle={cycle} titleOnly={mode === "active"} />
    </ActionForm>
  </details>;
}

export async function CompanyCycles() {
  const { client, id } = await requirePortalRole("company");
  const [allProjects, cycles, owners, modes] = await Promise.all([
    rows<Project & { organization_id: string }>(client.from("projects").select("id,name,organization_id").order("name")),
    rows<Cycle & { projects: { name: string } | null }>(client.from("test_cycles").select(cycleFields + ",projects(name)").order("created_at", { ascending: false })),
    ownedOrganizations(client, id),
    rows<{ id: string; mode: "pending" | "scheduled" | "active" | "readonly" }>(client.rpc("company_cycle_edit_modes")),
  ]);
  const owned = new Set(owners.map(({ organization_id }) => organization_id));
  const editModes = new Map(modes.map(({ id, mode }) => [id, mode]));
  const projects = allProjects.filter(({ organization_id }) => owned.has(organization_id));
  return (
    <WorkspacePage title="Test cycles" description="Request a cycle and follow its approval and schedule." action={{ label: "Manage projects", href: "/company/projects" }}>
      {projects.length ? (
        <Card className="space-y-4 p-4 sm:p-6">
          <h2 className="text-lg font-semibold">Request a test cycle</h2>
          <ActionForm action={requestCycle} label="Request approval" resetOnSuccess>
            <label className="block space-y-2 text-sm font-medium"><span>Project</span>
              <select name="project" aria-label="Project" className={input} required defaultValue=""><option value="">Choose a project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
            </label>
            <CycleFields />
          </ActionForm>
        </Card>
      ) : <NoRecords title="No owned projects available" description="Requesting a cycle requires a project owned by your organization." />}
      {!cycles.length && <NoRecords title="No cycles yet" description="Requests appear here after submission." />}
      {cycles.map((cycle) => {
        const mode = editModes.get(cycle.id);
        return <CycleCard key={cycle.id} cycle={cycle}>
          {cycle.projects && <p className="text-sm text-muted-foreground">Project · {cycle.projects.name}</p>}
          {mode === "readonly" && <p className="text-sm text-muted-foreground">This cycle is read-only.</p>}
          {mode && mode !== "readonly" && <EditCycleForm cycle={cycle} mode={mode} />}
        </CycleCard>;
      })}
    </WorkspacePage>
  );
}

export async function CompanyReports() {
  const { client } = await requirePortalRole("company");
  const reports = await rows<Report>(client.from("bug_reports").select(reportFields).order("created_at", { ascending: false }));
  return <WorkspacePage title="Bug reports" description="Read reports submitted to your organization’s test cycles." action={{ label: "View test cycles", href: "/company/cycles" }}><Reports data={reports} /></WorkspacePage>;
}

type CycleResult = {
  cycle_id: string; title: string; project_name: string; total: number; pending: number;
  accepted: number; rejected: number; changes_requested: number;
};

export async function CompanyResults({ searchParams }: { searchParams: Promise<{ cycle?: string | string[] }> }) {
  const { client } = await requirePortalRole("company");
  const [results, { cycle }] = await Promise.all([
    rows<CycleResult>(client.rpc("company_cycle_results")),
    searchParams,
  ]);
  const selected = results.find((result) => result.cycle_id === cycle);
  const reports = selected
    ? await rows<Report>(client.from("bug_reports").select(reportFields).eq("cycle_id", selected.cycle_id).order("created_at", { ascending: false }))
    : [];
  return <WorkspacePage title="Results & analytics" description="Track report outcomes for each of your organization’s test cycles." action={{ label: "View all reports", href: "/company/reports" }}>
    {!results.length ? <NoRecords title="No cycle results yet" description="Request a test cycle to start tracking report outcomes." /> : <Card>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Report totals by test cycle</caption>
          <thead className="border-b border-border bg-muted/60">
            <tr>{["Cycle", "Total", "Pending", "Accepted", "Rejected", "Changes requested"].map((label) => <th key={label} scope="col" className="whitespace-nowrap p-3">{label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {results.map((result) => <tr key={result.cycle_id} className="align-top">
              <th scope="row" className="min-w-40 p-3 font-medium">
                <Link href={"/company/results?cycle=" + result.cycle_id + "#cycle-reports"}
                  aria-current={selected?.cycle_id === result.cycle_id ? "true" : undefined}
                  className="break-words text-accent-foreground underline underline-offset-2">{result.title}</Link>
                <span className="block break-words text-xs font-normal text-muted-foreground">{result.project_name}</span>
              </th>
              {[result.total, result.pending, result.accepted, result.rejected, result.changes_requested].map((value, index) =>
                <td key={index} className="p-3 tabular-nums">{value}</td>
              )}
            </tr>)}
          </tbody>
        </table>
      </div>
    </Card>}
    {selected && <section id="cycle-reports" className="space-y-3">
      <h2 className="break-words text-lg font-semibold">Reports for {selected.title}</h2>
      <Reports data={reports} />
    </section>}
    {cycle && !selected && <NoRecords title="Cycle unavailable" description="Choose a cycle from your organization’s results." />}
  </WorkspacePage>;
}

export async function CompanySettings() {
  const { client } = await requirePortalRole("company");
  const organizations = await rows<{ id: string; name: string }>(client.from("organizations").select("id,name").order("name"));
  return <WorkspacePage title="Organization settings" description="View the organizations you belong to." action={{ label: "Edit my profile", href: "/auth/profile" }} planned="Organization membership editing is planned.">
    {organizations.length ? <Card className="p-4"><ul className="space-y-2">{organizations.map(({ id, name }) => <li className="break-words" key={id}>{name}</li>)}</ul></Card> :
      <NoRecords title="No organizations" description="Contact support if you expected an organization listed here." />}
    <Link href="/company/projects" className="text-sm font-semibold text-accent-foreground">Back to projects</Link>
  </WorkspacePage>;
}

