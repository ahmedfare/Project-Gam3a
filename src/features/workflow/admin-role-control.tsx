"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { changeTeamLeaderRole } from "./admin-role-actions";

type Intent = "promote" | "demote";

function Confirmation({ id, name, intent, onClose }: { id: string; name: string; intent: Intent; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [state, action, pending] = useActionState(changeTeamLeaderRole, {});
  const promoting = intent === "promote";

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} onClose={onClose} onCancel={(event) => { if (pending) event.preventDefault(); }}
      aria-labelledby={titleId} aria-describedby={descriptionId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md space-y-4 overflow-y-auto rounded-panel border border-border bg-card p-4 text-foreground shadow-preview backdrop:bg-slate-950/40 sm:p-6">
      <h2 id={titleId} className="text-xl font-semibold">{promoting ? "Promote to Team Leader?" : "Demote to Tester?"}</h2>
      <p id={descriptionId} className="break-words text-sm text-muted-foreground">
        {name} will switch to {promoting ? "Team Leader" : "Tester"} permissions. Their sign-in credentials and work history will be preserved.
      </p>
      {state.error && <p role="alert" className="text-sm text-destructive-foreground">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-success-foreground">{state.message}</p>}
      <form action={action} className="flex flex-wrap justify-end gap-2">
        <input type="hidden" name="target" value={id} />
        <input type="hidden" name="intent" value={intent} />
        <Button variant="outline" disabled={pending} onClick={() => dialog.current?.close()}>{state.message ? "Done" : "Cancel"}</Button>
        {!state.message && <Button type="submit" disabled={pending}>
          {pending ? "Updating role…" : promoting ? "Confirm promotion" : "Confirm demotion"}
        </Button>}
      </form>
    </dialog>
  );
}

export function AdminRoleControl({ id, name, role, active }: { id: string; name: string; role: string | null; active: boolean }) {
  const [intent, setIntent] = useState<Intent | null>(null);
  const operation = role === "tester" && active ? "promote" : role === "team_leader" ? "demote" : null;

  return (
    <>
      {operation && <Button variant="outline" onClick={() => setIntent(operation)}>
        {operation === "promote" ? "Promote to Team Leader" : "Demote to Tester"}
        <span className="sr-only"> ({name})</span>
      </Button>}
      {intent && <Confirmation id={id} name={name} intent={intent} onClose={() => setIntent(null)} />}
    </>
  );
}

