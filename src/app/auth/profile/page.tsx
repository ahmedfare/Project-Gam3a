import { Suspense } from "react";
import { Profile } from "@/features/workflow/profile";
import { AuthShell } from "@/features/auth/auth-shell";

export const metadata = { title: "My profile | ArabTesters" };

export default function Page() {
  return <AuthShell title="Account settings" description="Manage your ArabTesters display name.">
    <Suspense fallback={<p role="status">Loading your profile…</p>}><Profile compact /></Suspense>
  </AuthShell>;
}

