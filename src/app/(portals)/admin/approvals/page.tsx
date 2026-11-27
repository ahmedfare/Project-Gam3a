import { AdminApprovals } from "@/features/workflow/staff";

export const metadata = { title: "Cycle approvals | ArabTesters" };

export default function Page({ searchParams }: { searchParams: Promise<{ approved?: string | string[] }> }) {
  return <AdminApprovals searchParams={searchParams} />;
}

