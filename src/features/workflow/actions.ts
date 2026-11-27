"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireIdentity, requirePortalRole } from "@/lib/auth/portal-access";
import { deviceCategories } from "@/features/devices/device-data";
import { deviceSchema } from "@/features/devices/device-schema";

type Result = { message?: string; error?: string; reportId?: string };
type Failure = { code?: string };
const uuid = z.uuid();
const version = z.string().regex(/^(0|[1-9][0-9]{0,9})$/).transform(Number).pipe(z.number().int().max(2147483647));
const severity = z.enum(["low", "medium", "high", "critical"]);
const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max);
const dates = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  .transform((value) => value + ":00Z").pipe(z.iso.datetime());

function finish(error: Failure | null, path: string, message: string): Result {
  if (error?.code === "42501") return { error: "You do not have access, or this item is no longer eligible." };
  if (error?.code === "23505") return { error: "You have already joined this cycle." };
  if (error?.code === "23503") return { error: "The selected record or Team Leader is no longer available." };
  if (error?.code === "22023" || error?.code === "23514") return { error: "Check the values and the current cycle status, then try again." };
  if (error?.code === "55000") return { error: "This item has changed or can no longer be edited. Reload and check its current status." };
  if (error) return { error: "The change could not be saved. Try again or contact support." };
  revalidatePath(path, "layout");
  return { message };
}

export async function saveProfile(_: Result, form: FormData): Promise<Result> {
  const { client, id } = await requireIdentity();
  const name = text(80).safeParse(form.get("displayName"));
  if (!name.success) return { error: "Enter a display name of up to 80 characters." };
  const { data, error } = await client.from("profiles").update({ display_name: name.data }).eq("id", id).select("id").maybeSingle();
  return finish(error ?? (data ? null : { code: "42501" }), "/", "Display name updated.");
}

export async function saveProject(_: Result, form: FormData): Promise<Result> {
  const { client } = await requirePortalRole("company");
  const input = z.object({ id: uuid.nullable(), name: text(120), description: optionalText(4000) }).safeParse({
    id: form.get("id"), name: form.get("name"), description: form.get("description"),
  });
  if (!input.success) return { error: "Enter a project name and a description within the field limits." };
  const { id, name, description } = input.data;
  if (!id) {
    const { error } = await client.rpc("create_project", { p_name: name, p_description: description });
    return finish(error, "/company", "Project created.");
  }
  const { data, error } = await client.from("projects").update({ name, description }).eq("id", id).select("id").maybeSingle();
  return finish(error ?? (data ? null : { code: "42501" }), "/company", "Project updated.");
}

function cycleDetails(form: FormData) {
  const input = z.object({
    p_brief: text(20000), p_instructions: text(8000), p_scope: text(4000),
    p_devices: z.array(z.enum(deviceCategories)).max(4).refine((items) => new Set(items).size === items.length),
    p_start: dates, p_end: dates,
  }).safeParse({
    p_brief: form.get("brief"), p_instructions: form.get("instructions"), p_scope: form.get("scope"),
    p_devices: form.getAll("devices"), p_start: form.get("start"), p_end: form.get("end"),
  });
  if (!input.success || input.data.p_start >= input.data.p_end || Date.parse(input.data.p_end) <= Date.now()) return null;
  return input.data;
}

function cycleInputError(): Result {
  return { error: "Complete the cycle fields and choose valid UTC dates with a future end after the start." };
}

export async function requestCycle(_: Result, form: FormData): Promise<Result> {
  const { client } = await requirePortalRole("company");
  const project = uuid.safeParse(form.get("project"));
  const title = text(160).safeParse(form.get("title"));
  const details = cycleDetails(form);
  if (!project.success || !title.success || !details) return cycleInputError();
  const { error } = await client.rpc("request_test_cycle", { p_project: project.data, p_title: title.data, ...details });
  return finish(error, "/company", "Cycle submitted for approval.");
}

export async function editCycle(_: Result, form: FormData): Promise<Result> {
  const { client } = await requirePortalRole("company");
  const input = z.object({ p_cycle: uuid, p_version: version, p_title: text(160) }).safeParse({
    p_cycle: form.get("cycle"), p_version: form.get("version"), p_title: form.get("title"),
  });
  if (!input.success) return { error: "Check the title and reload if the cycle changed." };
  const details = form.has("brief") ? cycleDetails(form) : {};
  if (!details) return cycleInputError();
  const { data, error } = await client.rpc("edit_test_cycle", { ...input.data, ...details });
  const result = finish(error, "/company", data === true ? "Cycle updated and returned to Admin approval." : "Cycle updated.");
  if (!result.error) {
    revalidatePath("/admin/approvals");
    revalidatePath("/team-leader", "layout");
    revalidatePath("/tester", "layout");
  }
  return result;
}

