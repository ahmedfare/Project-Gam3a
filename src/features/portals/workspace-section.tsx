import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

export function WorkspaceSection({ id, title, description, actions, surface = "panel", children }: {
  id: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  surface?: "panel" | "plain";
  children: ReactNode;
}) {
  const heading = (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 id={id + "-title"} className="text-lg font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );

  return (
    <section id={id} aria-labelledby={id + "-title"} tabIndex={-1} className="scroll-mt-4">
      {surface === "panel" ? (
        <Card>
          <header className="border-b border-border p-4">{heading}</header>
          {children}
        </Card>
      ) : (
        <div className="space-y-4">
          {heading}
          {children}
        </div>
      )}
    </section>
  );
}

