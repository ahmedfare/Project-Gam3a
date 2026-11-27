import { Building2, Check, ClipboardList, Layers3, MonitorSmartphone, UsersRound } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { LegacyWorkspaceBookmark } from "@/features/portals/legacy-workspace-bookmark";
import { checkoutAssignment, voucherReport } from "@/features/portals/public-preview-data";

const workflow = [
  { title: "Define what to test", description: "Set the scope, target devices, and deadline for a release.", icon: ClipboardList },
  { title: "Test across devices", description: "Testers run scenarios and capture clear steps and evidence.", icon: MonitorSmartphone },
  { title: "Review the findings", description: "Reviewers verify reports and request more detail when needed.", icon: Check },
];

const audiences = [
  {
    title: "For companies", headline: "Know what’s ready to ship.",
    description: "See which scenarios are covered, where findings are coming from, and what needs a closer look before release.",
    icon: Building2,
  },
  {
    title: "For testers", headline: "Find a cycle that fits.",
    description: "Check device requirements upfront, track your assignments, and see where your reports stand after submission.",
    icon: UsersRound,
  },
];

function ProductPreview() {
  const progress = checkoutAssignment.progress;
  return (
    <Card className="border-primary/15 shadow-preview">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-panel border-b border-border bg-card px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid size-7 place-items-center rounded-controls bg-accent text-primary"><Layers3 aria-hidden="true" className="size-4" /></span>
          Release workspace
        </p>
        <Badge>Fictional preview</Badge>
      </div>
      <div className="space-y-3 rounded-b-panel bg-background p-3 sm:p-4">
        <Card className="space-y-4 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-accent-foreground">{checkoutAssignment.project}</p>
              <h2 className="mt-1 text-lg leading-snug font-semibold tracking-tight">{checkoutAssignment.title}</h2>
            </div>
            <StatusBadge tone={checkoutAssignment.tone}>{checkoutAssignment.status}</StatusBadge>
          </div>
          {progress && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
                <span>Scenario coverage</span><span>{progress.completed} of {progress.total} checks</span>
              </div>
              <Progress label="Scenario coverage" value={progress.completed} max={progress.total} />
            </div>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">Android 15 · Build 4.18.0 · Due 24 Nov, 16:00 UTC</p>
        </Card>
        <Card className="flex flex-wrap items-start justify-between gap-2 p-4">
          <div className="max-w-xs">
            <p className="font-mono text-xs text-muted-foreground">{voucherReport.id}</p>
            <p className="mt-1 text-sm leading-snug font-semibold">{voucherReport.title}</p>
          </div>
          <StatusBadge tone={voucherReport.tone}>{voucherReport.status}</StatusBadge>
        </Card>
      </div>
    </Card>
  );
}

export default function Home() {
  return (
    <>
      <LegacyWorkspaceBookmark />
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-x-4 px-gutter py-2">
          <Brand />
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1 sm:gap-2">
            <Button asChild variant="ghost"><a href="#workflow">How it works</a></Button>
            <Button asChild variant="outline"><Link href="/sign-in">Sign in</Link></Button>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section className="border-b border-border bg-accent/60">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-gutter py-10 sm:py-14 lg:grid-cols-[1fr_0.95fr] lg:gap-12">
            <div>
              <p className="text-sm font-semibold text-accent-foreground">Crowdtesting for release teams</p>
              <h1 className="mt-3 max-w-[36rem] text-4xl leading-[1.08] font-bold tracking-[-0.045em] sm:text-5xl">
                Test on real devices. Ship with better evidence.
              </h1>
              <p className="mt-4 max-w-md leading-relaxed text-muted-foreground sm:text-lg">
                Coordinate test cycles, match work to the right devices, and give release teams bug reports they can reproduce.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Button asChild><Link href="/sign-up">Create an account</Link></Button>
                <Button asChild variant="outline"><Link href="/sign-in">Sign in</Link></Button>
              </div>
            </div>
            <ProductPreview />
          </div>
        </section>

        <section id="workflow" tabIndex={-1} className="mx-auto max-w-7xl scroll-mt-4 px-gutter py-10 sm:py-12" aria-labelledby="workflow-title">
          <h2 id="workflow-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">How crowdtesting works</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {workflow.map(({ title, description, icon: Icon }) => (
              <li key={title} className="flex gap-3 rounded-panel border border-border bg-card p-4 sm:p-5">
                <span className="grid size-9 shrink-0 place-items-center rounded-controls bg-accent text-primary"><Icon aria-hidden="true" className="size-4" /></span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-y border-border bg-card" aria-labelledby="audience-title">
          <div className="mx-auto max-w-7xl px-gutter py-10 sm:py-12">
            <h2 id="audience-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">One workflow for both sides of testing</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {audiences.map(({ title, headline, description, icon: Icon }) => (
                <Card key={title} className="bg-background p-4 sm:p-6">
                  <p className="flex items-center gap-2 text-sm font-semibold text-accent-foreground"><Icon aria-hidden="true" className="size-4" />{title}</p>
                  <h3 className="mt-3 text-xl font-semibold tracking-tight">{headline}</h3>
                  <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">{description}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card"><div className="mx-auto max-w-7xl px-gutter py-2"><Brand /></div></footer>
    </>
  );
}