export async function approveCycle(_: Result, form: FormData): Promise<Result> {
  const { client } = await requirePortalRole("admin");
  const input = z.object({ p_cycle: uuid, p_leader: uuid, p_version: version }).safeParse({
    p_cycle: form.get("cycle"), p_leader: form.get("leader"), p_version: form.get("version"),
  });
  if (!input.success) return { error: "Choose a Team Leader for this cycle." };
  const { error } = await client.rpc("approve_test_cycle", input.data);
  const state = finish(error, "/admin", "Cycle approved and Team Leader assigned.");
  if (state.error) return state;
  redirect("/admin/approvals?approved=" + input.data.p_cycle);
}

export async function joinCycle(_: Result, form: FormData): Promise<Result> {
  const { client } = await requirePortalRole("tester");
  const cycle = uuid.safeParse(form.get("cycle"));
  if (!cycle.success) return { error: "The cycle could not be identified." };
  const { error } = await client.rpc("join_test_cycle", { p_cycle: cycle.data });
  const state = finish(error, "/tester", "Cycle joined.");
  if (state.error) return state;
  redirect("/tester/assignments?joined=" + cycle.data);
}

const bugFields = z.object({
  p_title: text(200), p_description: text(4000), p_severity: severity, p_steps: text(12000),
  p_expected: text(4000), p_actual: text(4000),
});

function bugInput(form: FormData) {
  return {
    p_title: form.get("title"), p_description: form.get("description"), p_severity: form.get("severity"),
    p_steps: form.get("steps"), p_expected: form.get("expected"), p_actual: form.get("actual"),
  };
}

export async function reviewBug(_: Result, form: FormData): Promise<Result> {
  const { client } = await requirePortalRole("team-leader");
  const input = z.object({
    p_report: uuid, p_revision: version, p_decision: z.enum(["accepted", "rejected", "needs_info"]),
    p_note: optionalText(4000),
  }).safeParse({ p_report: form.get("report"), p_revision: form.get("revision"),
    p_decision: form.get("decision"), p_note: form.get("note") });
  if (!input.success || (input.data.p_decision !== "accepted" && !input.data.p_note)) {
    return { error: "Choose a decision and add feedback when rejecting or requesting changes." };
  }
  const { error } = await client.rpc("record_bug_review", input.data);
  const result = finish(error, "/team-leader", "Review decision saved.");
  if (result.error) return result;
  const page = input.data.p_decision === "needs_info" ? "/team-leader/reviews" : "/team-leader/reports";
  redirect(page + "?saved=" + input.data.p_report);
}

export async function reviseBug(_: Result, form: FormData): Promise<Result> {
  const { client } = await requirePortalRole("tester");
  const input = bugFields.extend({ p_report: uuid, p_revision: version }).safeParse({
    ...bugInput(form), p_report: form.get("report"), p_revision: form.get("revision"),
  });
  if (!input.success) return { error: "Complete every report field before resubmitting." };
  const { error } = await client.rpc("resubmit_bug_report", input.data);
  const result = finish(error, "/tester", "Report resubmitted for review.");
  if (result.error) return result;
  redirect("/tester/reports?resubmitted=" + input.data.p_report);
}

export async function submitBug(_: Result, form: FormData): Promise<Result> {
  const { client } = await requirePortalRole("tester");
  const input = bugFields.extend({ p_cycle: uuid, p_device: uuid }).safeParse({
    ...bugInput(form), p_cycle: form.get("cycle"), p_device: form.get("device"),
  });
  if (!input.success) return { error: "Complete each report field and select one of your devices." };
  const { data, error } = await client.rpc("submit_bug_report", input.data);
  const result = finish(error, "/tester", "Bug report submitted.");
  return !error && typeof data === "string" ? { ...result, reportId: data } : result;
}

export async function saveDevice(deviceId: string | null, fields: unknown): Promise<Result> {
  const { client, id } = await requirePortalRole("tester");
  const input = deviceSchema.safeParse(fields);
  if (!input.success || (deviceId !== null && !uuid.safeParse(deviceId).success)) return { error: "Check the device fields and try again." };
  const device = input.data;
  const values = {
    category: device.category, manufacturer: device.manufacturer, model: device.model,
    operating_system: device.operatingSystem, os_version: device.osVersion,
    browser: device.browser || null, browser_version: device.browserVersion || null, nickname: device.nickname || null,
  };
  if (!deviceId) {
    const { error } = await client.from("tester_devices").insert({ ...values, tester_id: id });
    return finish(error, "/tester", "Device added.");
  }
  const { data, error } = await client.from("tester_devices").update(values).eq("id", deviceId).eq("tester_id", id).select("id").maybeSingle();
  return finish(error ?? (data ? null : { code: "42501" }), "/tester", "Device updated.");
}

export async function deleteDevice(deviceId: string): Promise<Result> {
  const { client, id } = await requirePortalRole("tester");
  if (!uuid.safeParse(deviceId).success) return { error: "The device could not be identified." };
  const { data, error } = await client.from("tester_devices").delete().eq("id", deviceId).eq("tester_id", id).select("id").maybeSingle();
  return finish(error ?? (data ? null : { code: "42501" }), "/tester", "Device removed.");
}

