import { Suspense } from "react";
import { connection } from "next/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { AuthForm } from "./auth-form";
import { AuthShell } from "./auth-shell";

async function ConfiguredForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  await connection();
  return <AuthForm mode={mode} configured={Boolean(supabaseConfig())} />;
}

export function AuthScreen({ mode }: { mode: "sign-in" | "sign-up" }) {
  const registering = mode === "sign-up";
  return (
    <AuthShell
      title={registering ? "Create an account" : "Sign in"}
      description={registering ? "Register as a Tester or create a Company account." : "Sign in to your ArabTesters dashboard."}
    >
      <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Loading account form…</p>}>
        <ConfiguredForm mode={mode} />
      </Suspense>
    </AuthShell>
  );
}

