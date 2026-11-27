import "server-only";

import type { Device, DeviceFields } from "@/features/devices/device-data";
import type { requireIdentity } from "@/lib/auth/portal-access";

export type Database = Awaited<ReturnType<typeof requireIdentity>>["client"];
export type Project = { id: string; name: string; description: string };
export type Cycle = {
  id: string; edit_version: number; title: string; brief: string; testing_instructions: string; testing_scope: string;
  status: string; starts_at: string | null; ends_at: string | null; supported_devices: DeviceFields["category"][];
};
export type Report = {
  id: string; cycle_id: string; revision: number; title: string; description: string; status: string; severity: string; environment: string;
  bug_reviews: { id: string; decision: string; note: string; created_at: string }[];
  bug_evidence: { id: string; file_name: string; size_bytes: number | null }[];
  reproduction_steps: string; expected_result: string; actual_result: string; created_at: string;
};
export type RoleRecord = { user_id: string; role: string; profiles: { display_name: string } | null };

export async function rows<T>(query: PromiseLike<{ data: unknown; error: { code?: string } | null }>) {
  const { data, error } = await query;
  if (error) throw new Error("Workspace data could not be loaded.");
  return (data ?? []) as T[];
}

export async function count(query: PromiseLike<{ count: number | null; error: unknown }>) {
  const result = await query;
  if (result.error || result.count === null) throw new Error("Workspace totals could not be loaded.");
  return result.count;
}

type DeviceRow = {
  id: string; category: DeviceFields["category"]; manufacturer: string; model: string;
  operating_system: string; os_version: string; browser: string | null; browser_version: string | null; nickname: string | null;
};

export async function ownedDevices(client: Database, id: string): Promise<Device[]> {
  const data = await rows<DeviceRow>(client.from("tester_devices")
    .select("id,category,manufacturer,model,operating_system,os_version,browser,browser_version,nickname")
    .eq("tester_id", id).order("created_at"));
  return data.map((device) => ({
    id: device.id, category: device.category, manufacturer: device.manufacturer, model: device.model,
    operatingSystem: device.operating_system, osVersion: device.os_version, browser: device.browser ?? "",
    browserVersion: device.browser_version ?? "", nickname: device.nickname ?? "",
  }));
}

export const cycleFields = "id,edit_version,title,brief,testing_instructions,testing_scope,status,starts_at,ends_at,supported_devices";
export const reportFields = "id,cycle_id,revision,title,description,status,severity,environment,reproduction_steps,expected_result,actual_result,created_at,bug_reviews(id,decision,note,created_at),bug_evidence(id,file_name,size_bytes)";
export const roleFields = "user_id,role,profiles(display_name)";

