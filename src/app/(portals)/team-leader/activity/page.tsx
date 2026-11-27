import { requirePortalRole } from "@/lib/auth/portal-access";
import { WorkspacePage } from "@/features/portals/workspace-page";

export const metadata = { title: "Tester activity | ArabTesters" };

export default async function Page() {
  await requirePortalRole("team-leader");
  return <WorkspacePage title="Tester activity" description="Tester activity tracking is planned." action={{ label: "View assigned cycles", href: "/team-leader/cycles" }} planned="This feature is scheduled for a later part of the MVP." />;
}

