"use client";

import { Button } from "@/components/ui/button";
import { goToDashboard } from "@/features/auth/actions";

export default function PortalError({ retry }: { retry: () => void }) {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-2xl space-y-4 px-gutter py-12">
      <div role="alert">
        <h1 className="text-2xl font-semibold tracking-tight">The workspace couldn’t load</h1>
        <p className="mt-2 text-sm text-muted-foreground">Try loading this page again. If the problem persists, contact your workspace operator.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={retry}>Try again</Button>
        <form action={goToDashboard}><Button type="submit" variant="outline">My dashboard</Button></form>
      </div>
    </main>
  );
}

