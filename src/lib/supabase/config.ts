import "server-only";

export function supabaseConfig() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  const evidenceBucket = process.env.SUPABASE_EVIDENCE_BUCKET?.trim() || "bug-evidence";
  if (!url || !key || evidenceBucket !== "bug-evidence") return null;

  try {
    const endpoint = new URL(url);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname);
    if ((endpoint.protocol !== "https:" && !(loopback && endpoint.protocol === "http:")) || endpoint.username || endpoint.password) return null;
    if (!key.startsWith("sb_publishable_")) {
      const parts = key.split(".");
      if (parts.length !== 3 || JSON.parse(Buffer.from(parts[1], "base64url").toString()).role !== "anon") {
        return null;
      }
    }
    return { url: endpoint.href, key, evidenceBucket };
  } catch {
    return null;
  }
}

