import { requirePortalRole } from "@/lib/auth/portal-access";
import type { Metadata } from "next";
import { WorkspacePage } from "@/features/portals/workspace-page";

export const metadata: Metadata = { title: "Earnings | ArabTesters" };

export default async function Page() {
  await requirePortalRole("tester");
  return <WorkspacePage title="Earnings" description="This is where testers will see eligible rewards and payment history." action={{ label: "Browse cycles", href: "/tester/cycles" }} planned="Earnings and payouts are planned." />;
}

