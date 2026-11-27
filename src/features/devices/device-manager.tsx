"use client";

import { Laptop, Monitor, Plus, Smartphone, Tablet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/feedback";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { deviceName, type Device, type DeviceFields } from "./device-data";
import { DeviceForm } from "./device-form";
import { deleteDevice, saveDevice } from "@/features/workflow/actions";

const categoryIcons = { Mobile: Smartphone, Tablet, Desktop: Monitor, Laptop };

type DialogState = { type: "add" } | { type: "edit" | "remove"; device: Device };

function DeviceDialog({ state, onClose, onSave, onRemove }: {
  state: DialogState;
  onClose: () => void;
  onSave: (fields: DeviceFields) => Promise<string | undefined>;
  onRemove: () => Promise<string | undefined>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const title = { add: "Add device", edit: "Edit device", remove: "Remove device?" }[state.type];

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  function close() {
    if (!pending) dialog.current?.close();
  }

  async function commit(operation: () => Promise<string | undefined>) {
    setPending(true);
    setError("");
    try {
      const message = await operation();
      if (message) setError(message);
      else dialog.current?.close();
    } catch {
      setError("The change could not be completed. Reload the page to check the current device list.");
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onCancel={(event) => { if (pending) event.preventDefault(); }}
      aria-labelledby="device-dialog-title"
      aria-describedby="device-dialog-description"
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-panel border border-border bg-card p-4 text-foreground shadow-preview backdrop:bg-slate-950/40 sm:p-6"
    >
      <h2 id="device-dialog-title" className="text-xl font-semibold tracking-tight">{title}</h2>
      {state.type === "remove" ? (
        <>
          <p id="device-dialog-description" className="mt-2 break-words text-sm text-muted-foreground">
            Remove {deviceName(state.device)} from your account?
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button
              className="bg-destructive-foreground text-white hover:bg-red-800"
              disabled={pending}
              onClick={() => void commit(onRemove)}
            >
              {pending ? "Removing…" : "Remove device"}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p id="device-dialog-description" className="mt-2 text-sm text-muted-foreground">Changes are saved to your account.</p>
          <DeviceForm
            device={state.type === "edit" ? state.device : undefined}
            onCancel={close}
            onSave={(fields) => commit(() => onSave(fields))}
          />
        </>
      )}
      {error && <p role="alert" className="mt-4 text-sm text-destructive-foreground">{error}</p>}
    </dialog>
  );
}

export function DeviceManager({ devices }: { devices: Device[] }) {
  const [modal, setModal] = useState<DialogState | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const addButton = useRef<HTMLButtonElement>(null);
  const removed = useRef(false);

  async function persistDevice(fields: DeviceFields) {
    if (!modal || modal.type === "remove") return "Open the device form again.";
    const result = await saveDevice(modal.type === "edit" ? modal.device.id : null, fields);
    if (result.message) setAnnouncement(result.message);
    return result.error;
  }

  async function removeDevice() {
    if (modal?.type !== "remove") return "Select a device to remove.";
    const result = await deleteDevice(modal.device.id);
    if (result.message) {
      setAnnouncement(result.message);
      removed.current = true;
    }
    return result.error;
  }

  function closeDialog() {
    setModal(null);
    if (removed.current) {
      addButton.current?.focus();
      removed.current = false;
    }
  }

  return (
    <>
      <PageHeader
        title="My Devices"
        description="Manage the hardware and browser environments you can use for testing."
        actions={<Button ref={addButton} onClick={() => setModal({ type: "add" })}><Plus aria-hidden="true" />Add device</Button>}
      />
      <p role="status" className="text-sm text-success-foreground">{announcement}</p>
      {devices.length ? (
        <ul aria-label="Testing devices" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {devices.map((device) => {
            const Icon = categoryIcons[device.category];
            const name = deviceName(device);
            return (
              <li key={device.id} className="min-w-0">
                <Card className="flex h-full min-w-0 flex-col gap-4 p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-controls bg-accent text-primary"><Icon aria-hidden="true" className="size-5" /></span>
                    <div className="min-w-0 space-y-1">
                      <h2 className="break-words text-base font-semibold">{name}</h2>
                      {device.nickname && <p className="break-words text-sm text-muted-foreground">{device.manufacturer} {device.model}</p>}
                    </div>
                    <Badge className="ms-auto shrink-0">{device.category}</Badge>
                  </div>
                  <dl className="space-y-2 break-words text-sm">
                    <div><dt className="text-muted-foreground">Operating system</dt><dd className="font-medium">{device.operatingSystem} {device.osVersion}</dd></div>
                    {device.browser && <div><dt className="text-muted-foreground">Browser</dt><dd className="font-medium">{device.browser} {device.browserVersion}</dd></div>}
                  </dl>
                  <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-3">
                    <Button variant="outline" aria-label={"Edit " + name} onClick={() => setModal({ type: "edit", device })}>Edit</Button>
                    <Button variant="ghost" aria-label={"Remove " + name} onClick={() => setModal({ type: "remove", device })}>Remove</Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card><EmptyState title="No devices yet" description="Add a device to start building your testing environment." /></Card>
      )}
      {modal && <DeviceDialog state={modal} onClose={closeDialog} onSave={persistDevice} onRemove={removeDevice} />}
    </>
  );
}

