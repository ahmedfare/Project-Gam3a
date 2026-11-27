import { Profile } from "@/features/workflow/profile";
import { requirePortalRole } from "@/lib/auth/portal-access";

export const metadata = { title: "Profile & settings | ArabTesters" };

export default async function Page() {
  await requirePortalRole("tester");
  return <Profile />;
}

