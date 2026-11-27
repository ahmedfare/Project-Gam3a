import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import type { PortalKey } from "@/features/portals/content";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const roleRoutes = {
  tester: "/tester",
  company: "/company",
  team_leader: "/team-leader",
  admin: "/admin",
} satisfies Record<string, `/${PortalKey}`>;

type Role = keyof typeof roleRoutes;
type DashboardPath = (typeof roleRoutes)[Role];
type AuthClient = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;
type Identity =
  | { status: "signed-in"; role: Role; dashboardPath: DashboardPath; id: string; name: string; client: AuthClient }
  | { status: "setup" | "signed-out" | "unassigned" | "unavailable" };

function isRole(role: unknown): role is Role {
  return typeof role === "string" && Object.hasOwn(roleRoutes, role);
}

async function readRole(client: AuthClient, userId: string) {
  const { data, error } = await client.from("user_roles").select("role").eq("user_id", userId).maybeSingle();
  if (error) return { status: "unavailable" } as const;
  if (!isRole(data?.role)) return { status: "unassigned" } as const;
  return { status: "assigned", role: data.role } as const;
}

export async function redirectAfterAuthentication(client: AuthClient, userId: string): Promise<never> {
  const access = await readRole(client, userId);
  if (access.status !== "assigned") redirect("/auth/access-denied?reason=" + access.status);
  redirect(roleRoutes[access.role]);
}

export const readIdentity = cache(async (): Promise<Identity> => {
  const client = await createSupabaseServerClient();
  if (!client) return { status: "setup" };
  const { data: { user }, error } = await client.auth.getUser();

  if (error?.name === "AuthRetryableFetchError" || (error?.status ?? 0) >= 500 || error?.status === 429) {
    return { status: "unavailable" };
  }
  if (error || !user) return { status: "signed-out" };

  const access = await readRole(client, user.id);
  if (access.status !== "assigned") return access;
  const { data: profile, error: profileError } = await client.from("profiles")
    .select("display_name").eq("id", user.id).maybeSingle();
  if (profileError) return { status: "unavailable" };
  const names = [profile?.display_name, user.user_metadata?.display_name, user.user_metadata?.full_name, user.user_metadata?.name];
  const name = names.map((value: unknown) => typeof value === "string" ? value.trim().slice(0, 80) : "")
    .find((value) => value && value.toLowerCase() !== "new member") || "Member";
  return { status: "signed-in", role: access.role, dashboardPath: roleRoutes[access.role], id: user.id, name, client };
});

export async function requireIdentity() {
  const identity = await readIdentity();
  if (identity.status === "setup" || identity.status === "signed-out") redirect("/sign-in");
  if (identity.status !== "signed-in") redirect("/auth/access-denied?reason=" + identity.status);
  return identity;
}

export async function requirePortalRole(portal: PortalKey) {
  const identity = await requireIdentity();
  if (identity.dashboardPath !== "/" + portal) redirect(identity.dashboardPath);
  return identity;
}

export async function openDashboard(): Promise<never> {
  const { dashboardPath } = await requireIdentity();
  redirect(dashboardPath);
}

