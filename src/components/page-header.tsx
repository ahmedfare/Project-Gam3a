import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, actions }: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 rounded-panel border border-primary/15 bg-accent p-4 sm:p-6">
      <div className="space-y-2">
        {eyebrow && <p className="text-sm font-medium text-accent-foreground">{eyebrow}</p>}
        <h1 className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">{description}</p>
      </div>
      {actions}
    </header>
  );
}

