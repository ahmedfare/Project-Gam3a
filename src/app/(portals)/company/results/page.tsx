import { CompanyResults } from "@/features/workflow/company";

export const metadata = { title: "Results & analytics | ArabTesters" };

export default function Page({ searchParams }: { searchParams: Promise<{ cycle?: string | string[] }> }) {
  return <CompanyResults searchParams={searchParams} />;
}
