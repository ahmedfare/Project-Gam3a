import Link from "next/link";
import { Card } from "@/components/ui/card";
import { requireIdentity } from "@/lib/auth/portal-access";
import { WorkspacePage } from "@/features/portals/workspace-page";
import { ActionForm } from "./action-form";
import { saveProfile } from "./actions";
import { Field } from "./sections";

export async function Profile({ compact = false }: { compact?: boolean }) {
  const { name, dashboardPath } = await requireIdentity();
  const form = <ActionForm action={saveProfile} label="Save display name"><Field label="Display name" name="displayName" max={80} initial={name} /></ActionForm>;
  if (compact) return <>
    {form}
    <Link href={dashboardPath} className="text-sm font-semibold text-accent-foreground">Back to my dashboard</Link>
  </>;
  return <WorkspacePage title="My profile" description="Choose how your name appears in ArabTesters." action={{ label: "My dashboard", href: dashboardPath }}>
    <Card className="p-4 sm:p-6">{form}</Card>
  </WorkspacePage>;
}

