import { LeaderReports } from "@/features/workflow/staff";

export const metadata = { title: "Reviewed reports | ArabTesters" };

export default function Page({ searchParams }: { searchParams: Promise<{ saved?: string | string[] }> }) {
  return <LeaderReports reviewed searchParams={searchParams} />;
}

