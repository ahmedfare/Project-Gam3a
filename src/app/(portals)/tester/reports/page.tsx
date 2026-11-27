import { TesterReports } from "@/features/workflow/tester";

export const metadata = { title: "My bug reports | ArabTesters" };

export default function Page({ searchParams }: { searchParams: Promise<{ resubmitted?: string | string[] }> }) {
  return <TesterReports searchParams={searchParams} />;
}

