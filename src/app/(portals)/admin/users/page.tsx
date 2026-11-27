import { AdminUsers } from "@/features/workflow/admin-users";

export const metadata = { title: "Users | ArabTesters" };

export default function Page({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  return <AdminUsers searchParams={searchParams} />;
}

