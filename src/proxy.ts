import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const appConfig = supabaseConfig();
  let missingSession = !appConfig;

  if (appConfig) {
    const client = createServerClient(appConfig.url, appConfig.key, {
      cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (entries, headers) => {
          const previous = response;
          entries.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          previous.headers.forEach((value, name) => {
            if (!name.startsWith("x-middleware-") && name !== "set-cookie") response.headers.set(name, value);
          });
          previous.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
          entries.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
        },
      },
    });
    const { data, error } = await client.auth.getClaims();
    missingSession = !data?.claims && (!error || error.name === "AuthSessionMissingError");
  }

  const isWorkspace = /^\/(tester|company|team-leader|admin)(\/|$)/.test(request.nextUrl.pathname)
    || ["/auth/workspace", "/workspaces"].includes(request.nextUrl.pathname);
  if (isWorkspace && missingSession) {
    const destination = NextResponse.redirect(new URL("/sign-in", request.url));
    response.cookies.getAll().forEach((cookie) => destination.cookies.set(cookie));
    response = destination;
  }

  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export const config = {
  matcher: ["/tester/:path*", "/company/:path*", "/team-leader/:path*", "/admin/:path*", "/sign-in", "/sign-up", "/auth/:path*", "/workspaces", "/api/evidence/:path*"],
};

