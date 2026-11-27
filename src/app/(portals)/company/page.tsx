import { requirePortalRole } from "@/lib/auth/portal-access";
import type { Metadata } from "next";
import { RoleOverview } from "@/features/portals/role-overview";

export const metadata: Metadata = { title: "Company overview | ArabTesters" };

export default async function Page() {
  await requirePortalRole("company");
  return <RoleOverview role="company" />;
}

