import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { goToDashboard, signOut } from "@/features/auth/actions";
import { AuthShell } from "@/features/auth/auth-shell";

export const metadata = { title: "Workspace access | ArabTesters" };
type Parameters = Promise<{ reason?: string | string[] }>;

export default function Page({ searchParams }: { searchParams: Parameters }) {
  return (
    <Suspense fallback={<AuthShell title="Workspace access" description="Checking access…" />}>
      <AccessStatus searchParams={searchParams} />
    </Suspense>
  );
}

async function AccessStatus({ searchParams }: { searchParams: Parameters }) {
  const { reason } = await searchParams;
  const message = reason === "unassigned" ? "This account has no workspace role. Contact a ArabTesters operator for access."
    : reason === "unavailable" ? "Workspace access could not be verified. Try again shortly."
    : reason === "signout" ? "Sign-out did not complete. Try again."
    : "Your account does not have access to this portal.";

  return (
    <AuthShell title="Workspace access" description={message}>
      <div className="flex flex-wrap gap-2">
        {reason !== "unassigned" && reason !== "signout" && <form action={goToDashboard}><Button type="submit">My dashboard</Button></form>}
        <form action={signOut}><Button type="submit" variant="outline">{reason === "signout" ? "Retry sign out" : "Sign out"}</Button></form>
      </div>
    </AuthShell>
  );
}

