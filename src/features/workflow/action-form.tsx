"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { EvidenceUpload } from "./evidence-upload";

type State = { message?: string; error?: string; reportId?: string };

export function ActionForm({ action, label, children, resetOnSuccess = false, attachEvidence = false }: {
  action: (state: State, form: FormData) => Promise<State>;
  label: string;
  children: ReactNode;
  resetOnSuccess?: boolean;
  attachEvidence?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.message && resetOnSuccess) formRef.current?.reset(); }, [state, resetOnSuccess]);
  return (
    <>
      <form ref={formRef} className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        startTransition(() => dispatch(new FormData(form)));
      }}>
        {children}
        {state.error && <p role="alert" className="text-sm text-destructive-foreground">{state.error}</p>}
        {state.message && <p role="status" className="text-sm text-success-foreground">{state.message}</p>}
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : label}</Button>
      </form>
      {attachEvidence && state.reportId && <EvidenceUpload key={state.reportId} report={state.reportId} />}
    </>
  );
}

