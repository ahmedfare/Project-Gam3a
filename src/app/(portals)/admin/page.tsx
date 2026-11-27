import { requirePortalRole } from "@/lib/auth/portal-access";
import type { Metadata } from "next";
import { RoleOverview } from "@/features/portals/role-overview";

export const metadata: Metadata = { title: "Admin overview | ArabTesters" };

export default async function Page() {
  await requirePortalRole("admin");
  return <RoleOverview role="admin" />;
}

