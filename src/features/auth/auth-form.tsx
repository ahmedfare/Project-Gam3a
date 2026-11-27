"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { signIn, signUp } from "./actions";

const control = "min-h-11 w-full rounded-controls border border-input bg-card px-3 text-sm";

export function AuthForm({ mode, configured }: { mode: "sign-in" | "sign-up"; configured: boolean }) {
  const registering = mode === "sign-up";
  const [role, setRole] = useState("tester");
  const [state, action, pending] = useActionState(registering ? signUp : signIn, {});
  const actionLabel = registering ? "Create account" : "Sign in";

  return (
    <>
      {!configured && (
        <p role="status" className="rounded-controls bg-warning/10 p-3 text-sm text-warning-foreground">
          Authentication is unavailable. Configure Supabase and restart the app to continue.
        </p>
      )}
      <form action={action} className="space-y-4">
        {registering && (
          <label className="block space-y-2 text-sm font-medium">
            <span>Display name</span>
            <input className={control} required maxLength={80} name="displayName" autoComplete="name" />
          </label>
        )}
        <label className="block space-y-2 text-sm font-medium">
          <span>Email</span>
          <input className={control} required maxLength={254} name="email" type="email" autoComplete="email" />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          <span>Password{registering ? " (at least 12 characters)" : ""}</span>
          <input className={control} required minLength={registering ? 12 : 1} maxLength={registering ? 72 : 128} name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} />
        </label>
        {registering && (
          <>
            <label className="block space-y-2 text-sm font-medium">
              <span>Account type</span>
              <select name="role" className={control} value={role} onChange={(event) => setRole(event.target.value)}>
                <option value="tester">Tester</option>
                <option value="company">Company</option>
              </select>
            </label>
            {role === "company" && (
              <label className="block space-y-2 text-sm font-medium">
                <span>Company name</span>
                <input className={control} required maxLength={120} name="companyName" autoComplete="organization" />
              </label>
            )}
          </>
        )}
        {state.error && <p role="alert" className="text-sm text-destructive-foreground">{state.error}</p>}
        <Button type="submit" disabled={pending || !configured} className="w-full">
          {pending ? (registering ? "Creating account…" : "Signing in…") : actionLabel}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        {registering ? "Already registered?" : "New to ArabTesters?"}{" "}
        <Link href={registering ? "/sign-in" : "/sign-up"} className="font-semibold text-accent-foreground underline underline-offset-4">
          {registering ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </>
  );
}

