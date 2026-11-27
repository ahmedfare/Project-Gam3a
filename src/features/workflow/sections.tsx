import type { ReactNode } from "react";
import { EmptyState } from "@/components/feedback";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { reviewBug, reviseBug } from "./actions";
import { ActionForm } from "./action-form";
import { EvidenceUpload } from "./evidence-upload";
import type { Cycle, Report } from "./records";

export function NoRecords({ title, description }: { title: string; description: string }) {
  return <Card><EmptyState title={title} description={description} /></Card>;
}

export function Field({ label, name, max, multiline = false, initial, required = true }: {
  label: string; name: string; max: number; multiline?: boolean; initial?: string; required?: boolean;
}) {
  const props = { name, maxLength: max, required, defaultValue: initial, className: input };
  return (
    <label className="block space-y-2 text-sm font-medium">
      <span>{label}</span>
      {multiline ? <textarea {...props} className={input + " py-2"} rows={3} /> : <input {...props} />}
    </label>
  );
}

export const input = "min-h-11 w-full rounded-controls border border-input bg-card px-3 text-sm";

const statusLabel: Record<string, string> = {
  pending_approval: "Pending approval", open: "Approved", closed: "Closed", cancelled: "Cancelled", draft: "Draft",
  submitted: "Submitted", in_review: "In review", needs_info: "Changes requested", accepted: "Accepted", rejected: "Rejected",
};

export function dateLabel(value: string | null) {
  if (!value) return "Unscheduled";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value)) + " UTC";
}

export function CycleCard({ cycle, children }: { cycle: Cycle; children?: ReactNode }) {
  const status = statusLabel[cycle.status] ?? cycle.status;
  return (
    <Card className="space-y-4 break-words p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{cycle.title}</h2>
        <StatusBadge tone={cycle.status === "pending_approval" ? "attention" : cycle.status === "open" ? "success" : "neutral"}>{status}</StatusBadge>
      </header>
      <p className="whitespace-pre-wrap text-sm text-muted-foreground">{cycle.brief}</p>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="font-medium">Starts</dt><dd>{dateLabel(cycle.starts_at)}</dd></div>
        <div><dt className="font-medium">Ends</dt><dd>{dateLabel(cycle.ends_at)}</dd></div>
        <div><dt className="font-medium">Supported devices</dt><dd>{cycle.supported_devices.join(", ") || "Any category"}</dd></div>
      </dl>
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer font-semibold text-accent-foreground">Scope and instructions</summary>
        <dl className="space-y-3">
          <div><dt className="font-medium">Testing scope</dt><dd className="whitespace-pre-wrap text-muted-foreground">{cycle.testing_scope || "No scope recorded."}</dd></div>
          <div><dt className="font-medium">Instructions</dt><dd className="whitespace-pre-wrap text-muted-foreground">{cycle.testing_instructions || "No instructions recorded."}</dd></div>
        </dl>
      </details>
      {children}
    </Card>
  );
}

export function BugFields({ report }: { report?: Report }) {
  return <>
    <Field label="Bug title" name="title" max={200} initial={report?.title} />
    <Field label="Description" name="description" max={4000} initial={report?.description} multiline />
    <label className="block space-y-2 text-sm font-medium">
      <span>Severity</span>
      <select name="severity" aria-label="Severity" className={input} required defaultValue={report?.severity ?? ""}>
        <option value="">Choose severity</option>
        {["low", "medium", "high", "critical"].map((severity) => <option key={severity}>{severity}</option>)}
      </select>
    </label>
    <Field label="Reproduction steps" name="steps" max={12000} initial={report?.reproduction_steps} multiline />
    <Field label="Expected result" name="expected" max={4000} initial={report?.expected_result} multiline />
    <Field label="Actual result" name="actual" max={4000} initial={report?.actual_result} multiline />
  </>;
}

