import { LeaderReports } from "@/features/workflow/staff";

export const metadata = { title: "Review queue | ArabTesters" };

export default function Page({ searchParams }: { searchParams: Promise<{ saved?: string | string[] }> }) {
  return <LeaderReports searchParams={searchParams} />;
}

