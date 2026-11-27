import type { ReactNode } from "react";
import type { PortalKey } from "./content";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

export function WorkspaceLayout({ role, accountName, children }: { role: PortalKey; accountName: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <Sidebar role={role} />
      <div className="min-w-0">
        <Topbar role={role} accountName={accountName} />
        <main id={role + "-main-content"} tabIndex={-1} className="mx-auto max-w-[86rem] space-y-6 px-gutter pt-4 pb-10 sm:pt-6">
          {children}
        </main>
      </div>
    </div>
  );
}

