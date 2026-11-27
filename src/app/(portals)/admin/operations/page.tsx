import { requirePortalRole } from "@/lib/auth/portal-access";
import { WorkspacePage } from "@/features/portals/workspace-page";

export const metadata = { title: "Platform operations | ArabTesters" };

export default async function Page() {
  await requirePortalRole("admin");
  return <WorkspacePage title="Platform operations" description="Incident and operations tooling is planned." action={{ label: "View audit activity", href: "/admin/audit-logs" }} planned="This feature is scheduled for a later part of the MVP." />;
}

