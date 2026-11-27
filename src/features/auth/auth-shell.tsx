import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { Card } from "@/components/ui/card";

export function AuthShell({ title, description, children }: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <main id="auth-main-content" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center gap-4 px-gutter py-8">
      <Brand />
      <Card className="space-y-4 p-4 sm:p-6">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
        </header>
        {children}
      </Card>
    </main>
  );
}

