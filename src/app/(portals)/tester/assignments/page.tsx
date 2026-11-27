import { TesterAssignments } from "@/features/workflow/tester";

export const metadata = { title: "My assignments | ArabTesters" };

export default function Page({ searchParams }: { searchParams: Promise<{ joined?: string | string[] }> }) {
  return <TesterAssignments searchParams={searchParams} />;
}