function ReportActivity({ report, role, evidenceAvailable }: {
  report: Report;
  role?: "tester" | "team-leader";
  evidenceAvailable: boolean;
}) {
  const history = [...report.bug_reviews].sort((first, second) => second.created_at.localeCompare(first.created_at));
  const canUpload = role === "tester" && (report.status === "needs_info" || (report.status === "submitted" && evidenceAvailable));
  return <div className="space-y-4 pt-4">
    <section>
      <h3 className="font-semibold">Evidence</h3>
      {report.bug_evidence.length ? <ul className="mt-1 space-y-1">
        {report.bug_evidence.map((item) => <li key={item.id}>
          <a href={"/api/evidence/" + item.id} className="inline-block py-2 font-medium text-accent-foreground underline underline-offset-2">
            Download {item.file_name}
          </a>
          {item.size_bytes && <span className="ms-2 text-xs text-muted-foreground">{Math.ceil(item.size_bytes / 1024)} KiB</span>}
        </li>)}
      </ul> : <p className="text-muted-foreground">No evidence attached.</p>}
    </section>
    {canUpload && <EvidenceUpload report={report.id} />}
    <section>
      <h3 className="font-semibold">Review history</h3>
      {history.length ? <ol className="mt-2 space-y-3 border-s border-border ps-3">
        {history.map((entry) => <li key={entry.id}>
          <p className="font-medium">{statusLabel[entry.decision] ?? entry.decision}</p>
          <p className="text-xs text-muted-foreground">{dateLabel(entry.created_at)}</p>
          {entry.note && <p className="mt-1 whitespace-pre-wrap">{entry.note}</p>}
        </li>)}
      </ol> : <p className="text-muted-foreground">No review decisions yet.</p>}
    </section>
    {role === "team-leader" && ["submitted", "in_review"].includes(report.status) &&
      <ActionForm action={reviewBug} label="Save review decision">
        <input type="hidden" name="report" value={report.id} />
        <input type="hidden" name="revision" value={report.revision} />
        <label className="block space-y-2 text-sm font-medium"><span>Decision</span>
          <select name="decision" aria-label="Decision" className={input} required defaultValue="">
            <option value="">Choose decision</option><option value="accepted">Accept</option>
            <option value="rejected">Reject</option><option value="needs_info">Request changes</option>
          </select>
        </label>
        <Field label="Feedback (required to reject or request changes)" name="note" max={4000} required={false} multiline />
      </ActionForm>}
    {role === "tester" && report.status === "needs_info" &&
      <section className="space-y-3 border-t border-border pt-3">
        <h3 className="font-semibold">Revise your report</h3>
        <p className="text-muted-foreground">Address the reviewer’s feedback and upload any new evidence before resubmitting.</p>
        <ActionForm action={reviseBug} label="Resubmit report" key={report.revision}>
          <input type="hidden" name="report" value={report.id} />
          <input type="hidden" name="revision" value={report.revision} />
          <BugFields report={report} />
        </ActionForm>
      </section>}
  </div>;
}

export function Reports({ data, role, reportable }: {
  data: Report[];
  role?: "tester" | "team-leader";
  reportable?: Set<string>;
}) {
  if (!data.length) return <NoRecords title="No reports yet" description="Submitted reports will appear here when they are in your workspace scope." />;
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-left text-sm">
          <caption className="sr-only">Bug reports</caption>
          <thead className="border-b border-border bg-muted/60"><tr><th className="p-3">Report</th><th className="w-28 p-3 sm:w-40">Status</th></tr></thead>
          <tbody className="divide-y divide-border">
            {data.map((report) => (
              <tr key={report.id} className="align-top">
                <td className="break-words p-3">
                  <p className="font-medium">{report.title}</p>
                  <p className="text-xs text-muted-foreground">{report.severity} · {dateLabel(report.created_at)}</p>
                  <details className="mt-2">
                    <summary className="min-h-9 cursor-pointer font-medium text-accent-foreground">Report details</summary>
                    <dl className="space-y-2 whitespace-pre-wrap">
                      {Object.entries({ Description: report.description, Environment: report.environment, Steps: report.reproduction_steps, Expected: report.expected_result, Actual: report.actual_result }).map(([label, value]) => <div key={label}><dt className="font-medium">{label}</dt><dd>{value || "Not recorded"}</dd></div>)}
                    </dl>
                    <ReportActivity report={report} role={role} evidenceAvailable={reportable?.has(report.cycle_id) ?? false} />
                  </details>
                </td>
                <td className="p-3"><StatusBadge tone={report.status === "accepted" ? "success" : report.status === "rejected" ? "danger" : report.status === "needs_info" ? "attention" : "neutral"}>{statusLabel[report.status] ?? report.status}</StatusBadge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

