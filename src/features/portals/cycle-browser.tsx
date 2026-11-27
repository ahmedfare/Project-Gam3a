"use client";

import { useRef, useState, type ReactNode } from "react";
import { EmptyState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { deviceCategories } from "@/features/devices/device-data";
import { WorkspaceSection } from "./workspace-section";

export function CycleBrowser({ entries }: { entries: { id: string; supported: readonly string[]; card: ReactNode }[] }) {
  const [category, setCategory] = useState("");
  const filter = useRef<HTMLSelectElement>(null);
  const matches = entries.filter(({ supported }) => !category || !supported.length || supported.includes(category));

  return (
    <WorkspaceSection
      id="cycles"
      title="Find a cycle"
      description="Filter the cycles available to you by device category."
      surface="plain"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="cycle-device-category" className="text-sm font-medium">Device category</label>
          <select ref={filter} id="cycle-device-category" value={category} onChange={(event) => setCategory(event.target.value)} className="min-h-11 rounded-controls border border-input bg-card px-3 text-sm">
            <option value="">All categories</option>
            {deviceCategories.map((device) => <option key={device}>{device}</option>)}
          </select>
          <span role="status" className="sr-only">{matches.length} cycles available</span>
        </div>
      }
    >
      {matches.length
        ? <ul className="grid gap-4 xl:grid-cols-2">{matches.map(({ id, card }) => <li key={id} className="min-w-0">{card}</li>)}</ul>
        : <Card>
            <EmptyState title={category ? "No matching cycles" : "No eligible cycles right now"} description={category ? "Choose another category or clear the filter." : "Check your devices or return when new cycles open."} />
            {category && <div className="p-4 pt-0"><Button variant="outline" onClick={() => { setCategory(""); filter.current?.focus(); }}>Clear filter</Button></div>}
          </Card>}
    </WorkspaceSection>
  );
}

