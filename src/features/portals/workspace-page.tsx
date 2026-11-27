import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export type WorkspaceAction = { label: string; href: string };

export function WorkspacePage({ title, description, action, planned, children }: {
  title: string;
  description: string;
  action: WorkspaceAction;
  planned?: string;
  children?: ReactNode;
}) {
  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={<Button asChild><Link href={action.href}>{action.label}</Link></Button>}
      />
      {planned && (
        <Card className="flex flex-wrap items-center gap-3 p-4 sm:p-6">
          <Badge variant="demo">Planned</Badge>
          <p className="text-sm text-muted-foreground">{planned}</p>
        </Card>
      )}
      {children}
    </>
  );
}

