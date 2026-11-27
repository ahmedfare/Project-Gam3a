import { Inbox } from "lucide-react";

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex items-start gap-3 p-4 sm:p-5">
      <Inbox aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div role="status" className="mx-auto max-w-6xl space-y-4 px-gutter py-8">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        <div className="h-7 w-48 max-w-full rounded-controls bg-muted" />
        <div className="divide-y divide-border rounded-panel border border-border bg-card">
          {[1, 2, 3].map((row) => (
            <div key={row} className="flex justify-between gap-4 p-4">
              <div className="h-4 w-40 rounded-controls bg-muted" />
              <div className="h-4 w-16 rounded-controls bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

