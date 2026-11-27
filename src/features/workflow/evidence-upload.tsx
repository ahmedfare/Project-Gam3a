"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export function EvidenceUpload({ report }: { report: string }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function upload() {
    const selected = file.current?.files?.[0];
    if (progress !== null) return;
    setMessage("");
    setError("");
    if (!selected) {
      setError("Choose a file to upload.");
      return;
    }
    if (selected.size === 0 || selected.size > 4 * 1024 * 1024) {
      setError("Choose a file between 1 byte and 4 MiB.");
      return;
    }
    const xhr = new XMLHttpRequest();
    setProgress(0);
    xhr.open("POST", "/api/evidence/" + report);
    xhr.timeout = 90_000;
    xhr.setRequestHeader("Content-Type", selected.type || "application/octet-stream");
    xhr.setRequestHeader("X-ArabTesters-Filename", encodeURIComponent(selected.name));
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) setProgress(Math.min(99, Math.round(100 * event.loaded / event.total)));
    };
    xhr.onloadend = () => {
      setProgress(null);
      if (xhr.status === 201) {
        setMessage("Evidence uploaded.");
        if (file.current) file.current.value = "";
        router.refresh();
        return;
      }
      try {
        const response = JSON.parse(xhr.responseText);
        setError(response.error || "The upload failed. Try again.");
      } catch {
        setError("The upload did not finish. Check the evidence list before retrying.");
        router.refresh();
      }
    };
    xhr.send(selected);
  }

  return (
    <div className="space-y-2 rounded-controls border border-border p-3 text-sm">
      <label className="block space-y-1 font-medium">Add evidence
        <input ref={file} type="file" disabled={progress !== null} className="block w-full text-sm"
          accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" />
      </label>
      <p className="text-muted-foreground">PNG, JPEG, WebP, MP4 or WebM. Up to 4 MiB each and five files per report.</p>
      <Button variant="outline" disabled={progress !== null} onClick={upload}>{progress === null ? "Upload evidence" : "Uploading…"}</Button>
      {progress !== null && <progress className="block w-full" aria-label="Evidence upload progress" max={100} value={progress} />}
      {error && <p role="alert" className="text-destructive-foreground">{error}</p>}
      {message && <p role="status" className="text-success-foreground">{message}</p>}
    </div>
  );
}

