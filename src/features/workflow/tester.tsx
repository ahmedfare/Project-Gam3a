import Link from "next/link";
import { requirePortalRole } from "@/lib/auth/portal-access";
import { CycleBrowser } from "@/features/portals/cycle-browser";
import { WorkspacePage } from "@/features/portals/workspace-page";
import { deviceName } from "@/features/devices/device-data";
import { ActionForm } from "./action-form";
import { joinCycle, submitBug } from "./actions";
import { rows, count, cycleFields, reportFields, ownedDevices, type Cycle, type Report } from "./records";
import { BugFields, CycleCard, input, NoRecords, Reports } from "./sections";

export async function TesterHome() {
  const { client, id, name } = await requirePortalRole("tester");
  const [assignments, reports, devices] = await Promise.all([
    count(client.from("cycle_participants").select("cycle_id", { count: "exact", head: true }).eq("tester_id", id)),
    count(client.from("bug_reports").select("id", { count: "exact", head: true }).eq("reporter_id", id)),
    count(client.from("tester_devices").select("id", { count: "exact", head: true }).eq("tester_id", id)),
  ]);
  return <WorkspacePage title={"Welcome, " + name} description="Track your assignments, reports and testing devices." action={{ label: "Browse cycles", href: "/tester/cycles" }}>
    <ul className="grid grid-cols-3 gap-2 sm:gap-4">
      {[{ title: "Joined cycles", total: assignments, href: "/tester/assignments" }, { title: "Submitted reports", total: reports, href: "/tester/reports" }, { title: "My devices", total: devices, href: "/tester/devices" }].map(({ title, total, href }) =>
        <li key={href}><Link href={href} className="block h-full rounded-panel border border-border bg-card p-3 hover:bg-accent sm:p-4"><span className="block text-xl font-semibold">{total}</span><span className="text-xs text-muted-foreground sm:text-sm">{title}</span></Link></li>)}
    </ul>
    {!devices && <NoRecords title="Add a testing device" description="Save a device in My Devices to qualify for device-specific cycles and describe your environment in reports." />}
    {!assignments && <NoRecords title="No assignments yet" description="Browse eligible cycles to find a test you can join." />}
  </WorkspacePage>;
}

export async function TesterCycles() {
  const { client } = await requirePortalRole("tester");
  const cycles = await rows<Cycle>(client.rpc("available_test_cycles").order("ends_at"));
  return <WorkspacePage title="Available cycles" description="Approved cycles currently open for your device categories." action={{ label: "Manage devices", href: "/tester/devices" }}>
    <CycleBrowser entries={cycles.map((cycle) => ({
      id: cycle.id,
      supported: cycle.supported_devices,
      card: <CycleCard cycle={cycle}><ActionForm action={joinCycle} label="Join cycle"><input type="hidden" name="cycle" value={cycle.id} /></ActionForm></CycleCard>,
    }))} />
  </WorkspacePage>;
}

export async function TesterAssignments({ searchParams }: { searchParams: Promise<{ joined?: string | string[] }> }) {
  const { client, id } = await requirePortalRole("tester");
  const [cycles, devices, available] = await Promise.all([
    rows<Cycle>(client.from("test_cycles").select(cycleFields + ",cycle_participants!inner(tester_id)").eq("cycle_participants.tester_id", id).order("ends_at")),
    ownedDevices(client, id),
    // Joined rows stay visible for history. The submit RPC independently enforces the active window.
    rows<{ cycle_id: string }>(client.rpc("reportable_test_cycles")),
  ]);
  const { joined } = await searchParams;
  const joinedCycle = cycles.find(({ id }) => id === joined);
  const reportable = new Set(available.map(({ cycle_id }) => cycle_id));
  return <WorkspacePage title="My assignments" description="Review the cycles you joined and submit findings while they are active." action={{ label: "Browse cycles", href: "/tester/cycles" }}>
    {joinedCycle && <p role="status" className="break-words text-sm text-success-foreground">Joined {joinedCycle.title}.</p>}
    {!cycles.length && <NoRecords title="No assignments yet" description="Join an available cycle to get started." />}
    {cycles.map((cycle) => {
      const supported = devices.filter(({ category }) => !cycle.supported_devices.length || cycle.supported_devices.includes(category));
      return <CycleCard key={cycle.id} cycle={cycle}>
        {reportable.has(cycle.id) && supported.length ? (
          <details className="space-y-4 border-t border-border pt-3">
            <summary className="min-h-11 cursor-pointer text-sm font-semibold text-accent-foreground">Submit a bug report</summary>
            <ActionForm action={submitBug} label="Submit report" resetOnSuccess attachEvidence>
              <input type="hidden" name="cycle" value={cycle.id} />
              <BugFields />
              <label className="block space-y-2 text-sm font-medium"><span>Device and environment</span><select name="device" aria-label="Device and environment" className={input} required defaultValue=""><option value="">Choose one of your devices</option>{supported.map((device) => <option key={device.id} value={device.id}>{deviceName(device)}</option>)}</select></label>
              <p className="text-sm text-muted-foreground">You can attach screenshots or short recordings after saving the report.</p>
            </ActionForm>
          </details>
        ) : <p className="text-sm text-muted-foreground">Reporting requires an active cycle and a supported device. <Link href="/tester/devices" className="font-semibold text-accent-foreground">Manage devices</Link></p>}
      </CycleCard>;
    })}
  </WorkspacePage>;
}

export async function TesterReports({ searchParams }: { searchParams: Promise<{ resubmitted?: string | string[] }> }) {
  const { client, id } = await requirePortalRole("tester");
  const [reports, available, { resubmitted }] = await Promise.all([
    rows<Report>(client.from("bug_reports").select(reportFields).eq("reporter_id", id).order("created_at", { ascending: false })),
    rows<{ cycle_id: string }>(client.rpc("reportable_test_cycles")),
    searchParams,
  ]);
  const confirmed = reports.find((report) => report.id === resubmitted && report.revision > 1 && report.status === "submitted");
  return <WorkspacePage title="My bug reports" description="Track decisions, reviewer feedback and evidence for your findings." action={{ label: "My assignments", href: "/tester/assignments" }}>
    {confirmed && <p role="status" className="text-sm text-success-foreground">Report resubmitted for review.</p>}
    <Reports data={reports} role="tester" reportable={new Set(available.map(({ cycle_id }) => cycle_id))} />
  </WorkspacePage>;
}

