import { requirePortalRole } from "@/lib/auth/portal-access";
import type { Metadata } from "next";
import { RoleOverview } from "@/features/portals/role-overview";

export const metadata: Metadata = { title: "Team Leader overview | ArabTesters" };

export default async function Page() {
  await requirePortalRole("team-leader");
  return <RoleOverview role="team-leader" />;
}

