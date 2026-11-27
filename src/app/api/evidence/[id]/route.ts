import { z } from "zod";
import { readIdentity } from "@/lib/auth/portal-access";
import { supabaseConfig } from "@/lib/supabase/config";

const maxBytes = 4 * 1024 * 1024;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
type Params = { params: Promise<{ id: string }> };

const fail = (error: string, status: number) => Response.json({ error }, { status, headers });

function mediaType(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "image/png";
  if (bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) return "image/jpeg";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (bytes.toString("ascii", 4, 8) === "ftyp") return "video/mp4";
  if (bytes.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex")) && bytes.subarray(0, 128).includes("webm")) return "video/webm";
  return null;
}

async function readUpload(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      parts.push(value);
    }
    return Buffer.concat(parts, size);
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request, { params }: Params) {
  const identity = await readIdentity();
  if (identity.status === "setup" || identity.status === "unavailable") return fail("Evidence storage is unavailable.", 503);
  if (identity.status !== "signed-in") return fail("Sign in to upload evidence.", 401);
  if (identity.role !== "tester") return fail("Only the reporting Tester can upload evidence.", 403);
  // A non-safelisted header prevents cross-origin form submission; this route does not enable CORS.
  const rawName = request.headers.get("X-ArabTesters-Filename");
  if (!rawName) return fail("Choose an evidence file.", 400);
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return fail("Report not found.", 404);
  let name: string;
  try {
    name = decodeURIComponent(rawName).trim();
  } catch {
    return fail("Invalid file name.", 400);
  }
  if (!name || name.length > 160 || /[\x00-\x1f\x7f]/u.test(name)) return fail("Invalid file name.", 400);
  if (Number(request.headers.get("Content-Length")) > maxBytes) return fail("Evidence files must be at most 4 MiB.", 413);
  let bytes: Buffer | null;
  try {
    bytes = await readUpload(request);
  } catch {
    return fail("The file could not be read.", 400);
  }
  if (!bytes) return fail("Evidence files must be at most 4 MiB.", 413);
  const type = mediaType(bytes);
  if (!type || request.headers.get("Content-Type") !== type) return fail("Use a matching PNG, JPEG, WebP, MP4 or WebM file.", 415);

  const config = supabaseConfig();
  if (!config) return fail("Evidence storage is unavailable.", 503);
  const { client } = identity;
  const reserved = await client.rpc("reserve_bug_evidence", {
    p_report: id.data, p_name: name, p_type: type, p_size: bytes.length,
  });
  if (reserved.error?.code === "42501") return fail("This report cannot accept evidence from your account.", 403);
  if (reserved.error?.code === "55000") return fail("This report already has five files or pending uploads.", 409);
  if (reserved.error || typeof reserved.data !== "string") return fail("Could not reserve an evidence upload.", 503);
  const uploaded = await client.storage.from(config.evidenceBucket).upload(reserved.data, bytes, {
    contentType: type, upsert: false, cacheControl: "0",
  });
  if (uploaded.error) {
    await client.rpc("discard_evidence_reservation", { p_path: reserved.data });
    return fail("The file could not be stored. Check that the report is still editable and try again.", 502);
  }
  return Response.json({ uploaded: true }, { status: 201, headers });
}

export async function GET(_: Request, { params }: Params) {
  const identity = await readIdentity();
  if (identity.status === "setup" || identity.status === "unavailable") return fail("Evidence storage is unavailable.", 503);
  if (identity.status !== "signed-in") return fail("Sign in to view evidence.", 401);
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return fail("Evidence not found.", 404);
  const config = supabaseConfig();
  if (!config) return fail("Evidence storage is unavailable.", 503);
  const { client } = identity;
  const { data: evidence, error } = await client.from("bug_evidence")
    .select("object_path,file_name").eq("id", id.data).maybeSingle();
  if (error) return fail("Evidence could not be loaded.", 503);
  if (!evidence) return fail("Evidence not found.", 404);
  const download = await client.storage.from(config.evidenceBucket).download(evidence.object_path);
  if (download.error || !download.data) return fail("Evidence could not be downloaded.", 404);
  const safeName = evidence.file_name.replace(/[^a-zA-Z0-9._ -]/g, "_");
  return new Response(download.data.stream(), {
    headers: { ...headers, "Content-Type": "application/octet-stream", "Content-Disposition": 'attachment; filename="' + safeName + '"' },
  });
}

