import { openDashboard } from "@/lib/auth/portal-access";

export async function GET() {
  return openDashboard();
}
