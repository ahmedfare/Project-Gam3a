import Link from "next/link";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkspacePage } from "@/features/portals/workspace-page";
import { requirePortalRole } from "@/lib/auth/portal-access";
import { AdminRoleControl } from "./admin-role-control";
import { NoRecords } from "./sections";

type UserRow = {
  id: string;
  display_name: string | null;
  email: string | null;
  role: "tester" | "team_leader" | "company" | "admin" | null;
  account_status: "active" | "pending_confirmation" | "suspended";
};

const roles = { tester: "Tester", team_leader: "Team Leader", company: "Company", admin: "Admin" };
const statuses = { active: "Active", pending_confirmation: "Setup incomplete", suspended: "Suspended" };
const pageSize = 50;
const pageNumber = z.string().regex(/^[1-9]\d{0,6}$/).transform(Number);

export async function AdminUsers({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const { client } = await requirePortalRole("admin");
  const parsed = pageNumber.safeParse((await searchParams).page);
  const page = parsed.success ? parsed.data : 1;
  const { data, error } = await client.rpc("admin_list_users", { p_offset: (page - 1) * pageSize, p_limit: pageSize + 1 });
  const users = ((data ?? []) as UserRow[]);

  return (
    <WorkspacePage title="Users" description="View accounts and manage Team Leader access. Role changes preserve sign-in details and work history."
      action={{ label: "View audit activity", href: "/admin/audit-logs" }}>
      {error ? <Card className="p-4"><p role="alert" className="text-sm text-destructive-foreground">The user directory could not load. Verify the role-management migration is applied, then reload this page.</p></Card>
        : <>
          {!users.length ? <NoRecords title="No users on this page" description="Return to the first page to view available accounts." />
            : <Card>
                <ul aria-label="Accounts" className="divide-y divide-border">
                  {users.slice(0, pageSize).map((user) => {
                    const name = user.display_name || "Member";
                    const status = user.account_status;
                    return (
                      <li key={user.id} className="grid items-center gap-4 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                        <div className="min-w-0 break-words">
                          <p className="font-semibold">{name}</p>
                          <p className="text-sm text-muted-foreground">{user.email ?? "No email address"}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium">{user.role ? roles[user.role] : "Unassigned"}</span>
                          <StatusBadge tone={status === "active" ? "success" : status === "suspended" ? "danger" : "attention"}>
                            {statuses[status]}
                          </StatusBadge>
                        </div>
                        <div><AdminRoleControl id={user.id} name={name} role={user.role} active={status === "active"} /></div>
                      </li>
                    );
                  })}
                </ul>
              </Card>}
          {(page > 1 || users.length > pageSize) && (
            <nav aria-label="User directory pages" className="flex flex-wrap items-center gap-2">
              {page > 1 && <Button asChild variant="outline"><Link href={"/admin/users?page=" + (page - 1)}>Previous</Link></Button>}
              <span className="px-2 text-sm text-muted-foreground">Page {page}</span>
              {users.length > pageSize && <Button asChild variant="outline"><Link href={"/admin/users?page=" + (page + 1)}>Next</Link></Button>}
            </nav>
          )}
        </>}
    </WorkspacePage>
  );
}

