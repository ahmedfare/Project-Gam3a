"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";
import { openDashboard, redirectAfterAuthentication } from "@/lib/auth/portal-access";
import { createPasswordRegistrationClient, createSupabaseServerClient } from "@/lib/supabase/server";

type AuthState = { error?: string };

const credentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

const registration = credentials.extend({
  password: z.string().min(12).max(72).refine((password) => Buffer.byteLength(password) <= 72),
  displayName: z.string().trim().min(1).max(80),
  role: z.enum(["tester", "company"]),
  companyName: z.string().trim().max(120).optional(),
}).refine(({ role, companyName }) => role === "tester" || Boolean(companyName));

const checkCredentials = "Check the email and password you use for ArabTesters. If you still can’t sign in, contact your workspace administrator.";
const tryLater = "Sign-in is temporarily unavailable. Try again in a few minutes.";
const rateLimited = "Too many sign-in attempts. Wait a few minutes before trying again.";
const passwordFailureMessages = new Map<string, string>([
  ["invalid_credentials", checkCredentials],
  ["user_not_found", checkCredentials],
  ["user_banned", checkCredentials],
  ["user_sso_managed", checkCredentials],
  ["email_not_confirmed", checkCredentials],
  ["over_request_rate_limit", rateLimited],
  ["email_provider_disabled", "Email and password sign-in is unavailable. Contact your workspace administrator."],
  ["captcha_failed", "Sign-in verification could not be completed. Contact your workspace administrator for help."],
  ["unexpected_failure", tryLater],
  ["request_timeout", tryLater],
  ["hook_timeout", tryLater],
  ["hook_timeout_after_retry", tryLater],
]);

function passwordSignInFailure(error: AuthError): AuthState {
  const knownMessage = error.code ? passwordFailureMessages.get(error.code) : undefined;
  const status = error.status;
  const retryable = isAuthRetryableFetchError(error);
  // Record only recognized codes and numeric HTTP statuses. Auth errors can contain sensitive context.
  console.warn("Supabase password sign-in failed", {
    code: knownMessage ? error.code : retryable ? "retryable_fetch" : "unclassified",
    status: status && Number.isInteger(status) && status >= 100 && status <= 599 ? status : undefined,
  });

  if (knownMessage) return { error: knownMessage };
  if (status === 429) return { error: rateLimited };
  if (retryable || (status ?? 0) >= 500 || error.name === "AuthInvalidTokenResponseError") return { error: tryLater };
  return { error: "Sign-in could not be completed. Contact your workspace administrator if it happens again." };
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const input = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!input.success) return { error: "Enter a valid email and password." };
  const client = await createSupabaseServerClient(true);
  if (!client) return { error: "Authentication is unavailable until Supabase is configured." };
  const { data, error } = await client.auth.signInWithPassword(input.data);
  if (error) return passwordSignInFailure(error);
  revalidatePath("/", "layout");
  return redirectAfterAuthentication(client, data.user.id);
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const input = registration.safeParse({
    email: form.get("email"), password: form.get("password"), displayName: form.get("displayName"),
    role: form.get("role"), companyName: form.get("companyName") ?? undefined,
  });
  if (!input.success) return { error: "Enter your name, a valid email, a password of at least 12 characters and at most 72 bytes, and an eligible account type. Company accounts require a company name." };
  const registrationClient = createPasswordRegistrationClient();
  if (!registrationClient) return { error: "Authentication is unavailable until Supabase is configured." };
  const { email, password, displayName, role, companyName } = input.data;
  const { data, error } = await registrationClient.auth.signUp({
    email, password,
    options: { data: { signup_role: role, display_name: displayName, company_name: role === "company" ? companyName : undefined } },
  });
  if (error) return { error: "Registration could not be completed. Try again later or sign in if you already have an account." };
  if (!data.session) {
    console.warn("Supabase password registration returned no session");
    return { error: "Registration could not start a session. Contact your workspace administrator." };
  }
  const client = await createSupabaseServerClient(true);
  if (!client) return { error: "Your account was created. Sign in to continue." };
  const { access_token, refresh_token } = data.session;
  const { data: saved, error: sessionError } = await client.auth.setSession({ access_token, refresh_token });
  if (sessionError || !saved.session) return { error: "Your account was created. Sign in to continue." };
  revalidatePath("/", "layout");
  return redirectAfterAuthentication(client, saved.session.user.id);
}

export async function goToDashboard() {
  return openDashboard();
}

export async function signOut() {
  const client = await createSupabaseServerClient(true);
  const result = await client?.auth.signOut({ scope: "local" });
  if (result?.error) redirect("/auth/access-denied?reason=signout");
  revalidatePath("/", "layout");
  redirect("/sign-in");
}

