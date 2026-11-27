import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { supabaseConfig } from "./config";

export function createPasswordRegistrationClient() {
  const config = supabaseConfig();
  if (!config) return null;

  // Password registration returns a session directly. Keep the SDK's redirect
  // and verifier flow out of this request, then persist the session via SSR.
  return createClient(config.url, config.key, {
    auth: {
      flowType: "implicit",
      detectSessionInUrl: false,
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function createSupabaseServerClient(writable = false) {
  // The Auth SDK checks wall-clock time, so keep server reads outside prerendering.
  if (!writable) await connection();
  const store = await cookies();
  const config = supabaseConfig();
  if (!config) return null;

  return createServerClient(config.url, config.key, {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (entries) => {
        // Proxy owns refresh writes for Server Component reads.
        if (writable) entries.forEach(({ name, value, options }) => store.set(name, value, options));
      },
    },
  });
}

