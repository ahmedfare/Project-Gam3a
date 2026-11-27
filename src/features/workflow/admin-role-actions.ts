"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePortalRole } from "@/lib/auth/portal-access";

type State = { error?: string; message?: string };

export async function changeTeamLeaderRole(_: State, form: FormData): Promise<State> {
  const { client, id } = await requirePortalRole("admin");
  const input = z.object({ target: z.uuid(), intent: z.enum(["promote", "demote"]) }).safeParse({
    target: form.get("target"),
    intent: form.get("intent"),
  });
  if (!input.success) return { error: "The requested role change is invalid." };
  if (input.data.target === id) return { error: "You cannot change your own role." };

  const promoting = input.data.intent === "promote";
  const { error } = await client.rpc("admin_change_team_leader_role", {
    p_target: input.data.target,
    p_expected_role: promoting ? "tester" : "team_leader",
    p_new_role: promoting ? "team_leader" : "tester",
  });

  if (error?.code === "55000") {
    return { error: promoting
      ? "This Tester is enrolled in an approved cycle that has not ended. Close the cycle or wait until it ends before promoting."
      : "This Team Leader is assigned to an approved cycle that has not ended. Close the cycle or wait until it ends before demoting." };
  }
  if (error?.code === "22023") return { error: "This account is no longer eligible. Refresh the Users page and check its current role and status." };
  if (error?.code === "42501") return { error: "You do not have permission to change this role." };
  if (error) return { error: "The role change could not be completed. Verify the current role before retrying." };

  revalidatePath("/admin", "layout");
  return { message: promoting ? "Promoted to Team Leader." : "Demoted to Tester." };
}

