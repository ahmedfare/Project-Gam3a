"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";
import { portalPath, portals, type PortalKey } from "./content";


export function Topbar({ role, accountName }: { role: PortalKey; accountName: string }) {
  const portal = portals[role];
  const pathname = usePathname();
  const current = portal.navigation.flatMap(({ items }) => items)
    .find(({ segment }) => segment && portalPath(portal, segment) === pathname);

  return (
    <header className="relative flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-card px-gutter py-2 text-sm">
      <p className="inline-flex min-h-11 items-center font-semibold">{current?.label ?? portal.name}</p>
      <div className="flex items-center gap-2 sm:gap-3">
        <form action={signOut}><Button type="submit" variant="ghost">Sign out</Button></form>
        <details className="sm:relative">
          <summary aria-label="Notifications" className="grid size-11 cursor-pointer list-none place-items-center rounded-controls text-muted-foreground hover:bg-muted hover:text-foreground">
            <Bell aria-hidden="true" className="size-5" />
          </summary>
          <div className="absolute end-4 top-full z-20 mt-2 w-52 rounded-panel border border-border bg-card p-4 shadow-preview sm:end-0 sm:w-64">
            <p className="font-semibold">Notifications</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Notifications are planned.</p>
          </div>
        </details>
        <Link href="/auth/profile" className="flex min-h-11 min-w-0 items-center gap-2 rounded-controls text-sm font-medium">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
            {accountName.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}
          </span>
          <span className="max-w-32 truncate">{accountName}</span>
        </Link>
      </div>
    </header>
  );
}

