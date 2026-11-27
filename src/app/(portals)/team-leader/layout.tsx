import { requirePortalRole } from "@/lib/auth/portal-access";
import type { ReactNode } from "react";
import { WorkspaceLayout } from "@/features/portals/workspace-layout";

export default async function Layout({ children }: { children: ReactNode }) {
  const { name } = await requirePortalRole("team-leader");
  return <WorkspaceLayout accountName={name} role="team-leader">{children}</WorkspaceLayout>;
}

