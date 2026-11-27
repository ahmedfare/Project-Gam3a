"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { portalPath, portals, type PortalKey } from "./content";

export function Sidebar({ role }: { role: PortalKey }) {
  const portal = portals[role];
  const pathname = usePathname();
  const navigationId = role + "-navigation";
  const menuButton = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);

  function closeMenu() {
    if (expanded) {
      setExpanded(false);
      menuButton.current?.focus();
    }
  }

  return (
    <aside
      onKeyDown={(event) => {
        if (event.key === "Escape") closeMenu();
      }}
      className="border-b border-border bg-card px-4 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-r lg:border-b-0"
    >
      <div className="flex min-h-16 items-center justify-between gap-2 lg:border-b lg:border-border">
        <Brand href={portal.href} />
        <Button
          ref={menuButton}
          aria-controls={navigationId}
          aria-expanded={expanded}
          aria-label={portal.name + " menu"}
          className="min-h-11 px-3 lg:hidden"
          variant="ghost"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          <span>Menu</span>
        </Button>
      </div>
      <nav id={navigationId} aria-label={portal.name + " navigation"} className={cn("space-y-4 pb-4 lg:block lg:pt-6", !expanded && "hidden")}>
        {portal.navigation.map(({ label: group, items }) => (
          <div key={group}>
            <p className="px-2 pb-2 text-xs font-semibold text-muted-foreground">{group}</p>
            <ul className="space-y-1">
              {items.map(({ label, segment, icon: Icon, planned }) => {
                const href = portalPath(portal, segment);
                const active = pathname === href;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={role === "tester" || role === "team-leader" ? false : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-controls px-2.5 text-sm",
                        active ? "bg-accent font-semibold text-accent-foreground" : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                      onNavigate={closeMenu}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      <span className="flex-1">{label}</span>
                      {planned && <span className="rounded-sm bg-muted px-1.5 py-0.5 text-xs">Planned</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}

